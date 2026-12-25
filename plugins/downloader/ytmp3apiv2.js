import { definePlugin } from "../../lib/core/plugins.js";
import { zheavy, sendMedia, clip } from "../../lib/net/zapi.js";
import { LINK } from "./_yt.js";

/*
 * Endpoint YouTube (Zavedya API) — https://api.zavedya.id/playground
 *   GET /downloader/ytmp3v2 (v2) → .ytmp3apiv2 <link>  (audio via API)
 * Versi lama (/downloader/ytmp3) = command .ytmp3api
 */
export default definePlugin({
  name: "ytmp3apiv2",
  aliases: ["ytaapiv2", "ytmp3xv2"],
  category: "downloader",
  description: "Unduh audio (MP3) dari YouTube via Zavedya API (endpoint v2)",
  usage: "ytmp3apiv2 <link>",
  limit: 1,
  async run({ ctx }) {
    const url = (ctx.argsStr || ctx.quotedText || "").match(LINK)?.[0];
    if (!url) return ctx.reply(`🎧 *YouTube MP3 (API v2)*\nContoh: *${ctx.pfx}ytmp3apiv2 https://youtu.be/xxxx*`, { preview: {} });

    ctx.react("⏳");
    try {
      const data = await zheavy("/downloader/ytmp3v2", { url });
      await sendMedia(ctx, data.downloadUrl, { caption: `🎧 *${clip(data.title, 90)}*\nMP3` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
