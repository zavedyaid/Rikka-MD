import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const bjText = (g, hideDealer) => {
  const pv = K.handValue(g.player).total;
  const dealer = hideDealer ? `${K.cardText(g.dealer[0])} 🂠` : g.dealer.map(K.cardText).join(" ");
  return `🧑 ${tr("Kamu", "You")}: ${g.player.map(K.cardText).join(" ")} = *${pv}*\n🏦 ${tr("Bandar", "Dealer")}: ${dealer}${hideDealer ? "" : ` = *${K.handValue(g.dealer).total}*`}`;
};

const bjFinish = async (env, g) => {
  const { ctx } = env, r = game.getRpg(env.user), res = K.bjSettle(g), stake = g.bet * (g.doubled ? 2 : 1);
  K.state.bj.delete(ctx.senderId);
  const net = settle(env, r, stake, res.payout);
  const title = { blackjack: tr("🃏 BLACKJACK! (×2.5)", "🃏 BLACKJACK! (×2.5)"), win: tr("✅ Kamu menang", "✅ You win"), bust: tr("💥 BUST — kartu melewati 21", "💥 BUST — over 21"), lose: tr("❌ Bandar menang", "❌ Dealer wins"), push: tr("🤝 Seri", "🤝 Push") }[res.outcome];
  await ctx.reply([`🃏 *BLACKJACK*${g.doubled ? " (double)" : ""} — ${fmt(stake)} Gold`, bjText(g, false), title, resultLine(net, stake, null), wallet(r)].join("\n"));
};

const bjAct = async (env, act) => {
  const { ctx } = env, g = K.state.bj.get(ctx.senderId), r = game.getRpg(env.user);
  if (!g) return ctx.reply(tr(`🃏 Kamu tidak sedang main. Mulai: *${ctx.pfx}bj <bet>*`, `🃏 You aren't in a hand. Start: *${ctx.pfx}bj <bet>*`));
  if (act === "double") {
    if (g.player.length !== 2) return ctx.reply(tr("❌ Double hanya di dua kartu pertama.", "❌ You can only double on your first two cards."));
    if (r.gold < g.bet) return ctx.reply(betErr({ error: "gold" }));
    r.gold -= g.bet; K.bjDouble(g);
  } else if (act === "hit") K.bjHit(g);
  else K.bjStand(g);
  if (g.done) return bjFinish(env, g);
  return ctx.reply(`🃏 *BLACKJACK* — ${fmt(g.bet)} Gold\n${bjText(g, true)}\n\n➡️ *hit* · *stand*${g.player.length === 2 ? " · *double*" : ""}`);
};

const bj = definePlugin({
  name: "bj", aliases: ["blackjack", "21"], category: "game", access: { group: true }, ownHelp: true,
  description: "Blackjack vs the dealer (hit / stand / double, blackjack pays 3:2)", usage: "bj <bet> · bj hit|stand|double",
  async run(env) {
    const { ctx } = env, me = ctx.senderId, a0 = (ctx.args[0] ?? "").toLowerCase();
    rememberSock(env.sock);
    if (["hit", "h", "stand", "s", "double", "d"].includes(a0)) return bjAct(env, a0.startsWith("h") ? "hit" : a0.startsWith("s") ? "stand" : "double");
    if (K.state.bj.has(me)) return ctx.reply(`🃏 ${tr("Kamu masih punya tangan berjalan:", "You still have a hand in play:")}\n${bjText(K.state.bj.get(me), true)}\n\n➡️ *hit* · *stand* · *double*`);
    if (!a0) return ctx.reply(tr(`🃏 *BLACKJACK*\nMulai: *${ctx.pfx}bj <bet>*\nLalu ketik *hit* (ambil), *stand* (cukup), *double* (taruhan ×2 + 1 kartu).\nBandar berhenti di 17 · blackjack bayar 3:2.`, `🃏 *BLACKJACK*\nStart: *${ctx.pfx}bj <bet>*\nThen type *hit*, *stand* or *double* (bet ×2 + 1 card).\nDealer stands on 17 · blackjack pays 3:2.`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const g = K.bjStart(bet); g.chat = ctx.chatId;
    K.state.bj.set(me, g);
    if (g.done) return bjFinish(env, g);
    return ctx.reply(`🃏 *BLACKJACK* — ${fmt(bet)} Gold\n${bjText(g, true)}\n\n➡️ *hit* · *stand* · *double*`);
  },
  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd || !ctx.text || ctx.text.length > 8 || !K.state.bj.has(ctx.senderId)) return false;
    const w = ctx.text.trim().toLowerCase();
    if (w === "hit" || w === "stand" || w === "double") return bjAct(env, w);
    return false;
  },
});

export default bj;
