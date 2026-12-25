import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const highcard = definePlugin({
  name: "highcard", aliases: ["kartu2", "hc"], category: "game", access: { group: true },
  description: "Card duel vs a player: highest card wins (A high; ♠ > ♥ > ♦ > ♣ breaks ties)", usage: "highcard @tag <bet>",
  async run(env) {
    const { ctx } = env, target = who(ctx);
    if (!target) return ctx.reply(tr(`🃏 *DUEL KARTU* — kartu tertinggi menang (A tertinggi; ♠️>♥️>♦️>♣️ bila sama)\nPakai: *${ctx.pfx}highcard @tag <bet>*`, `🃏 *CARD DUEL* — highest card wins (A high; ♠️>♥️>♦️>♣️ breaks ties)\nUse: *${ctx.pfx}highcard @tag <bet>*`));
    return challenge(env, "card", target, ctx.args.find((a) => !a.startsWith("@")));
  },
  passive: duelPassive,
});

export default highcard;
