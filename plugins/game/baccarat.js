import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const baccarat = definePlugin({
  name: "baccarat", aliases: ["bacarat", "bac"], category: "game", access: { group: true },
  description: "Baccarat: bet player (×2), banker (×1.95) or tie (×9)", usage: "baccarat <bet> <player|banker|tie>",
  async run(env) {
    const { ctx } = env, pick = ({ player: "player", p: "player", banker: "banker", b: "banker", tie: "tie", t: "tie", seri: "tie" })[(ctx.args[1] ?? "").toLowerCase()];
    if (!pick) return ctx.reply(tr(`🎴 *BACCARAT*\nPakai: *${ctx.pfx}baccarat <bet> <player|banker|tie>*\n› player ×2 · banker ×1.95 · tie ×9\nTerdekat ke 9 menang. Seri mengembalikan taruhan player/banker.`, `🎴 *BACCARAT*\nUse: *${ctx.pfx}baccarat <bet> <player|banker|tie>*\n› player ×2 · banker ×1.95 · tie ×9\nClosest to 9 wins. A tie returns player/banker bets.`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const d = K.dealBaccarat(), payout = K.baccaratPayout(pick, d.outcome, bet), net = settle(env, r, bet, payout);
    await ctx.reply([`🎴 *BACCARAT* — ${fmt(bet)} Gold ${tr("pada", "on")} *${pick}*`, `👤 Player: ${d.player.map(K.cardText).join(" ")} = *${d.pt}*`, `🏦 Banker: ${d.banker.map(K.cardText).join(" ")} = *${d.bt}*`, `🏁 ${tr("Pemenang", "Result")}: *${d.outcome}*`, resultLine(net, bet, payout > bet ? (payout / bet).toFixed(2).replace(/\.?0+$/, "") : null), wallet(r)].join("\n"));
  },
});

export default baccarat;
