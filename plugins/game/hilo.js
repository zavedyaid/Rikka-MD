import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const hiloText = (g) => {
  const o = K.hiloOdds(g.card), pr = (x) => (x > 0 ? `×${(K.HILO_EDGE / x).toFixed(2)}` : "—");
  return `🎴 ${tr("Kartu", "Card")}: *${K.cardText({ r: g.card, s: 0 }).replace("♠️", "")}* · 🔥 ${g.streak}× · 💰 ×${g.mult.toFixed(2)} = ${fmt(Math.floor(g.bet * g.mult))}\n⬆️ *higher* ${pr(o.higher)}  ·  ⬇️ *lower* ${pr(o.lower)}${g.streak ? `  ·  💵 *cash*` : ""}`;
};

const hiloCash = async (env, g, auto = false) => {
  const { ctx } = env, r = game.getRpg(env.user), payout = Math.floor(g.bet * g.mult);
  K.state.hilo.delete(ctx.senderId);
  const net = settle(env, r, g.bet, payout);
  await ctx.reply([`⬆️ *HI-LO* — ${auto ? tr("batas ×100 tercapai!", "×100 cap reached!") : tr("cash out", "cash out")}`, `💵 ${fmt(payout)} Gold (×${g.mult.toFixed(2)}, ${g.streak} ${tr("tebakan benar", "correct")})`, resultLine(net, g.bet, null), wallet(r)].join("\n"));
};

const hiloAct = async (env, act) => {
  const { ctx } = env, g = K.state.hilo.get(ctx.senderId), r = game.getRpg(env.user);
  if (!g) return ctx.reply(tr(`⬆️ Kamu tidak sedang main. Mulai: *${ctx.pfx}hilo <bet>*`, `⬆️ You aren't in a game. Start: *${ctx.pfx}hilo <bet>*`));
  if (act === "cash") return g.streak ? hiloCash(env, g) : ctx.reply(tr("❌ Tebak dulu minimal sekali sebelum cash out.", "❌ Make at least one correct guess before cashing out."));
  const res = K.hiloGuess(g, act);
  if (res.error) return ctx.reply(tr("❌ Mustahil — tidak ada kartu yang bisa lebih tinggi/rendah. Pilih arah lain.", "❌ Impossible — no card can be higher/lower. Pick the other direction."));
  const shown = `${K.cardText({ r: res.prev, s: 0 }).replace("♠️", "")} → *${K.cardText({ r: res.next, s: 0 }).replace("♠️", "")}*`;
  if (!res.win) {
    K.state.hilo.delete(ctx.senderId);
    const net = settle(env, r, g.bet, 0);
    return ctx.reply([`⬆️ *HI-LO* — ${shown}`, tr(`💥 Salah! (${res.next === res.prev ? "kartu sama = kalah" : act === "higher" ? "kartu lebih rendah" : "kartu lebih tinggi"})`, `💥 Wrong! (${res.next === res.prev ? "equal card loses" : act === "higher" ? "the card was lower" : "the card was higher"})`), resultLine(net, g.bet, null), wallet(r)].join("\n"));
  }
  if (res.capped) return hiloCash(env, g, true);
  return ctx.reply(`⬆️ *HI-LO* — ${shown} ✅\n${hiloText(g)}`);
};

const hilo = definePlugin({
  name: "hilo", aliases: ["highlow", "hl"], category: "game", access: { group: true }, ownHelp: true,
  description: "Hi-Lo: guess higher or lower, build a streak multiplier, cash out any time", usage: "hilo <bet> · hilo higher|lower|cash",
  async run(env) {
    const { ctx } = env, me = ctx.senderId, a0 = (ctx.args[0] ?? "").toLowerCase();
    rememberSock(env.sock);
    if (["higher", "high", "h", "up", "naik", "lower", "low", "l", "down", "turun", "cash", "cashout", "c"].includes(a0)) return hiloAct(env, /^(h|high|up|naik)/.test(a0) ? "higher" : /^(l|low|down|turun)/.test(a0) ? "lower" : "cash");
    if (K.state.hilo.has(me)) return ctx.reply(`⬆️ ${tr("Kamu masih punya game berjalan:", "You still have a game running:")}\n${hiloText(K.state.hilo.get(me))}`);
    if (!a0) return ctx.reply(tr(`⬆️ *HI-LO*\nMulai: *${ctx.pfx}hilo <bet>*, lalu tebak kartu berikutnya *higher* / *lower* (ketik langsung). Tiap tebakan benar menaikkan pengali; *cash* kapan saja. Kartu sama = kalah. Batas ×${K.HILO_CAP}.`, `⬆️ *HI-LO*\nStart: *${ctx.pfx}hilo <bet>*, then guess whether the next card is *higher* / *lower* (just type it). Each correct guess raises the multiplier; *cash* any time. Equal card loses. Cap ×${K.HILO_CAP}.`));
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const { bet, r } = t; r.gold -= bet;
    const g = K.hiloStart(bet); g.chat = ctx.chatId;
    K.state.hilo.set(me, g);
    return ctx.reply(`⬆️ *HI-LO* — ${fmt(bet)} Gold\n${hiloText(g)}`);
  },
  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd || !ctx.text || ctx.text.length > 9 || !K.state.hilo.has(ctx.senderId)) return false;
    const w = ctx.text.trim().toLowerCase();
    if (w === "higher" || w === "lower" || w === "cash") return hiloAct(env, w);
    return false;
  },
});

export default hilo;
