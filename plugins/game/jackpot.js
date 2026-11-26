import { db } from "../../lib/core/database.js";

import * as K from "../../lib/rpg/casino.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as game from "../../lib/rpg/rpg.js";

import { rememberSock } from "../../lib/core/sched.js";

import { fmt, tr } from "../../lib/i18n/i18n.js";

import { numberOf } from "../../lib/core/utils.js";

import { who, nameOf, wallet, sign, BET_ERR, betErr, takeBet, resultLine, settle, pending, DUEL_MS, DUEL_NAME, challenge, resolveDuel, duelPassive } from "./_shared.js";

const jackpot = definePlugin({
  name: "jackpot", aliases: ["pot", "lotre"], category: "game", access: { group: true }, ownHelp: true,
  description: "Group jackpot: everyone adds to the pot for 60s, one random winner (weighted by bet) takes it",
  usage: "jackpot <bet> · jackpot (see pot)",
  async run(env) {
    const { ctx } = env, chat = ctx.chatId, me = ctx.senderId, p = ctx.pfx;
    rememberSock(env.sock);
    for (const out of K.settlePots()) await env.sock.sendMessage(out.chat, { text: out.text, mentions: out.mentions }).catch(() => {});
    const show = (pot) => {
      const left = Math.max(0, Math.ceil((pot.end - Date.now()) / 1000));
      const rows = Object.entries(pot.entries).sort((a, b) => b[1].bet - a[1].bet).map(([j, e]) => `• @${numberOf(j)} — ${fmt(e.bet)} (${Math.round((e.bet / pot.total) * 100)}%)`);
      return { text: [`💰 *JACKPOT* — ${tr("pot", "pot")} *${fmt(pot.total)}* Gold`, `⏳ ${left}s · 👥 ${rows.length}`, ...rows, "", tr(`Ikut/tambah: *${p}jackpot <bet>* · pemenang dapat ${100 - K.FEE_POT * 100}%`, `Join/add: *${p}jackpot <bet>* · the winner gets ${100 - K.FEE_POT * 100}%`)].join("\n"), mentions: Object.keys(pot.entries) };
    };
    if (!ctx.args.length) {
      const pot = K.potOf(chat);
      if (!pot) return ctx.reply(tr(`💰 *JACKPOT*\nBelum ada pot. Mulai: *${p}jackpot <bet>* — semua orang bisa ikut ${K.POT_MS / 1000} detik, 1 pemenang acak (peluang = proporsi taruhan) bawa ${100 - K.FEE_POT * 100}% pot. Minimal 2 peserta.`, `💰 *JACKPOT*\nNo pot yet. Start: *${p}jackpot <bet>* — anyone can join for ${K.POT_MS / 1000}s, one random winner (odds = share of bets) takes ${100 - K.FEE_POT * 100}% of the pot. Needs 2+ players.`));
      const s = show(pot); return ctx.reply(s.text, { mentions: s.mentions });
    }
    const t = await takeBet(env, ctx.args[0]); if (!t) return;
    const res = K.joinPot(chat, me, nameOf(env), t.r, t.bet);
    if (res.error) return ctx.reply(betErr(res));
    const s = show(res.pot), mine = Math.round(K.potChance(res.pot, me) * 100);
    return ctx.reply(`${res.fresh && Object.keys(res.pot.entries).length === 1 ? tr("🎉 Pot dibuka! Ajak teman ikut!\n", "🎉 Pot opened! Get your friends in!\n") : ""}${s.text}\n\n🎯 ${tr("Peluangmu", "Your odds")}: ${mine}%`, { mentions: s.mentions });
  },
});

export default jackpot;
