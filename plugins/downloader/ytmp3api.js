import { definePlugin } from "../../lib/core/plugins.js";
import { zheavy, sendMedia, clip } from "../../lib/net/zapi.js";
import { LINK } from "./_yt.js";

/*
 * Endpoint YouTube (Zavedya API) — https://api.zavedya.id/playground
 *   GET /downloader/ytmp3 (v1). Endpoint v2 = command .ytmp3apiv2  (audio via API)
 * Catatan: command *.ytmp3* yang sudah ada memakai Cobalt (bukan API ini), jadi
 * versi API ini tersedia sebagai alternatif (*.ytmp3api*).
 */
export default definePlugin({
  name: "ytmp3api",
  aliases: ["ytaapi", "ytmp3x"],
  category: "downloader",
  description: "Unduh audio (MP3) dari YouTube via Zavedya API",
  usage: "ytmp3api <link>",
  limit: 1,
  async run({ ctx }) {
    const url = (ctx.argsStr || ctx.quotedText || "").match(LINK)?.[0];
    if (!url) return ctx.reply(`🎧 *YouTube MP3 (API)*\nContoh: *${ctx.pfx}ytmp3api https://youtu.be/xxxx*`, { preview: {} });

    ctx.react("⏳");
    try {
      const data = await zheavy("/downloader/ytmp3", { url });
      await sendMedia(ctx, data.downloadUrl, { caption: `🎧 *${clip(data.title, 90)}*\nMP3` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
