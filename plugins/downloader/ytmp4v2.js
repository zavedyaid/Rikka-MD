import { definePlugin } from "../../lib/core/plugins.js";
import { zheavy, sendMedia, clip } from "../../lib/net/zapi.js";
import { LINK } from "./_yt.js";

/*
 * Endpoint YouTube (Zavedya API) — https://api.zavedya.id/playground
 *   GET /downloader/ytmp4v2 (v2) → .ytmp4v2 <link> [360|480|720|1080]
 * Versi lama (/downloader/ytmp4) = command .ytmp4
 */
export default definePlugin({
  name: "ytmp4v2",
  aliases: ["ytvv2", "ytvideov2"],
  category: "downloader",
  description: "Unduh video (MP4) dari YouTube (endpoint v2)",
  usage: "ytmp4v2 <link> [360|480|720|1080]",
  limit: 1,
  async run({ ctx }) {
    const url = (ctx.argsStr || ctx.quotedText || "").match(LINK)?.[0];
    const quality = ctx.args.find((a) => /^\d{3,4}$/.test(a));
    if (!url) return ctx.reply(`🎬 *YouTube MP4 v2*\nContoh: *${ctx.pfx}ytmp4v2 https://youtu.be/xxxx 720*`, { preview: {} });

    ctx.react("⏳");
    try {
      const data = await zheavy("/downloader/ytmp4v2", { url, ...(quality && { quality }) });
      ctx.react("✅");
      await sendMedia(ctx, data.downloadUrl, { caption: [`🎬 *${clip(data.title, 90)}*`, `📺 ${data.quality ?? quality ?? "-"} · MP4`].join("\n") });
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
