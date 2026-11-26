import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const wheel = definePlugin({
  name: "wheel", aliases: ["roda", "fortune"], category: "game", access: { group: true },
  description: "Wheel of fortune: ×0 to ×5", usage: "wheel <bet>",
  async run(env) {
    const t = await takeBet(env, env.ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const mult = K.spinWheel(), net = settle(env, r, bet, Math.floor(bet * mult));
    const seg = K.WHEEL.map(([m]) => m).filter((v, i, a) => a.indexOf(v) === i).map((m) => `${K.WHEEL_ICON[m]}×${m}`).join(" ");
    await env.ctx.reply([`🎡 *WHEEL* — ${fmt(bet)} Gold`, `${K.WHEEL_ICON[mult]} ${tr("Berhenti di", "Stops at")} *×${mult}*`, `_${seg}_`, resultLine(net, bet, mult > 1 ? mult : null), wallet(r)].join("\n"));
  },
});

export default wheel;
