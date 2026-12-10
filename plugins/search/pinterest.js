import { definePlugin } from "../../lib/core/plugins.js";
import { zapi } from "../../lib/net/zapi.js";
import { getBuffer } from "../../lib/core/utils.js";

/*
 * Endpoint Search — https://api.zavedya.id/playground
 *   GET /search/pinterest → .pinterest <kata kunci> [jumlah]
 *
 * Kirim foto saja (tanpa daftar teks/link) sebagai SATU album biar nyatu di chat.
 * Default & maksimal 15 gambar.
 *
 * PENTING: Pinterest memblokir path /originals/ (HTTP 403 Access Denied) kalau diunduh
 * dari server, jadi URL dinormalkan ke /1200x/ (selalu tersedia & resolusi bagus). Kalau
 * 1200x gagal, dicoba thumbnail-nya — TIDAK pernah fallback ke link mentah.
 */
const hiRes = (url) => (typeof url === "string" ? url.replace(/(i\.pinimg\.com)\/(?:originals|\d+x)\//, "$1/1200x/") : url);

// Sumber yang dicoba berurutan untuk satu pin (1200x → thumbnail → url asli).
const sources = (p) => [...new Set([hiRes(p.image), hiRes(p.thumbnail), p.image, p.thumbnail].filter(Boolean))];

export default definePlugin({
  name: "pinterest",
  aliases: ["pin", "pint"],
  category: "search",
  description: "Cari gambar di Pinterest",
  usage: "pinterest <kata kunci> [jumlah]",
  async run({ ctx, sock }) {
    let query = ctx.argsStr.trim();
    if (!query) return ctx.reply(`📌 *Pinterest*\nContoh: *${ctx.pfx}pinterest* minimalist wallpaper`, { preview: {} });
    // Jumlah opsional di akhir: "wallpaper 15" atau "wallpaper | 15". Default 15, maks 15.
    let count = 15;
    const m = query.match(/(?:\|\s*)?(\d{1,3})\s*$/);
    if (m) {
      const n = Number(m[1]);
      const explicit = query[m.index] === "|";
      if (explicit || (n >= 1 && n <= 15)) {
        count = Math.min(Math.max(n || 15, 1), 15);
        query = query.slice(0, m.index).replace(/\|\s*$/, "").trim();
      }
    }
    if (!query) return ctx.reply(`📌 *Pinterest*\nContoh: *${ctx.pfx}pinterest* minimalist wallpaper`, { preview: {} });
    ctx.react("🔎");
    try {
      const data = await zapi("/search/pinterest", { query, limit: count });
      const list = (data.results ?? []).slice(0, count);
      if (!list.length) throw new Error(`Tidak ada hasil untuk "${query}".`);
      // Unduh tiap foto ke buffer (1200x → thumbnail → asli), lalu kirim jadi SATU album.
      const images = [];
      for (const p of list) {
        for (const src of sources(p)) {
          try {
            images.push(await getBuffer(src, { timeout: 60_000 }));
            break;
          } catch {
            /* coba sumber berikutnya */
          }
        }
      }
      if (!images.length) throw new Error("Gambar tidak bisa diunduh (diblokir Pinterest).");
      // channel: false → tanpa label "diteruskan dari channel". delayMs kecil biar album cepat nyatu.
      if (images.length === 1) await ctx.reply(images[0], { channel: false });
      else await sock.sendMessage(ctx.chatId, { album: images.map((image) => ({ image })), channel: false, delayMs: 500 });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
