import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia } from "../../lib/net/zapi.js";
import { uploadImage } from "../../lib/messaging/upload.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/scan → .animescan <link gambar>  (cari adegan anime)
 */
export default definePlugin({
  name: "animescan",
  aliases: ["scan", "trace"],
  category: "image",
  description: "Cari tahu anime & episode dari sebuah screenshot",
  usage: "animescan <link gambar> (atau reply gambar)",
  async run({ ctx }) {
    let url = (ctx.argsStr?.match(/https?:\/\/\S+/i) ?? ctx.quotedText?.match(/https?:\/\/\S+/i))?.[0];
    // Reply gambar tanpa link → unggah dulu ke CDN, endpoint butuh URL.
    if (!url && ["image", "sticker"].includes(ctx.mediaType ?? ctx.quotedMediaType)) {
      const media = await ctx.fetchMedia().catch(() => null);
      if (media?.buffer?.length) {
        ctx.react("⏳");
        url = await uploadImage(media.buffer, { mimetype: media.mimetype || "image/jpeg" });
      }
    }
    if (!url) return ctx.reply(`🔎 *Anime Scene Scan*\nReply sebuah gambar lalu: *${ctx.pfx}animescan* <link gambar>`, { preview: {} });
    ctx.react("🔎");
    try {
      const data = await zapi("/image/scan", { url });
      const list = (data.results ?? []).slice(0, 5);
      if (!list.length) throw new Error("Tidak ada hasil.");
      const text = [`🔎 *Anime Scene Scan* (${data.count} hasil)`, "", ...list.map((r, i) => `${i + 1}. *${r.anime}* — Eps ${r.episode}\n   mirip ${(r.similarity * 100).toFixed(1)}% • ${Math.floor(r.from / 60)}:${String(Math.floor(r.from % 60)).padStart(2, "0")}`)].join("\n");
      await sendMedia(ctx, list[0].preview, { caption: text });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
