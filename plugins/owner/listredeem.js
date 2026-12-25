import { definePlugin } from "../../lib/core/plugins.js";
import { codeSummary, describe } from "../../lib/rpg/redeem.js";
import { db } from "../../lib/core/database.js";
import { tr } from "../../lib/i18n/i18n.js";

export default definePlugin({
  name: "listredeem",
  aliases: ["redeemlist", "kodelist", "inforedeem"],
  category: "owner",
  access: { owner: true },
  description: "List redeem codes (or details of one code)",
  usage: "listredeem [KODE]",
  async run({ ctx }) {
    const one = ctx.args[0] && db.redeem[ctx.args[0].toUpperCase()];
    if (ctx.args[0] && !one) return ctx.reply(tr("❌ Kode tidak ditemukan.", "❌ Code not found."));
    if (one) return ctx.reply([codeSummary(one), "", tr(`Dipakai oleh: ${Object.keys(one.usedBy).map((j) => `@${j.split("@")[0]}`).join(", ") || "-"}`, `Used by: ${Object.keys(one.usedBy).map((j) => `@${j.split("@")[0]}`).join(", ") || "-"}`)].join("\n"), { mentions: Object.keys(one.usedBy), preview: {} });
    const all = Object.values(db.redeem);
    if (!all.length) return ctx.reply(tr(`Belum ada kode. Buat dengan *${ctx.pfx}createredeem*.`, `No codes yet. Create one with *${ctx.pfx}createredeem*.`));
    await ctx.reply([tr(`🎁 *Kode redeem* (${all.length})`, `🎁 *Redeem codes* (${all.length})`), "", ...all.slice(-20).map((e) => `• *${e.code}* — ${describe(e.rewards).join(", ")} · ${e.uses}/${e.max || "∞"}${e.expiresAt && Date.now() > e.expiresAt ? " ⌛" : ""}`)].join("\n"), { preview: {} });
  },
});
