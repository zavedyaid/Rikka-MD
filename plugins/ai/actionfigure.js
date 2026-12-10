import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, imageUrlOf } from "../../lib/net/zapi.js";
import { hint } from "./_vision.js";

/*
 * Endpoint AI Vision — https://api.zavedya.id/playground
 *   GET /ai/vision/to-figure → .actionfigure (jadi action figure)
 */
export default definePlugin({
  name: "actionfigure",
  aliases: ["figure", "toy"],
  category: "ai",
  description: "Ubah foto orang jadi action figure",
  usage: "actionfigure [desk|blister|diorama|chibi] (reply gambar / link)",
  limit: 1,
  async run({ ctx }) {
    const image = await imageUrlOf(ctx);
    if (!image) return hint(ctx, "Action Figure", "actionfigure desk");
    const type = ["desk", "blister", "diorama", "chibi"].find((t) => ctx.args.map((a) => a.toLowerCase()).includes(t));

    ctx.react("🧸");
    try {
      const data = await zapi("/ai/vision/to-figure", { image, ...(type && { type }) });
      await sendMedia(ctx, data.image, { caption: `🧸 *Action Figure* (${data.type ?? "desk"})` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
