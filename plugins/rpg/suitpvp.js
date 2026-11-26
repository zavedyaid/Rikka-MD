import { botIdentities } from "../../lib/group/groups.js";
import { db } from "../../lib/core/database.js";
import { t } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { PENDING_MS, suitStore } from "../../lib/games/suit.js";
import { bare } from "../../lib/core/utils.js";
import { ACCEPT, DECLINE, accept, arm, betText, choose, decline, expirePending, fmt, mentionsOf, nameFor, say, tag } from "./_shared.js";

/*
 * Suit PvP lawan pemain lain (khusus grup).
 *
 *   .suitpvp @lawan [taruhan]
 *     → lawan membalas di grup:  terima = y / gas / yes / oke   ·   tolak = n / gak / no / gamau
 *     → kalau diterima, bot mengirim pilihan (✊ ✌️ ✋) ke CHAT PRIBADI masing-masing (rahasia)
 *     → setelah keduanya memilih: hitung mundur di grup → "Congratulations......" + kartu hasil
 *     → seri diulang sampai 3 ronde.  Hadiah: bonus gold + taruhan + XP untuk pemenang.
 *   .suitpvp batal   → batalkan tantangan / permainanmu
 *
 * State permainan ada di lib/suit.js; plugin .suitpick menerima tombol pilihan di chat pribadi.
 */
export default definePlugin({
  name: "suitpvp",
  aliases: ["suit", "suitpk"],
  category: "rpg",
  access: { group: true },
  description: "Rock-paper-scissors vs another player (tag them, pick in private chat, Gold + XP prize)",
  usage: "suitpvp @opponent [bet]  ·  suitpvp cancel",
  async run(env) {
    const { ctx, user, sock } = env, p = ctx.pfx;

    if (/^(batal|cancel|stop)$/i.test(ctx.args[0] ?? "")) {
      const mine = suitStore.ofPlayer(ctx);
      if (!mine) return ctx.reply(t("sp.notIn"));
      suitStore.remove(mine);
      return say(mine, t("sp.cancelled", { a: tag(mine.a), b: tag(mine.b), name: nameFor(ctx.senderId, ctx.pushName) }));
    }

    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender;
    if (!targetId) return ctx.reply(t("sp.noTag", { p }));
    if ([ctx.senderId, ctx.senderPn, ctx.senderLid].filter(Boolean).map(bare).includes(bare(targetId))) return ctx.reply(t("sp.self"));
    if (botIdentities(sock).includes(bare(targetId))) return ctx.reply(t("sp.bot"));
    const tu = db.users[targetId];
    if (!tu?.rpg) return ctx.reply(t("sp.notRpg"));
    if (suitStore.ofPlayer(ctx)) return ctx.reply(t("sp.busy", { p }));
    if (suitStore.ofJid(targetId)) return ctx.reply(t("sp.oppBusy"));

    const r = game.getRpg(user), tr = game.getRpg(tu);
    const bet = game.parseAmount(ctx.args.find((a) => /^(\d|all$|semua$)/i.test(a)), Math.min(r.gold, tr.gold));
    if (bet > r.gold) return ctx.reply(t("sp.goldYou", { n: fmt(bet), have: fmt(r.gold) }));
    if (bet > tr.gold) return ctx.reply(t("sp.goldOpp", { n: fmt(bet), have: fmt(tr.gold) }));

    const g = suitStore.create({
      chat: ctx.chatId, sock, prefix: p, bet,
      a: { id: ctx.senderId, pn: ctx.senderPn, lid: ctx.senderLid, name: nameFor(ctx.senderId, ctx.pushName) },
      b: { id: targetId, name: nameFor(targetId) },
    });
    arm(g, PENDING_MS, expirePending);
    await ctx.reply(
      t("sp.challenge", { a: tag(g.a), b: tag(g.b), bet: betText(g), sec: PENDING_MS / 1000 }),
      { mentions: mentionsOf(g) },
    );
  },

  // Jawaban tantangan (di grup) dan pilihan suit yang diketik (di chat pribadi).
  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd || !ctx.text) return;
    const t = ctx.text.trim().toLowerCase().replace(/[.!?\s]+$/g, "");

    if (ctx.isGroup) {
      const g = suitStore.pendingFor(ctx.chatId, ctx);
      if (!g) return;
      if (ACCEPT.test(t)) return accept(env, g);
      if (DECLINE.test(t)) return decline(env, g);
      return;
    }
    const choice = game.parseSuit(t);
    if (choice && suitStore.ofPlayer(ctx)?.state === "picking") return choose(env, choice);
  },
});
