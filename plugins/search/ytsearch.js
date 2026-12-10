import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, clip, nf } from "../../lib/net/zapi.js";

/*
 * Endpoint Search — https://api.zavedya.id/playground
 *   GET /search/ytsearch → .ytsearch <kata kunci> [jumlah]
 */
export default definePlugin({
  name: "ytsearch",
  aliases: ["yts", "ytsc"],
  category: "search",
  description: "Cari video di YouTube",
  usage: "ytsearch <kata kunci> [jumlah]",
  async run({ ctx }) {
    const query = ctx.argsStr.trim();
    if (!query) return ctx.reply(`🔎 *YouTube Search*\nContoh: *${ctx.pfx}ytsearch* lofi hip hop`, { preview: {} });
    const limit = Number(ctx.args.at(-1));
    ctx.react("🔎");
    try {
      const data = await zapi("/search/ytsearch", { query, ...(Number.isFinite(limit) && { limit }) });
      const list = (data.results ?? []).slice(0, 8);
      if (!list.length) throw new Error(`Tidak ada hasil untuk "${query}".`);
      const text = [`🔎 *YouTube: ${data.query}*`, "", ...list.map((v, i) => `${i + 1}. *${clip(v.title, 70)}*\n   _${[v.uploader ?? v.author, v.duration, v.views ? `${nf(v.views)} views` : null].filter(Boolean).join(" • ")}_\n   ${v.url}`)].join("\n");
      await sendMedia(ctx, list[0].thumbnail, { caption: text });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
