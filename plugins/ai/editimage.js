import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, imageUrlOf } from "../../lib/net/zapi.js";

/*
 * Endpoint AI Vision — https://api.zavedya.id/playground
 *   GET /ai/vision/image-edit → .editimage  (edit foto sesuai prompt)
 */
export default definePlugin({
  name: "editimage",
  aliases: ["imgedit", "aiedit"],
  category: "ai",
  description: "Edit foto sesuai deskripsi (AI)",
  usage: "editimage <prompt> (reply gambar / link)",
  limit: 1,
  async run({ ctx }) {
    const prompt = (ctx.argsStr || "").replace(/https?:\/\/\S+/i, "").trim();
    if (!prompt) return ctx.reply(`✏️ *AI Image Edit*\nContoh: *${ctx.pfx}editimage* ganti background jadi kota neon malam, wajah tetap`, { preview: {} });
    const image = await imageUrlOf(ctx);

    ctx.react("✏️");
    try {
      const data = await zapi("/ai/vision/image-edit", { prompt, ...(image && { image }) });
      await sendMedia(ctx, data.image, { caption: `✏️ *Image Edit* (${data.mode ?? "edit"})\n📝 ${prompt}` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
