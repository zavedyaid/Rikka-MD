/*
 * saudio — Stiker Audio (stiker gambar/GIF yang bersuara saat diketuk)
 * Taruh di: plugins/maker/stikeraudio.js
 *
 * Cara pakai:
 *  • Satu langkah : kirim/reply VIDEO + .saudio → visual + suara dari video itu sendiri (maks 30 dtk)
 *  • Dua langkah  : reply gambar/stiker dengan .saudio (video: *.saudio visual*) → sesi 5 menit
 *                   lalu reply audio/VN (atau video) dengan .saudio → suara diambil dari situ
 *  • Sekali jalan : kirim gambar + reply ke audio, pakai .saudio
 *  • Potong suara : tambah detik, mis. *.saudio 3-9* (mulai detik 3 sampai 9, maks 30 dtk)
 *  • Video biasa  : di langkah 2 dengan audio/VN, *.saudio video* → hasil diputar sebagai video GIF
 *  • Custom pack  : .saudio PackName|Author     |   Batal: .saudio batal
 *
 * Inti konversi (fps/WebP/Ogg Opus/patch proto/kirim) ada di lib/messaging/audiosticker.js,
 * dipakai bareng command .s -audio.
 */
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
  combineToGifVideo,
  isWebpAnimated,
  ownAudio,
  ownVisual,
  quotedAudio,
  quotedVisual,
  sendAudioSticker,
} from "../../lib/messaging/audiosticker.js";

const MAX_SECONDS = MAX_AUDIO_SECONDS;
const SESSION_SECONDS = 300; // 5 menit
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

/* ── Potongan "3-9" → start detik ke-3, panjang 6 dtk (maks 30). Tanpa itu: dari awal. ─────────────────────── */
const parseRange = (tokens) => {
  for (const t of tokens) {
    const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(String(t));
    if (m) {
      const start = parseFloat(m[1]);
      const end = parseFloat(m[2]);
      if (!(end > start)) return { error: true };
      return { start, maxSeconds: Math.min(MAX_SECONDS, end - start) };
    }
  }
  return { start: 0, maxSeconds: MAX_SECONDS };
};

/* ── Meta stiker (Pack|Author) ─────────────────────────────────────────────────────────────────────────────── */
const metaOf = (cfg, pipes) => ({
  packname: (pipes?.[1]?.trim() || "") || cfg.sticker?.packname,
  author: (pipes?.[2]?.trim() || "") || cfg.sticker?.author,
});

/* ── Sesi (visual tersimpan → tunggu audio) ────────────────────────────────────────────────────────────────── */
const startSession = (env, { stickerBuffer, rawBuffer, kind, animated, meta }) => {
  const { ctx } = env;
  const key = sessionKey(ctx);
  clearSession(key);

  const expiredText = tr(
    `⏰ *Sesi stiker audio berakhir.*\nWaktu ${SESSION_SECONDS} detik habis. Kirim ulang medianya kalau mau membuat lagi.`,
    `⏰ *Audio sticker session expired.*\nThe ${SESSION_SECONDS}-second window is over. Send the media again to start over.`,
  );
  const timer = setTimeout(() => {
    if (!sessions.delete(key)) return;
    ctx.reply(expiredText, { preview: {} }).catch(() => {});
  }, SESSION_SECONDS * 1000);
  timer.unref?.();

  sessions.set(key, { stickerBuffer, rawBuffer, kind, animated, meta, expiresAt: Date.now() + SESSION_SECONDS * 1000, processing: false, timer });

  return ctx.reply(
    [
      tr("🔊 *SESI STIKER AUDIO AKTIF*", "🔊 *AUDIO STICKER SESSION ACTIVE*"),
      tr(
        `Visual disimpan sementara (${animated ? "animasi" : "statis"}), durasi sesi *${SESSION_SECONDS} detik*.`,
        `Visual saved temporarily (${animated ? "animated" : "static"}), session lasts *${SESSION_SECONDS} seconds*.`,
      ),
      "",
      tr("Sekarang:", "Now:"),
      tr(`› Kirim *audio / VN / video* ke chat ini (maks ${MAX_SECONDS} dtk), atau`, `› Send an *audio / voice note / video* to this chat (max ${MAX_SECONDS}s), or`),
      tr(`› Reply audio/VN dengan *${ctx.pfx}saudio*`, `› Reply to an audio/voice note with *${ctx.pfx}saudio*`),
      tr(`› Potong suara: *${ctx.pfx}saudio 3-9*  ·  Video biasa: *${ctx.pfx}saudio video*`, `› Trim sound: *${ctx.pfx}saudio 3-9*  ·  Plain video: *${ctx.pfx}saudio video*`),
      tr(`› Batalkan: *${ctx.pfx}saudio batal*`, `› Cancel: *${ctx.pfx}saudio batal*`),
    ].join("\n"),
    { preview: {} },
  );
};

const finishSession = async (env, session, media, { gifVideo = false, range } = {}) => {
  const { sock, ctx } = env;
  const key = sessionKey(ctx);
  const r = range ?? { start: 0, maxSeconds: MAX_SECONDS };
  if (!hasLimit(env)) {
    clearSession(key);
    return ctx.reply(noLimitText(env), { preview: {} });
  }
  session.processing = true;
  ctx.react("⏳");

  try {
    const buffer = await media.download();
    if (!buffer?.length) throw new Error(tr("Gagal mengunduh audio.", "Failed to download the audio."));

    if (gifVideo) {
      const out = await combineToGifVideo(session.rawBuffer, session.kind, buffer, audioExt(media), { maxSeconds: r.maxSeconds });
      await sock.sendMessage(ctx.chatId, { video: out, mimetype: "video/mp4", gifPlayback: true }, { quoted: ctx.raw });
    } else {
      const audioMessage = await buildAudioMessage(sock, buffer, audioExt(media), media.seconds, r);
      await sendAudioSticker(sock, ctx.chatId, session.stickerBuffer, session.animated, audioMessage);
    }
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
    tr("*Versi foto / stiker* (dua langkah)", "*Photo / sticker version* (two steps)"),
    tr(`› Kirim/reply foto + *${pfx}saudio* (video: *${pfx}saudio visual*)`, `› Send/reply to a photo + *${pfx}saudio* (video: *${pfx}saudio visual*)`),
    tr(`› Lalu dalam ${SESSION_SECONDS} dtk reply audio / VN (maks ${MAX_SECONDS} dtk)`, `› Then within ${SESSION_SECONDS}s reply to an audio / voice note (max ${MAX_SECONDS}s)`),
    "",
    tr(`Potong suara: *${pfx}saudio 3-9*  ·  Hasil video biasa: *${pfx}saudio video*`, `Trim sound: *${pfx}saudio 3-9*  ·  Plain video output: *${pfx}saudio video*`),
    tr(`Ringkas: *${pfx}s -audio* (foto/video/stiker, sama seperti di atas).`, `Shortcut: *${pfx}s -audio* (photo/video/sticker, same as above).`),
    "",
    tr(`Custom pack: *${pfx}saudio Pack|Author*`, `Custom pack: *${pfx}saudio Pack|Author*`),
  ].join("\n");

export default definePlugin({
  name: "saudio",
  aliases: ["stikeraudio", "stickeraudio", "audiosticker", "figurinhasom"],
  category: "maker",
  description: `Buat stiker bersuara (foto/GIF + audio, maks ${MAX_SECONDS} detik)`,
  usage: "saudio [visual|video|3-9|Pack|Author] (foto/video/stiker, atau 'batal')",
  limit: 0, // dipotong manual lewat charge() setelah stiker terkirim

  async run(env) {
    const { sock, ctx, config: cfg } = env;
    const key = sessionKey(ctx);
    const session = sessions.get(key);
    const raw = ctx.argsStr.trim();
    const pipes = /^([^|]*)\|([^|]*)$/.exec(raw);
    const tokens = raw.split(/\s+/).filter(Boolean);
    const sub = (tokens[0] || "").toLowerCase();
    const visualOnly = sub === "visual" || sub === "v";
    const gifVideo = sub === "video";

    if (/^(batal|cancel|stop)$/i.test(raw)) {
      if (!session) return ctx.reply(tr("⚠️ Tidak ada sesi stiker audio yang aktif.", "⚠️ There is no active audio sticker session."), { preview: {} });
      clearSession(key);
      ctx.react("✅");
      return ctx.reply(tr("✅ Sesi stiker audio dibatalkan.", "✅ Audio sticker session cancelled."), { preview: {} });
    }

    const range = parseRange(tokens);
    if (range.error) {
      return ctx.reply(tr(`⚠️ Potongan tidak valid. Contoh: *${ctx.pfx}saudio 3-9* (mulai detik 3 sampai 9).`, `⚠️ Invalid range. Example: *${ctx.pfx}saudio 3-9* (from 3s to 9s).`), { preview: {} });
    }
    const meta = metaOf(cfg, pipes);

    const ownVision = ownVisual(ctx);
    const ownSound = ownAudio(ctx);
    const quoVision = quotedVisual(ctx);
    const quoSound = quotedAudio(ctx);

    // ── Kenyamanan: kirim/reply FOTO + reply audio dalam satu pesan → langsung jadi ──
    if (ownVision && ownVision.kind !== "video" && quoSound) {
      if (!hasLimit(env)) return ctx.reply(noLimitText(env), { preview: {} });
      ctx.react("⏳");
      try {
        const buf = await ownVision.download();
        if (!buf?.length) throw new Error(tr("Gagal mengunduh media.", "Failed to download the media."));
        const stickerBuffer = await buildAudioStickerVisual(buf, ownVision.kind, meta);
        const audioMessage = await buildAudioMessage(sock, await quoSound.download(), audioExt(quoSound), quoSound.seconds, range);
        await sendAudioSticker(sock, ctx.chatId, stickerBuffer, isWebpAnimated(stickerBuffer), audioMessage);
        ctx.react("✅");
        await charge(env);
      } catch (err) {
        ctx.react("❌");
        return ctx.reply(tr(`❌ Gagal memproses media: ${err.message}`, `❌ Failed to process the media: ${err.message}`), { preview: {} });
      }
      return;
    }

    // ── Media utama (reply diprioritaskan, seperti versi baru) ──
    const info = quoVision ?? quoSound ?? ownVision ?? ownSound;

    if (!info) {
      if (session) {
        const left = Math.max(1, Math.ceil((session.expiresAt - Date.now()) / 1000));
        return ctx.reply(tr(`⏳ *Sesi masih aktif (${left} detik)*\nKirim audio/VN, atau reply audio dengan *${ctx.pfx}saudio*.`, `⏳ *Session still active (${left}s left)*\nSend an audio/voice note, or reply to an audio with *${ctx.pfx}saudio*.`), { preview: {} });
      }
      return ctx.reply(usage(ctx.pfx), { preview: {} });
    }

    // ── VIDEO (tanpa "visual"): sumber audio kalau sesi aktif, kalau tidak = stiker bersuara satu langkah ──
    if (info.kind === "video" && !visualOnly) {
      if (!hasLimit(env)) return ctx.reply(noLimitText(env), { preview: {} });
      ctx.react("⏳");
      try {
        const buf = await info.download();
        if (!buf?.length) throw new Error(tr("Gagal mengunduh media.", "Failed to download the media."));

        if (session && !session.processing) {
          // Sesi aktif → video ini jadi SUMBER SUARA, visual dari sesi.
          if (gifVideo) {
            const out = await combineToGifVideo(session.rawBuffer, session.kind, buf, "mp4", { maxSeconds: range.maxSeconds });
            await sock.sendMessage(ctx.chatId, { video: out, mimetype: "video/mp4", gifPlayback: true }, { quoted: ctx.raw });
          } else {
            const audioMessage = await buildAudioMessage(sock, buf, "mp4", info.seconds, range);
            await sendAudioSticker(sock, ctx.chatId, session.stickerBuffer, session.animated, audioMessage);
          }
          clearSession(key);
          ctx.react("✅");
          await charge(env);
          return;
        }

        // Tanpa sesi → satu langkah: visual + suara dari video itu sendiri (sinkron).
        const stickerBuffer = await buildAudioStickerVisual(buf, "video", meta, range);
        try {
          const audioMessage = await buildAudioMessage(sock, buf, "mp4", info.seconds, range);
          await sendAudioSticker(sock, ctx.chatId, stickerBuffer, true, audioMessage);
          ctx.react("✅");
          await charge(env);
        } catch {
          // video tanpa suara → simpan sebagai visual, minta audio terpisah
          return startSession(env, { stickerBuffer, rawBuffer: buf, kind: "video", animated: true, meta });
        }
      } catch (err) {
        ctx.react("❌");
        return ctx.reply(tr(`❌ Gagal memproses media: ${err.message}`, `❌ Failed to process the media: ${err.message}`), { preview: {} });
      }
      return;
    }

    // ── LANGKAH 1: simpan visual (foto/stiker, atau video dengan "visual") ──
    if (ownVision || quoVision) {
      const vis = ownVision ?? quoVision;
      if (!hasLimit(env)) return ctx.reply(noLimitText(env), { preview: {} });
      ctx.react("⏳");
      try {
        const buf = await vis.download();
        if (!buf?.length) throw new Error(tr("Gagal mengunduh media.", "Failed to download the media."));
        const stickerBuffer = await buildAudioStickerVisual(buf, vis.kind, meta);
        const animated = vis.kind === "video" || isWebpAnimated(stickerBuffer);
        return startSession(env, { stickerBuffer, rawBuffer: buf, kind: vis.kind, animated, meta });
      } catch (err) {
        ctx.react("❌");
        return ctx.reply(tr(`❌ Gagal memproses media: ${err.message}`, `❌ Failed to process the media: ${err.message}`), { preview: {} });
      }
    }

    // ── LANGKAH 2: audio/VN → gabung ──
    if (ownSound || quoSound) {
      if (!session) {
        return ctx.reply(tr(`⚠️ Belum ada media visual (atau sesi sudah habis 5 menit). Reply gambar/stiker dengan *${ctx.pfx}saudio* dulu (video: *${ctx.pfx}saudio visual*).`, `⚠️ No visual media yet (or the 5-minute session ended). Reply to a photo/sticker with *${ctx.pfx}saudio* first (video: *${ctx.pfx}saudio visual*).`), { preview: {} });
      }
      return finishSession(env, session, ownSound ?? quoSound, { gifVideo, range });
    }

    return ctx.reply(tr(`❌ Jenis media tidak didukung. Pakai video (satu langkah), atau gambar/stiker (langkah 1) lalu audio/VN/video (langkah 2).`, `❌ Unsupported media type. Use a video (one step), or an image/sticker (step 1) then audio/voice note/video (step 2).`), { preview: {} });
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
