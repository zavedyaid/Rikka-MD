import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const coin = definePlugin({
  name: "coin", aliases: ["koin", "flip", "coinflip"], category: "game", access: { group: true }, ownHelp: true,
  description: "Coin flip: head/tail vs the house, or duel a player with @tag",
  usage: "coin <bet> <head|tail> · coin @tag <bet>",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, target = who(ctx);
    if (target) return challenge(env, "coin", target, ctx.args.find((a) => !a.startsWith("@")));
    const side = K.parseCoin(ctx.args[1]);
    if (!side) return ctx.reply(tr(`🪙 *KOIN*\n› *${p}coin <bet> head|kepala* / *tail|ekor* (×${K.COIN_PAY})\n› *${p}coin @tag <bet>* — duel lawan pemain`, `🪙 *COIN*\n› *${p}coin <bet> head* / *tail* (×${K.COIN_PAY})\n› *${p}coin @tag <bet>* — duel a player`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const res = K.flipCoin(), win = res === side, net = settle(env, r, bet, win ? Math.floor(bet * K.COIN_PAY) : 0);
    await ctx.reply([`🪙 *KOIN* — ${fmt(bet)} Gold ${tr("pada", "on")} *${side}*`, tr(`Hasil: *${res === "head" ? "kepala 🙂" : "ekor 🔸"}*`, `Result: *${res === "head" ? "heads 🙂" : "tails 🔸"}*`), resultLine(net, bet, win ? K.COIN_PAY : null), wallet(r)].join("\n"));
  },
  passive: duelPassive,
});

export default coin;
