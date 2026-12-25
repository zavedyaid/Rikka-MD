import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendImages } from "../../lib/net/zapi.js";
import { boardHelp } from "./_board.js";

// GET /nsfw/random → .nsfwrandom [tag]   (satu post acak dari board mana pun)
export default definePlugin({
  name: "nsfwrandom",
  aliases: ["randomnsfw", "nsfwrand"],
  category: "nsfw",
  description: "Satu gambar 18+ acak dari semua board",
  usage: "nsfwrandom [tag]",
  async run({ ctx }) {
    const q = (ctx.args.join(" ") || ctx.quotedText || "").trim();
    ctx.react("⏳");
    try {
      const data = await zapi("/nsfw/random", { source: "any", ...(q && { q }) });
      const post = data.post ?? {};
      const text = [`🔞 *NSFW Random* (${data.source})`, `🏷️ ${(post.tags ?? []).slice(0, 8).join(", ") || "-"}`, "", boardHelp(ctx.pfx)].join("\n");
      await sendImages(ctx, [post.image ?? post.preview], text);
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
