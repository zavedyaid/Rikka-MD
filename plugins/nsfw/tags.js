import { definePlugin } from "../../lib/core/plugins.js";
import { zapi } from "../../lib/net/zapi.js";
import { BOARDS, boardHelp } from "./_board.js";

// GET /nsfw/tags → .nsfwtags <board> <tag>   (cek nama tag yang benar sebelum cari)
export default definePlugin({
  name: "nsfwtags",
  aliases: ["tagboard", "nsfwtag"],
  category: "nsfw",
  description: "Cek nama tag NSFW yang benar di sebuah board",
  usage: "nsfwtags <board> <tag>",
  async run({ ctx }) {
    const [board = "", ...q] = ctx.args;
    const key = board.toLowerCase();
    if (!key || !BOARDS.includes(key)) return ctx.reply([`🏷️ *Cek Tag NSFW*`, `Format: *${ctx.pfx}nsfwtags* <board> <tag>`, "", boardHelp(ctx.pfx)].join("\n"), { preview: {} });

    ctx.react("⏳");
    try {
      const data = await zapi("/nsfw/tags", { board: key, ...(q.length && { q: q.join(" ") }) });
      const tags = (data.tags ?? []).slice(0, 15);
      const text = [`🏷️ *Tag ${data.board}*${data.search ? ` — "${data.search}"` : ""}`, "", ...tags.map((t) => `• \`${t.name}\` (${t.category}, ${t.postCount})`)].join("\n");
      ctx.react("✅");
      return ctx.reply(text, { preview: {} });
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
