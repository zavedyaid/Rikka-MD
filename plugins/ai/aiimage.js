import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia } from "../../lib/net/zapi.js";

/*
 * Endpoint AI (Pollinations) — https://api.zavedya.id/playground
 *   GET /ai/pollinations/image → .aiimage <prompt> [model] [width] [height]
 */
export default definePlugin({
  name: "aiimage",
  aliases: ["aiimg", "genimage"],
  category: "ai",
  description: "Buat gambar dari teks (AI image)",
  usage: "aiimage <prompt>",
  limit: 1,
  async run({ ctx }) {
    const prompt = ctx.argsStr || ctx.quotedText;
    if (!prompt) return ctx.reply(`🖼️ *AI Image*\nContoh: *${ctx.pfx}aiimage* kucing astronot di luar angkasa, digital art`, { preview: {} });

    ctx.react("🎨");
    try {
      const data = await zapi("/ai/pollinations/image", { prompt });
      await sendMedia(ctx, data.url, { caption: [`🖼️ *AI Image*`, `📝 ${prompt}`, `🎛️ ${data.model ?? "-"} • ${data.width ?? "-"}x${data.height ?? "-"}`].join("\n") });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
