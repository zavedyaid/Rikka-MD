import { cardPayload, cardStyleAttempts, fetchAvatar, renderCard } from "../cards/cards.js";
import { db } from "../core/database.js";
import { config } from "../core/config.js";
import { t } from "../i18n/i18n.js";
import { isMaxLevel, rankLabel, rankOf, rankedUp } from "./levels.js";
import { logger } from "../core/logger.js";
import { expNeeded, formatNumber, progressBar } from "../core/utils.js";

/*
 * Notifikasi naik level otomatis. Dipanggil handler setelah EXP bertambah:
 *   const before = user.level; gainExp(user, n); await announceLevelUp(env, before);
 * Matikan di config.json → features.levelUpNotif = false.
 */
export const announceLevelUp = async ({ sock, ctx, user }, before) => {
  if (config.features?.levelUpNotif === false || ctx.fromMe || !(user.level > before)) return;

  const need = expNeeded(user.level);
  const maxed = isMaxLevel(user.level);
  const text = [
    t("lu.title"),
    t("lu.body", { num: ctx.senderNumber }),
    t("lu.levels", { before, after: user.level }),
    ...(rankedUp(before, user.level) ? [t("lu.rankUp", { rank: rankLabel(user.level) })] : []),
    ...(maxed ? [t("lu.max")] : [t("lu.exp", { exp: formatNumber(user.exp), need: formatNumber(need), pct: Math.round((user.exp / need) * 100) }), `     [${progressBar(user.exp, need)}]`]),
  ].join("\n");

  // Kartu gambar (link preview besar); gagal merender → pratinjau biasa.
  let card = null;
  try {
    card = await renderCard("levelup", {
      name: ctx.pushName || ctx.senderNumber,
      fallbackName: ctx.senderNumber,
      oldLevel: before,
      newLevel: user.level,
      rank: rankOf(user.level).name,
      ratio: 1, // naik level = bar penuh (EXP baru sudah mulai dari awal level berikutnya; lihat progres sekarang lewat .level)
      avatar: await fetchAvatar(sock, ctx.senderId),
    });
  } catch (err) {
    logger.warn(`Level-up card failed to render: ${err.message}`);
  }

  if (card) {
    const info = { text, mentions: [ctx.senderId], title: t("lu.previewTitle"), body: t("lu.previewBody", { before, after: user.level }) };
    const quoted = await ctx.quote();
    for (const attempt of cardStyleAttempts()) {
      const delivered = await sock.sendMessage(ctx.chatId, cardPayload(card, { ...info, style: attempt }), { quoted }).then(
        () => true,
        (err) => {
          logger.warn(`Level-up card (${attempt}) failed to send: ${err.message}`);
          return false;
        },
      );
      if (delivered) return;
    }
  }
  await ctx.reply(text, { mentions: [ctx.senderId], preview: {} }).catch(() => {});
};
