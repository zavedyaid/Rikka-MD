import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, imageUrlOf } from "../../lib/net/zapi.js";
import { sleep } from "../../lib/core/utils.js";
import { hint } from "./_vision.js";

/*
 * Endpoint AI Vision — https://api.zavedya.id/playground
 *   GET /ai/vision/img-to-video → .img2video (foto → video pendek)
 */
export default definePlugin({
  name: "img2video",
  aliases: ["i2v", "photovideo"],
  category: "ai",
  description: "Ubah foto jadi video pendek",
  usage: "img2video [prompt] (reply gambar / link)",
  limit: 1,
  async run({ ctx }) {
    const image = await imageUrlOf(ctx);
    if (!image) return hint(ctx, "Image To Video", "img2video rambutnya tertiup angin");
    const prompt = (ctx.argsStr || "").replace(/https?:\/\/\S+/i, "").trim();

    ctx.react("🎬");
    try {
      let data = await zapi("/ai/vision/img-to-video", { image, ...(prompt && { prompt }), seconds: "5" });
      // Render bisa lama (30-180s): kalau belum siap, kumpulkan pakai job id beberapa kali.
      for (let i = 0; i < 8 && !data.video && data.id; i++) {
        await sleep(15_000);
        data = await zapi("/ai/vision/img-to-video", { id: data.id });
      }
      if (!data.video) throw new Error(`Render belum selesai (id: ${data.id ?? "?"}). Coba *${ctx.pfx}img2video* lagi dengan id itu.`);
      await sendMedia(ctx, data.video, { caption: `🎬 *Image To Video*${prompt ? `\n📝 ${prompt}` : ""}` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
