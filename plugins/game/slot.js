import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const slot = definePlugin({
  name: "slot", aliases: ["slots", "judi"], category: "game", access: { group: true },
  description: "Slot machine (777 = ×1000)", usage: "slot <bet>",
  async run(env) {
    const t = await takeBet(env, env.ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const { reels, mult } = K.spinSlot(), payout = Math.floor(bet * mult), net = settle(env, r, bet, payout);
    const jack = mult >= 200;
    await env.ctx.reply([`🎰 *SLOT* — ${fmt(bet)} Gold`, `┏━━━━━━━━━┓\n┃ ${reels.join(" ┃ ")} ┃\n┗━━━━━━━━━┛`, jack ? `🎉 *JACKPOT!!* ×${mult}` : "", resultLine(net, bet, mult || null), wallet(r)].filter(Boolean).join("\n"));
  },
});

export default slot;
