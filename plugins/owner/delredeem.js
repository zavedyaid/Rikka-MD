import { definePlugin } from "../../lib/core/plugins.js";
import { deleteCode } from "../../lib/rpg/redeem.js";
import { tr } from "../../lib/i18n/i18n.js";

export default definePlugin({
  name: "delredeem",
  aliases: ["hapusredeem", "rmredeem"],
  category: "owner",
  access: { owner: true },
  description: "Delete a redeem code",
  usage: "delredeem <KODE>",
  async run({ ctx }) {
    const code = ctx.args[0];
    if (!code) return ctx.reply(tr(`Format: *${ctx.pfx}delredeem <KODE>*`, `Usage: *${ctx.pfx}delredeem <CODE>*`));
    await ctx.reply(deleteCode(code) ? tr(`🗑️ Kode *${code.toUpperCase()}* dihapus.`, `🗑️ Code *${code.toUpperCase()}* deleted.`) : tr("❌ Kode tidak ditemukan.", "❌ Code not found."));
  },
});
