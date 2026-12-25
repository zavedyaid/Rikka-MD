import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendImages } from "../../lib/net/zapi.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/wallpaper → .wallpaper <kata kunci> [jumlah]
 */
export default definePlugin({
  name: "wallpaper",
  aliases: ["wall"],
  category: "image",
  description: "Cari wallpaper HD (Wallhaven)",
  usage: "wallpaper <kata kunci> [jumlah] | wallpaper random",
  async run({ ctx }) {
    const query = ctx.args[0]?.toLowerCase() === "random" ? "" : ctx.argsStr.trim();
    const limit = Number(ctx.args.at(-1));
    ctx.react("🖼️");
    try {
      const data = await zapi("/image/wallpaper", { ...(query && { query }), ...(Number.isFinite(limit) && { limit }) });
      const list = data.results ?? [];
      if (!list.length) throw new Error("Wallpaper tidak ditemukan.");
      const text = [`🖼️ *Wallpaper${query ? `: ${query}` : ""}*`, "", ...list.slice(0, 5).map((w, i) => `${i + 1}. ${w.resolution} — ${w.url}`)].join("\n");
      await sendImages(ctx, list.slice(0, 3).map((w) => w.url), text);
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
