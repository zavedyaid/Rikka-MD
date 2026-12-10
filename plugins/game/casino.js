import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const casino = definePlugin({
  name: "casino", aliases: ["kasino", "gamble"], category: "game", access: { group: true }, ownHelp: true,
  description: "Casino menu, your gambling stats and the profit ranking", usage: "casino · casino stats [@tag] · casino top",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, sub = (ctx.args[0] ?? "").toLowerCase();
    if (sub === "stats" || sub === "rekor") {
      const id = who(ctx) ?? ctx.senderId, s = db.users[id]?.casino ?? { net: 0, plays: 0, won: 0, lost: 0, best: 0 };
      return ctx.reply(tr(`📊 *Statistik Casino* — @${numberOf(id)}\n🎲 Main: ${fmt(s.plays)} · ✅ ${fmt(s.won)} · ❌ ${fmt(s.lost)}\n💹 Net: *${sign(s.net)}* Gold\n🏅 Kemenangan terbesar: ${fmt(s.best)} Gold`, `📊 *Casino stats* — @${numberOf(id)}\n🎲 Played: ${fmt(s.plays)} · ✅ ${fmt(s.won)} · ❌ ${fmt(s.lost)}\n💹 Net: *${sign(s.net)}* Gold\n🏅 Biggest win: ${fmt(s.best)} Gold`), { mentions: [id] });
    }
    if (sub === "top" || sub === "rank") {
      const top = Object.entries(db.users).filter(([, u]) => u.casino?.plays).sort((a, b) => b[1].casino.net - a[1].casino.net).slice(0, 10);
      if (!top.length) return ctx.reply(tr("📊 Belum ada yang berjudi.", "📊 Nobody has gambled yet."));
      return ctx.reply([`🏆 *${tr("Top Profit Casino", "Casino Profit Ranking")}*`, ...top.map(([id, u], i) => `${i + 1}. @${numberOf(id)} — ${sign(u.casino.net)} (${fmt(u.casino.plays)}×)`)].join("\n"), { mentions: top.map(([id]) => id) });
    }
    return ctx.reply(tr(
      `🎰 *CASINO*  _(Gold virtual)_\n\n*Lawan bandar*\n› *${p}slot <bet>* — mesin slot, 777 = ×1000\n› *${p}roulette <bet> <red|black|odd|…|0-36>*\n› *${p}dadu <bet> <big|small|seven|1-6>*\n› *${p}coin <bet> <head|tail>*\n› *${p}bj <bet>* — blackjack (hit / stand / double)\n› *${p}hilo <bet>* — tebak lebih tinggi/rendah, cash out\n› *${p}baccarat <bet> <player|banker|tie>*\n› *${p}wheel <bet>* — roda ×0 s/d ×5\n\n*Lawan pemain*\n› *${p}dadu @tag <bet>* · *${p}coin @tag <bet>* · *${p}highcard @tag <bet>*\n\n*Beramai-ramai*\n› *${p}jackpot <bet>* — pot grup, 1 pemenang acak\n\n› *${p}casino stats* · *${p}casino top*\n💡 Taruhan: ${fmt(K.MIN_BET)}–${fmt(K.MAX_BET)} · bisa *2k*, *1jt*, *half*, *all*`,
      `🎰 *CASINO*  _(virtual Gold)_\n\n*Against the house*\n› *${p}slot <bet>* — slot machine, 777 = ×1000\n› *${p}roulette <bet> <red|black|odd|…|0-36>*\n› *${p}dadu <bet> <big|small|seven|1-6>*\n› *${p}coin <bet> <head|tail>*\n› *${p}bj <bet>* — blackjack (hit / stand / double)\n› *${p}hilo <bet>* — guess higher/lower, cash out\n› *${p}baccarat <bet> <player|banker|tie>*\n› *${p}wheel <bet>* — wheel ×0 to ×5\n\n*Against players*\n› *${p}dadu @tag <bet>* · *${p}coin @tag <bet>* · *${p}highcard @tag <bet>*\n\n*Group game*\n› *${p}jackpot <bet>* — group pot, one random winner\n\n› *${p}casino stats* · *${p}casino top*\n💡 Bets: ${fmt(K.MIN_BET)}–${fmt(K.MAX_BET)} · accepts *2k*, *1m*, *half*, *all*`,
    ));
  },
});

export default casino;
