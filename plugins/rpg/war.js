import * as C from "../../lib/rpg/clan.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { announce, rememberSock } from "../../lib/core/sched.js";
import { tr } from "../../lib/i18n/i18n.js";
import { ERR, announceWarStart, mins, rosterText, tagJid, warStatus, warStatusFor } from "./_shared.js";

/* ── .war ────────────────────────────────────────────────────────────────── */
export default definePlugin({
  name: "war",
  aliases: ["attack", "serang", "perang"],
  category: "rpg",
  ownHelp: true,
  description: "Clan war: status, attack an enemy, roster, surrender",
  usage: "war · war attack <no> · attack <no>",
  statusFor(env, clan) {
    return warStatusFor(env, clan);
  },
  async announceStart(env, war) {
    return announceWarStart(env, war);
  },
  async run(env) {
    const { ctx, sock } = env, p = ctx.pfx, me = ctx.senderId;
    rememberSock(sock);
    for (const out of C.settleDue()) await announce(Object.values(out.war.chats), C.settleText(out), out.payouts.map((x) => x.jid));
    const mine = C.clanOf(me);
    if (!mine) return ctx.reply(ERR.noClan(p));
    // `.attack 3` / `.serang 3` = `.war attack 3`
    const viaAlias = ["attack", "serang"].includes(ctx.command);
    const args = viaAlias ? ["attack", ...ctx.args] : ctx.args;
    const sub = (args[0] ?? "").toLowerCase();
    const war = C.warOf(mine);

    if (!sub || sub === "status") return ctx.reply(warStatusFor(env, mine));
    if (!war) return ctx.reply(warStatusFor(env, mine));

    if (sub === "roster" || sub === "target") return ctx.reply(rosterText(war, mine.id));

    if (sub === "surrender" || sub === "menyerah") {
      if (mine.members[me].role !== "leader") return ctx.reply(ERR.leaderOnly());
      if (!/^(yes|ya|y)$/i.test(args[1] ?? "")) return ctx.reply(tr(`🏳️ Menyerah = klan kalah. Ketik *${p}war surrender yes*`, `🏳️ Surrender = the clan loses. Type *${p}war surrender yes*`));
      const out = C.settleWar(war, { loser: mine.id });
      return announce([...Object.values(out.war.chats), ctx.chatId], C.settleText(out), out.payouts.map((x) => x.jid));
    }

    if (sub === "attack" || sub === "serang" || sub === "hit") {
      const rank = Number(args[1]);
      if (!Number.isInteger(rank) || rank < 1) return ctx.reply(`${rosterText(war, mine.id)}\n\n${tr(`Serang: *${p}war attack <no>*`, `Attack: *${p}war attack <no>*`)}`);
      const res = C.attackWar(war, mine.id, me, rank);
      if (res.error === "cooldown") return ctx.reply(tr(`⏳ Tunggu ${mins(res.ms)} lagi.`, `⏳ Wait ${mins(res.ms)} more.`));
      if (res.error === "noAttacks") return ctx.reply(tr("🗡️ Seranganmu sudah habis.", "🗡️ You're out of attacks."));
      if (res.error === "notInRoster") return ctx.reply(tr("ℹ️ Kamu tidak ada di roster war ini.", "ℹ️ You aren't on this war's roster."));
      if (res.error === "badRank") return ctx.reply(`${tr("❌ Nomor musuh tidak valid.", "❌ Invalid enemy number.")}\n\n${rosterText(war, mine.id)}`);
      if (res.error) return ctx.reply(`❌ ${res.error}`);
      const verdict = res.win ? tr(`🏆 MENANG — ${"⭐".repeat(res.stars)} (sisa HP ${Math.round(res.hpLeft * 100)}%)`, `🏆 WIN — ${"⭐".repeat(res.stars)} (${Math.round(res.hpLeft * 100)}% HP left)`) : tr(`💥 KALAH — merusak ${Math.round(res.dmgPct * 100)}% HP musuh`, `💥 LOST — dealt ${Math.round(res.dmgPct * 100)}% of their HP`);
      const gain = res.gained ? tr(` (+${res.gained} ⭐ untuk klan)`, ` (+${res.gained} ⭐ for the clan)`) : tr(" (tidak menambah bintang)", " (no new stars)");
      await ctx.reply(`⚔️ ${tagJid(me)} → *${res.foe.name}*\n${verdict}${gain}\n🗡️ ${tr("Sisa seranganmu", "Attacks left")}: ${res.left}\n\n⭐ ${C.stars(war, war.a)} - ${C.stars(war, war.b)}`, { mentions: [me] });
      if (C.warDone(war)) for (const out of C.settleDue()) await announce([...Object.values(out.war.chats), ctx.chatId], C.settleText(out), out.payouts.map((x) => x.jid));
      return undefined;
    }

    return ctx.reply(tr(`❓ Pakai: *${p}war* · *${p}war attack <no>* · *${p}war roster* · *${p}war surrender*`, `❓ Use: *${p}war* · *${p}war attack <no>* · *${p}war roster* · *${p}war surrender*`));
  },
});
