import { db } from "../../lib/core/database.js";
import { t } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { fmt, needOpen, openBank } from "./_shared.js";

const WALLET = /^(dompet|wallet|gold)$/i, BANK = /^(bank|atm|rekening)$/i;
const where = (w) => t(w === "bank" ? "tf.bank" : "tf.wallet");

export default definePlugin({
  name: "transfer",
  aliases: ["tf", "kirim"],
  category: "rpg",
  access: { group: true },
  description: "Send Gold from your wallet or bank to another player's wallet / bank (2% fee)",
  usage: "transfer @tag <amount|all> [wallet|bank] [wallet|bank]",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, { r } = openBank(env);
    if (needOpen(env, r)) return;
    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender;
    const target = targetId && db.users[targetId];
    if (!target || targetId === ctx.senderId) return ctx.reply(t("tf.noTarget", { p }));

    // Kata pertama = sumber saldo, kata kedua = tujuan (bila tidak ditulis, tujuan = sama dengan sumber).
    const places = ctx.args.filter((a) => WALLET.test(a) || BANK.test(a)).map((a) => (BANK.test(a) ? "bank" : "wallet"));
    const from = places[0] ?? "wallet", to = places[1] ?? from;
    const balance = from === "bank" ? r.bank : r.gold, icon = from === "bank" ? "🏦" : "👛";
    const raw = ctx.args.find((a) => /^(\d|all$|semua$|habis$)/i.test(a));
    if (!raw) return ctx.reply(t("tf.howMuch"));
    const all = /^(all|semua|habis)$/i.test(raw);
    const amount = all ? Math.floor(balance / 1.02) : game.parseAmount(raw, balance);
    if (!amount) return ctx.reply(all ? t("tf.empty", { icon, where: where(from) }) : t("tf.howMuch"));

    const fee = Math.max(1, Math.round(amount * 0.02));
    if (balance < amount + fee) return ctx.reply(t("tf.short", { icon, where: where(from), need: fmt(amount + fee), have: fmt(balance) }));

    const tr = game.getRpg(target);
    if (to === "bank") {
      game.accrue(tr);
      const room = game.bankCap(tr) - tr.bank;
      if (amount > room) return ctx.reply(t("tf.bankRoom", { room: fmt(Math.max(0, room)), cap: fmt(game.bankCap(tr)), p, amount, from: where(from) }));
    }

    if (from === "bank") r.bank -= amount + fee; else r.gold -= amount + fee;
    if (to === "bank") tr.bank += amount; else tr.gold += amount;
    db.save("users");
    await sendAtm(env, r, t("tf.done", { amount: fmt(amount), from: where(from), to: where(to), name: target.reg?.name ?? t("tf.player"), fee: fmt(fee) }), [targetId]);
  },
});
