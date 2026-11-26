import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const roulette = definePlugin({
  name: "roulette", aliases: ["rolet", "roul"], category: "game", access: { group: true },
  description: "Roulette: red/black, odd/even, low/high, dozens (d1-d3) or a number 0-36",
  usage: "roulette <bet> <red|black|odd|even|low|high|d1|d2|d3|0-36>",
  async run(env) {
    const { ctx } = env;
    const pick = K.parseRoulette(ctx.args[1]);
    if (!pick) return ctx.reply(tr(`🎡 *ROULETTE*\nPakai: *${ctx.pfx}roulette <bet> <pilihan>*\n› *red/merah · black/hitam* (×2)\n› *odd/ganjil · even/genap* (×2)\n› *low (1-18) · high (19-36)* (×2)\n› *d1 (1-12) · d2 (13-24) · d3 (25-36)* (×3)\n› *angka 0-36* (×36)`, `🎡 *ROULETTE*\nUse: *${ctx.pfx}roulette <bet> <pick>*\n› *red · black* (×2)\n› *odd · even* (×2)\n› *low (1-18) · high (19-36)* (×2)\n› *d1 (1-12) · d2 (13-24) · d3 (25-36)* (×3)\n› *number 0-36* (×36)`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const res = K.spinRoulette(pick), net = settle(env, r, bet, Math.floor(bet * res.mult));
    await ctx.reply([`🎡 *ROULETTE* — ${fmt(bet)} Gold ${tr("pada", "on")} *${pick.key}*`, `⚪ ${tr("Bola jatuh di", "The ball lands on")} ${res.color} *${res.n}*`, resultLine(net, bet, res.mult || null), wallet(r)].join("\n"));
  },
});

export default roulette;
