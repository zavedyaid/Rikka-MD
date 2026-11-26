import { definePlugin } from "../../lib/core/plugins.js";
import { cardPayload, cardStyleAttempts, fetchAvatar, renderCard } from "../../lib/cards/cards.js";
import { db } from "../../lib/core/database.js";
import { targetsOf } from "../../lib/rpg/targets.js";
import { t } from "../../lib/i18n/i18n.js";
import { isMaxLevel, nextRank, rankLabel, rankOf } from "../../lib/rpg/levels.js";
import { expNeeded, formatNumber, numberOf, progressBar } from "../../lib/core/utils.js";

/*
 * Kartu level, rank (config/levels.json) & progres EXP — makin banyak chat, bar makin penuh.
 *   .level            → levelmu       .level @user / reply → level orang lain
 * Kiri = level sekarang, kanan = level berikutnya, bar = EXP menuju level berikutnya.
 */
export default definePlugin({
  name: "level",
  aliases: ["rank", "exp", "lvl"],
  category: "general",
  description: "Level card, rank & EXP progress",
  usage: "level [@user]",
  async run({ sock, ctx, user: self }) {
    const [target] = targetsOf(ctx, { fromArgs: false });
    const isSelf = !target;
    const jid = target ?? ctx.senderId;
    const user = isSelf ? self : (db.users[jid] ?? db.user(jid));

    const need = expNeeded(user.level);
    const maxed = isMaxLevel(user.level);
    const ratio = maxed ? 1 : need > 0 ? Math.min(1, user.exp / need) : 0;
    const percent = Math.round(ratio * 100);
    const name = isSelf ? ctx.pushName : (user.name ?? numberOf(jid));
    const upcoming = nextRank(user.level);

    const text = [
      t("lv.title", { level: user.level, rank: rankLabel(user.level), num: numberOf(jid) }),
      ...(maxed
        ? [t("lv.max")]
        : [
            t("lv.exp", { exp: formatNumber(user.exp), need: formatNumber(need), pct: percent }),
            `     [${progressBar(user.exp, need)}]`,
            t("lv.left", { left: formatNumber(Math.max(0, need - user.exp)), next: user.level + 1 }),
          ]),
      ...(upcoming ? [t("lv.nextRank", { rank: `${upcoming.emoji} ${upcoming.name}`, at: upcoming.from })] : []),
    ].join("\n");

    let card = null;
    try {
      card = await renderCard("levelup", {
        name, fallbackName: numberOf(jid), oldLevel: user.level, newLevel: maxed ? user.level : user.level + 1, rank: rankOf(user.level).name, ratio,
        avatar: await fetchAvatar(sock, jid),
      });
    } catch {
      /* tanpa kartu: teks saja */
    }
    if (!card) return ctx.reply(text, { mentions: [jid] });

    const info = { text, mentions: [jid], title: t("lv.cardTitle"), body: t("lv.cardBody", { level: user.level, pct: percent }) };
    const quoted = await ctx.quote();
    for (const attempt of cardStyleAttempts()) {
      try {
        // Gambar dulu. Link preview cuma cadangan kalau kirim gambar gagal.
        return await sock.sendMessage(ctx.chatId, cardPayload(card, { ...info, style: attempt }), { quoted });
      } catch {
        /* coba gaya berikutnya */
      }
    }
    return ctx.reply(text, { mentions: [jid], preview: {} });
  },
});
