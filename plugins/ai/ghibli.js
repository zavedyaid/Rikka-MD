import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, imageUrlOf } from "../../lib/net/zapi.js";
import { hint } from "./_vision.js";

/*
 * Endpoint AI Vision — https://api.zavedya.id/playground
 *   GET /ai/vision/to-ghibli → .ghibli  (gaya Studio Ghibli)
 */
export default definePlugin({
  name: "ghibli",
  aliases: ["toon"],
  category: "ai",
  description: "Ubah foto jadi gaya anime Studio Ghibli",
  usage: "ghibli [prompt] (reply gambar / link)",
  limit: 1,
  async run({ ctx }) {
    const image = await imageUrlOf(ctx);
    if (!image) return hint(ctx, "Ghibli Style", "ghibli at sunset with fireflies");
    const prompt = (ctx.argsStr || "").replace(/https?:\/\/\S+/i, "").trim();

    ctx.react("🎨");
    try {
      const data = await zapi("/ai/vision/to-ghibli", { image, ...(prompt && { prompt }) });
      await sendMedia(ctx, data.image, { caption: `🎨 *Ghibli Style*${prompt ? `\n📝 ${prompt}` : ""}` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
