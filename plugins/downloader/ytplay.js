import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, clip, nf } from "../../lib/net/zapi.js";
import { videoIdOf } from "../../lib/net/yt.js";
import { LINK, autoPlay } from "./_yt.js";

/*
 * Endpoint YouTube (Zavedya API) — https://api.zavedya.id/playground
 *   GET /downloader/ytplay (v1). Endpoint v2 = command .ytplayv2
 *
 * Alur .play: tombol list memanggil `.ytplay <link>` → plugin ini langsung mengambil
 * MP3 (via /downloader/ytmp3v2) ditambah lirik (via /search/lyric).
 */
export default definePlugin({
  name: "ytplay",
  aliases: ["ytp", "ytauto"],
  category: "downloader",
  description: "Cari video YouTube, atau ambil MP3 + lirik dari link",
  usage: "ytplay <judul> | ytplay <link YouTube>",
  limit: 1,
  async run({ ctx, sock }) {
    const raw = (ctx.argsStr || ctx.quotedText || "").trim();
    const url = raw.match(LINK)?.[0];
    if (!raw) return ctx.reply(`▶️ *YouTube Play*\n• *${ctx.pfx}ytplay* <judul> — cari lagu\n• *${ctx.pfx}ytplay* <link> — langsung MP3 + lirik`, { preview: {} });

    // Link YouTube → langsung unduh MP3 + lirik (dipakai list .play).
    if (url && videoIdOf(url)) {
      try {
        return await autoPlay(ctx, sock, url);
      } catch (err) {
        ctx.react("❌");
        throw err;
      }
    }

    // Teks → tampilkan list hasil pencarian.
    const q = ctx.argsStr.trim();
    ctx.react("⏳");
    try {
      const data = await zapi("/downloader/ytplay", { q });
      const list = (data.results ?? []).slice(0, 8);
      if (!list.length) throw new Error(`Tidak ada hasil untuk "${q}".`);
      const text = [
        `▶️ *YouTube: ${data.query}*`,
        "",
        ...list.map((v, i) => `${i + 1}. *${clip(v.title, 70)}*\n   _${[v.author, v.duration, v.views ? `${nf(v.views)} views` : null].filter(Boolean).join(" • ")}_\n   ${ctx.pfx}ytplay ${v.url}`),
        "",
        `Pilih salah satu link di atas → otomatis MP3 + lirik.`,
      ].join("\n");
      await sendMedia(ctx, list[0].thumbnail, { caption: text });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
