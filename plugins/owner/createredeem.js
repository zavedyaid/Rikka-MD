import { definePlugin } from "../../lib/core/plugins.js";
import { codeSummary, createCode, parseSpec, isEmpty } from "../../lib/rpg/redeem.js";
import { tr } from "../../lib/i18n/i18n.js";

/*
 * Kelola kode hadiah (khusus owner). Pemain menukarnya dengan `.redeem <kode>`.
 *   .createredeem [KODE] gold=5000 diamond=10 limit=50 premium=7d xp=500 exp=300 level=1 item=petiemas:2 max=100 ttl=7d note=teks
 */
export default definePlugin({
  name: "createredeem",
  aliases: ["buatredeem", "newredeem", "addredeem"],
  category: "owner",
  access: { owner: true },
  description: "Create an admin redeem code: premium, limit, gold, diamond, XP, items…",
  usage: "createredeem [KODE] gold=5000 limit=50 premium=7d item=petiemas:2 max=100 ttl=7d",
  async run({ ctx }) {
    const p = ctx.pfx;
    const help = tr(
      `🎁 *CREATE REDEEM*\n*${p}createredeem [KODE] <hadiah…> [max=N] [ttl=7d] [note=teks]*\n\nHadiah: gold · diamond · limit · premium=7d|perm · exp (EXP bot) · xp (XP RPG) · level (+level bot) · item=<id>:<jumlah>\n\nContoh:\n*${p}createredeem gold=5000 diamond=10 limit=50 max=100 ttl=7d*\n*${p}createredeem VIP7 premium=7d item=petiemas:2 max=20 note=Event VIP*`,
      `🎁 *CREATE REDEEM*\n*${p}createredeem [CODE] <rewards…> [max=N] [ttl=7d] [note=text]*\n\nRewards: gold · diamond · limit · premium=7d|perm · exp (bot EXP) · xp (RPG XP) · level (+bot levels) · item=<id>:<amount>\n\nExamples:\n*${p}createredeem gold=5000 diamond=10 limit=50 max=100 ttl=7d*\n*${p}createredeem VIP7 premium=7d item=petiemas:2 max=20 note=VIP event*`,
    );
    if (!ctx.args.length) return ctx.reply(help);
    const spec = parseSpec(ctx.args);
    if (spec.errors.length) return ctx.reply(tr(`❌ Tidak dikenali: ${spec.errors.join(", ")}\n\n${help}`, `❌ Unrecognized: ${spec.errors.join(", ")}\n\n${help}`));
    if (isEmpty(spec.rewards)) return ctx.reply(tr("❌ Belum ada hadiah.\n\n", "❌ No rewards given.\n\n") + help);
    let entry;
    try {
      entry = createCode({ ...spec, by: ctx.senderId });
    } catch (err) {
      return ctx.reply(`❌ ${err.message}`);
    }
    await ctx.reply([tr("✅ *Kode redeem dibuat*", "✅ *Redeem code created*"), "", codeSummary(entry), "", tr(`Bagikan: *${p}redeem ${entry.code}*`, `Share: *${p}redeem ${entry.code}*`)].join("\n"), { preview: {} });
  },
});
