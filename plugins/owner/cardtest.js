import { definePlugin } from "../../lib/core/plugins.js";
import { CARD_KINDS, cardFingerprint, cardPayload, cardStyle, cardStyleAttempts, checkCards, fetchAvatar, renderCard } from "../../lib/cards/cards.js";
import { sampleData } from "../../lib/cards/sample.js";
import { db } from "../../lib/core/database.js";
import { logger } from "../../lib/core/logger.js";
import { svgRendererEnabled } from "../../lib/cards/svg.js";
import { t as tl } from "../../lib/i18n/i18n.js";

/*
 * Uji kartu (semua jenis: welcome, goodbye, levelup, profile, hero, atm, result, grid, register)
 * memakai data contoh — berguna bila kartu tidak muncul.
 *   .cardtest <jenis>   → kirim kartu dengan gaya aktif (.set owner cardstyle)
 * Bila gagal, alasan lengkapnya ditampilkan di sini (ffmpeg / font / aset / pengiriman).
 */
export default definePlugin({
  name: "cardtest",
  aliases: ["testcard", "tescard"],
  category: "owner",
  description: "Uji semua jenis kartu dan tampilkan error-nya",
  usage: "cardtest <jenis>",
  access: { owner: true },
  async run({ sock, ctx, group }) {
    const kind = (ctx.args[0] ?? "welcome").toLowerCase();
    if (!CARD_KINDS.includes(kind)) return ctx.reply(tl("own.cardtest.1", { v: CARD_KINDS.join(", "), prefix: ctx.pfx }));

    const env = await checkCards();
    if (!env.ok) return ctx.reply(tl("own.cardtest.2", { reason: env.reason }), { preview: {} });

    ctx.react("⏳");
    const meta = ctx.isGroup ? (await group().catch(() => ({}))).meta : null;
    const data = {
      ...sampleData(kind),
      bank: ctx.args[1],
      name: ctx.pushName || ctx.senderNumber,
      avatar: await fetchAvatar(sock, ctx.senderId),
      ...(ctx.isGroup ? { group: meta?.subject ?? "Grup Contoh", count: meta?.participants?.length ?? 100 } : {}),
    };

    let card;
    try {
      card = await renderCard(kind, data);
    } catch (err) {
      ctx.react("❌");
      return ctx.reply(tl("own.cardtest.3", { message: err.message }), { preview: {} });
    }

    const preferred = cardStyle();
    const renderer = svgRendererEnabled() ? "svg" : "ffmpeg";
    logger.info(`[cardtest] ${kind}: ${card.length} B sha=${cardFingerprint(card)} renderer=${renderer} style=${preferred}`);

    // Coba gaya yang aktif dulu, lalu cadangannya (preview = link preview relay, image = media upload).
    let sent = null;
    for (const attempt of cardStyleAttempts()) {
      const text = `🧪 Tes kartu *${kind}* — gaya: *${attempt}* · renderer: *${renderer}*${data.avatar ? "" : "\nℹ️ Foto profil tidak terbaca (dipakai tanpa foto)."}`;
      try {
        await sock.sendMessage(ctx.chatId, cardPayload(card, { text, mentions: [], title: `🧪 ${kind}`, body: data.group ?? data.title ?? data.name, style: attempt }));
        logger.info(`[cardtest] ${kind} terkirim via ${attempt}`);
        sent = attempt;
        break;
      } catch (err) {
        logger.warn(`[cardtest] ${kind} via ${attempt} gagal: ${err.message}`);
      }
    }
    if (sent) return ctx.react("✅");

    ctx.react("❌");
    await ctx.reply(tl("own.cardtest.4", { style: preferred, message: "semua gaya kirim gagal — lihat log", prefix: ctx.pfx, v: preferred === "preview" ? "image" : "preview" }), { preview: {} });
  },
});
