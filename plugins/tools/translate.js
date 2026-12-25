import { definePlugin } from "../../lib/core/plugins.js";
import { zapi } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (utilitas) — https://api.zavedya.id/playground
 *   GET /tools/translate → .translate [kode-bahasa] <teks>
 */
export default definePlugin({
  name: "translate",
  aliases: ["tr", "terjemah"],
  category: "tools",
  description: "Terjemahkan teks (100+ bahasa)",
  usage: "translate [kode-bahasa] <teks>",
  async run({ ctx }) {
    const args = [...ctx.args];
    const to = /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0] ?? "") ? args.shift().toLowerCase() : "id";
    const text = args.join(" ") || ctx.quotedText;
    if (!text) return ctx.reply(`🌍 *Translate*\nContoh: *${ctx.pfx}translate en* selamat pagi dunia`, { preview: {} });
    ctx.react("🌍");
    try {
      const d = await zapi("/tools/translate", { text, to });
      await ctx.reply([`🌍 *Terjemahan → ${d.to}*`, d.detectedSource ? `_Terdeteksi: ${d.detectedSource}_` : null, "", d.result].filter(Boolean).join("\n"), { preview: {} });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
