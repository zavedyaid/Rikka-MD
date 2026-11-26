/*
 * saudio — Stiker Audio (stiker gambar/GIF yang bersuara saat diketuk)
 * Taruh di: plugins/maker/saudio.js
 *
 * Cara pakai:
 *  • Video (maks 25 dtk)  : kirim/reply video + .saudio → otomatis jadi stiker GIF + suara video itu
 *  • Foto / stiker        : kirim/reply foto + .saudio → sesi 60 dtk → kirim/reply audio / VN
 *  • Sekali jalan         : kirim foto dengan caption .saudio sambil reply ke audio/VN
 *  • Custom pack          : .saudio PackName|Author   |   Batal: .saudio batal
 *
 * Inti konversi (fps/WebP/Ogg Opus/patch proto/kirim) ada di lib/messaging/audiosticker.js,
 * dipakai bareng command .s -audio.
 */
import fs from "node:fs/promises";
import { config } from "../../lib/core/config.js";
import { db } from "../../lib/core/database.js";
import { limitNotice } from "../../lib/core/exec.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { tr } from "../../lib/i18n/i18n.js";
import {
  MAX_AUDIO_SECONDS,
  audioExt,
  buildAudioMessage,
  buildAudioStickerVisual,
  isWebpAnimated,
  ownAudio,
  ownVisual,
  quotedAudio,
  quotedVisual,
  sendAudioSticker,
} from "../../lib/messaging/audiosticker.js";

const MAX_SECONDS = MAX_AUDIO_SECONDS;
const SESSION_SECONDS = 60;
const COST = 1; // limit dipotong HANYA saat stiker audio benar-benar terkirim (bukan di muka)

// Sesi disimpan global supaya tetap hidup walau plugin di-reload.
globalThis.__saudioSessions ??= new Map();
const sessions = globalThis.__saudioSessions;

const sessionKey = (ctx) => `${ctx.chatId}:${ctx.senderId}`;
const clearSession = (key) => {
  const s = sessions.get(key);
  if (s?.timer) clearTimeout(s.timer);
  sessions.delete(key);
};

const hasLimit = ({ role, user }) => Boolean(role?.premium) || (user?.limit ?? 0) >= COST;
const noLimitText = ({ user }) => tl("lb.exec.exec.2", { limit: user?.limit ?? 0, cost: COST });
const charge = async ({ ctx, role, user }) => {
  if (role?.premium || !user) return;
  user.limit = Math.max(0, user.limit - COST);
  db.save("users");
  if (config.features?.limitNotice !== false) {
    await ctx.reply(limitNotice({ cost: COST, left: user.limit }), { quoted: false, preview: {} }).catch(() => {});
  }
};

/* ── Media dari pesan ini / pesan yang di-reply (helper bersama di lib/messaging/audiosticker.js) ─────────── */

/* ── Sesi (foto/stiker → tunggu audio) ────────────────────────────────────────────────────────────────────── */
const startSession = (env, { stickerBuffer, animated }) => {
  const { sock, ctx } = env;
  const key = sessionKey(ctx);
  clearSession(key);

  // Teks dibuat sekarang (di dalam konteks bahasa pesan), bukan saat timer berbunyi.
  const expiredText = tr(
    `⏰ *Sesi stiker audio berakhir.*\nWaktu ${SESSION_SECONDS} detik habis. Kirim ulang fotonya kalau mau membuat lagi.`,
    `⏰ *Audio sticker session expired.*\nThe ${SESSION_SECONDS}-second window is over. Send the photo again to start over.`,
  );
  const timer = setTimeout(() => {
    if (!sessions.delete(key)) return;
    ctx.reply(expiredText, { preview: {} }).catch(() => {});
  }, SESSION_SECONDS * 1000);
  timer.unref?.();

  sessions.set(key, { stickerBuffer, animated, expiresAt: Date.now() + SESSION_SECONDS * 1000, processing: false, timer });
  void sock;

  return ctx.reply(
    [
      tr("🔊 *SESI STIKER AUDIO AKTIF*", "🔊 *AUDIO STICKER SESSION ACTIVE*"),
      tr(
        `Stiker disimpan sementara (${animated ? "animasi" : "statis"}), durasi sesi *${SESSION_SECONDS} detik*.`,
        `Sticker saved temporarily (${animated ? "animated" : "static"}), session lasts *${SESSION_SECONDS} seconds*.`,
      ),
      "",
      tr("Sekarang:", "Now:"),
      tr(`› Kirim *audio / VN / video* ke chat ini (maks ${MAX_SECONDS} dtk), atau`, `› Send an *audio / voice note / video* to this chat (max ${MAX_SECONDS}s), or`),
      tr(`› Reply audio/VN dengan *${ctx.pfx}saudio*`, `› Reply to an audio/voice note with *${ctx.pfx}saudio*`),
      tr(`› Batalkan: *${ctx.pfx}saudio batal*`, `› Cancel: *${ctx.pfx}saudio cancel*`),
    ].join("\n"),
    { preview: {} },
  );
};

const finishSession = async (env, session, media) => {
  const { sock, ctx } = env;
  const key = sessionKey(ctx);
  if (!hasLimit(env)) {
    clearSession(key);
    return ctx.reply(noLimitText(env), { preview: {} });
  }
  session.processing = true;
  ctx.react("⏳");

  try {
    const buffer = await media.download();
    if (!buffer?.length) throw new Error(tr("Gagal mengunduh audio.", "Failed to download the audio."));
    const audioMessage = await buildAudioMessage(sock, buffer, audioExt(media), media.seconds);
    await sendAudioSticker(sock, ctx.chatId, session.stickerBuffer, session.animated, audioMessage);
    clearSession(key);
    ctx.react("✅");
    await charge(env);
  } catch (err) {
    session.processing = false;
    ctx.react("❌");
    await ctx.reply(tr(`❌ Gagal menggabungkan suara ke stiker: ${err.message}`, `❌ Failed to merge the sound into the sticker: ${err.message}`), { preview: {} });
  }
};

const usage = (pfx) =>
  [
    tr("🔊 *STIKER AUDIO*", "🔊 *AUDIO STICKER*"),
    tr("Buat stiker gambar/GIF yang berbunyi saat diketuk.", "Make an image/GIF sticker that plays a sound when tapped."),
    "",
    tr(`*Versi video* (otomatis, maks ${MAX_SECONDS} dtk)`, `*Video version* (automatic, max ${MAX_SECONDS}s)`),
    tr(`› Kirim/reply video + *${pfx}saudio*`, `› Send/reply to a video + *${pfx}saudio*`),
    "",
    tr(`Ringkas: *${pfx}s -audio* (foto/video/stiker, sama seperti di atas).`, `Shortcut: *${pfx}s -audio* (photo/video/sticker, same as above).`),
    "",
    tr("*Versi foto / stiker*", "*Photo / sticker version*"),
    tr(`› Kirim/reply foto + *${pfx}saudio*`, `› Send/reply to a photo + *${pfx}saudio*`),
    tr(`› Lalu dalam ${SESSION_SECONDS} dtk kirim audio / VN (maks ${MAX_SECONDS} dtk)`, `› Then within ${SESSION_SECONDS}s send an audio / voice note (max ${MAX_SECONDS}s)`),
    "",
    tr(`Custom pack: *${pfx}saudio Pack|Author*`, `Custom pack: *${pfx}saudio Pack|Author*`),
  ].join("\n");

export default definePlugin({
  name: "saudio",
  aliases: ["stikeraudio", "stickeraudio", "audiosticker", "figurinhasom"],
  category: "maker",
  description: "Buat stiker bersuara (foto/GIF + audio, maks 25 detik)",
  usage: "saudio [Pack|Author] (foto/video/stiker, atau 'batal')",
  limit: 0, // dipotong manual lewat charge() setelah stiker terkirim

  async run(env) {
    const { sock, ctx, config: cfg } = env;
    const key = sessionKey(ctx);
    const session = sessions.get(key);
    const arg = ctx.argsStr.trim();

    if (/^(batal|cancel|stop)$/i.test(arg)) {
      if (!session) return ctx.reply(tr("⚠️ Tidak ada sesi stiker audio yang aktif.", "⚠️ There is no active audio sticker session."), { preview: {} });
      clearSession(key);
      ctx.react("✅");
      return ctx.reply(tr("✅ Sesi stiker audio dibatalkan.", "✅ Audio sticker session cancelled."), { preview: {} });
    }

    const ownVision = ownVisual(ctx);
    const ownSound = ownAudio(ctx);
    const quoVision = quotedVisual(ctx);
    const quoSound = quotedAudio(ctx);
    const visual = ownVision ?? quoVision;

    // Sesi aktif + reply ke audio dengan .saudio
    if (session && !session.processing && !ownVision && (ownSound || quoSound)) {
      return finishSession(env, session, ownSound ?? quoSound);
    }

    if (!visual) {
      if (session) {
        const left = Math.max(1, Math.ceil((session.expiresAt - Date.now()) / 1000));
        return ctx.reply(tr(`⏳ *Sesi masih aktif (${left} detik)*\nKirim audio/VN, atau reply audio dengan *${ctx.pfx}saudio*.`, `⏳ *Session still active (${left}s left)*\nSend an audio/voice note, or reply to an audio with *${ctx.pfx}saudio*.`), { preview: {} });
      }
      if (ownSound || quoSound) {
        return ctx.reply(tr(`⚠️ Pilih foto/stiker dulu dengan *${ctx.pfx}saudio*, baru kirim audionya dalam ${SESSION_SECONDS} detik.`, `⚠️ Pick a photo/sticker first with *${ctx.pfx}saudio*, then send the audio within ${SESSION_SECONDS} seconds.`), { preview: {} });
      }
      return ctx.reply(usage(ctx.pfx), { preview: {} });
    }

    if (visual.kind === "video" && visual.seconds > MAX_SECONDS) {
      return ctx.reply(tr(`⚠️ Durasi video maksimal *${MAX_SECONDS} detik*.`, `⚠️ Maximum video length is *${MAX_SECONDS} seconds*.`), { preview: {} });
    }

    if (!hasLimit(env)) return ctx.reply(noLimitText(env), { preview: {} });

    ctx.react("⏳");
    try {
      const [packArg, authorArg = ""] = arg.includes("|") ? arg.split("|").map((s) => s.trim()) : [arg, ""];
      const meta = {
        packname: packArg || cfg.sticker?.packname,
        author: (packArg ? authorArg : null) || cfg.sticker?.author,
      };

      const media = await visual.download();
      if (!media?.length) throw new Error(tr("Gagal mengunduh media.", "Failed to download the media."));

      const stickerBuffer = await buildAudioStickerVisual(media, visual.kind, meta);
      const animated = visual.kind === "video" || isWebpAnimated(stickerBuffer);

      // Foto/stiker dikirim bersama reply ke audio → langsung jadi
      if (ownVision && quoSound) {
        const audioBuf = await quoSound.download();
        const audioMessage = await buildAudioMessage(sock, audioBuf, audioExt(quoSound), quoSound.seconds);
        await sendAudioSticker(sock, ctx.chatId, stickerBuffer, animated, audioMessage);
        clearSession(key);
        ctx.react("✅");
        await charge(env);
        return;
      }

      // Video → pakai suara dari video itu sendiri
      if (visual.kind === "video") {
        try {
          const audioMessage = await buildAudioMessage(sock, media, "mp4", visual.seconds);
          await sendAudioSticker(sock, ctx.chatId, stickerBuffer, true, audioMessage);
          clearSession(key);
          ctx.react("✅");
          await charge(env);
          return;
        } catch {
          // video tanpa suara → minta audio terpisah lewat sesi
          return startSession(env, { stickerBuffer, animated: true });
        }
      }

      return startSession(env, { stickerBuffer, animated });
    } catch (err) {
      ctx.react("❌");
      return ctx.reply(tr(`❌ Gagal memproses media: ${err.message}`, `❌ Failed to process the media: ${err.message}`), { preview: {} });
    }
  },

  // Saat sesi aktif: audio/VN yang dikirim langsung (atau reply ke audio tanpa teks) otomatis digabungkan.
  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd) return;

    const session = sessions.get(sessionKey(ctx));
    if (!session || session.processing) return;
    if (Date.now() > session.expiresAt) return clearSession(sessionKey(ctx));

    const own = ownAudio(ctx);
    const quoted = quotedAudio(ctx);
    const media = own ?? (!ctx.text?.trim() ? quoted : null);
    if (!media) return;

    await finishSession(env, session, media);
  },
});
