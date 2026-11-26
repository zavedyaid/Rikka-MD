import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const dadu = definePlugin({
  name: "dadu", aliases: ["dice", "sicbo"], category: "game", access: { group: true }, ownHelp: true,
  description: "Dice: bet big/small/seven/number vs the house, or duel a player with @tag",
  usage: "dadu <bet> <big|small|seven|1-6> · dadu @tag <bet>",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, target = who(ctx);
    if (target) return challenge(env, "dice", target, ctx.args.find((a) => !a.startsWith("@")));
    const pick = K.parseDice(ctx.args[1]);
    if (!pick) return ctx.reply(tr(`🎲 *DADU* (2 dadu)\n› *${p}dadu <bet> big* — jumlah 8-12 (×${K.DICE_PAY.big})\n› *${p}dadu <bet> small* — jumlah 2-6 (×${K.DICE_PAY.small})\n› *${p}dadu <bet> seven* — jumlah 7 (×${K.DICE_PAY.seven})\n› *${p}dadu <bet> 1-6* — ada angka itu di salah satu dadu (×${K.DICE_PAY.number})\n› *${p}dadu @tag <bet>* — duel lawan pemain`, `🎲 *DICE* (2 dice)\n› *${p}dadu <bet> big* — total 8-12 (×${K.DICE_PAY.big})\n› *${p}dadu <bet> small* — total 2-6 (×${K.DICE_PAY.small})\n› *${p}dadu <bet> seven* — total 7 (×${K.DICE_PAY.seven})\n› *${p}dadu <bet> 1-6* — that number on either die (×${K.DICE_PAY.number})\n› *${p}dadu @tag <bet>* — duel a player`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const [a, b] = K.rollDice(), win = pick.test(a, b), net = settle(env, r, bet, win ? Math.floor(bet * pick.mult) : 0);
    await ctx.reply([`🎲 *DADU* — ${fmt(bet)} Gold ${tr("pada", "on")} *${pick.key}*`, `${K.DICE_FACE[a]} ${K.DICE_FACE[b]}  = *${a + b}*`, resultLine(net, bet, win ? pick.mult : null), wallet(r)].join("\n"));
  },
  passive: duelPassive,
});

export default dadu;
