/*
 * audiosticker — inti "stiker bersuara" (dipakai .saudio dan .s -audio).
 * Sekali sumber: konversi video→WebP animasi (turunkan fps/kualitas bertahap),
 * audio→Ogg Opus (VN), patch proto agar stickerMessage bisa dibarengi audioMessage,
 * dan pengirim relayMessage.
 */
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { config } from "../core/config.js";
import { extractMessageContent, prepareWAMessageMedia, proto } from "../core/baileys.js";
import { t as tl } from "../i18n/i18n.js";
import { toWebp, withExif } from "./sticker.js";

const run = promisify(execFile);

export const MAX_AUDIO_SECONDS = 30; // batas durasi suara (VN/audio) — stiker bersuara resmi 10 dtk, bot ini pakai 30
export const MAX_WEBP_BYTES = 880 * 1024; // target ukuran stiker animasi
const VISUAL = new Set(["image", "video", "sticker"]);

const tmp = (ext) => path.join(config.paths.tmp, `asticker-${randomBytes(6).toString("hex")}.${ext}`);
const rm = (...files) => Promise.allSettled(files.map((f) => fs.rm(f, { force: true })));

/* ── Patch proto: stickerMessage + audioMessage (field 26) & audioStickerMessage (FutureProof, field 134) ── */
export const patchAudioStickerProto = () => {
  const M = proto?.Message;
  if (!M || M.__audioStickerPatched) return;

  if (M.StickerMessage) {
    const prevEncode = M.StickerMessage.encode;
    M.StickerMessage.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (audio && Object.prototype.hasOwnProperty.call(message, "audioMessage")) delete message.audioMessage;
      const w = prevEncode.call(this, message, writer);
      if (audio && M.AudioMessage) {
        message.audioMessage = audio;
        M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
      }
      return w;
    };

    if (typeof M.StickerMessage.fromObject === "function") {
      const prevFrom = M.StickerMessage.fromObject;
      M.StickerMessage.fromObject = function (object) {
        const msg = prevFrom.call(this, object);
        if (object?.audioMessage) {
          msg.audioMessage = M.AudioMessage?.fromObject ? M.AudioMessage.fromObject(object.audioMessage) : object.audioMessage;
        }
        return msg;
      };
    }
  }

  const prevMsgEncode = M.encode;
  M.encode = function (message, writer) {
    const asm = message?.audioStickerMessage;
    if (asm) {
      if (Object.prototype.hasOwnProperty.call(message, "stickerMessage")) delete message.stickerMessage;
      if (Object.prototype.hasOwnProperty.call(message, "audioStickerMessage")) delete message.audioStickerMessage;
    }
    const w = prevMsgEncode.call(this, message, writer);
    if (asm && M.FutureProofMessage) {
      message.audioStickerMessage = asm;
      M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
    }
    return w;
  };

  if (typeof M.fromObject === "function") {
    const prevMsgFrom = M.fromObject;
    M.fromObject = function (object) {
      const msg = prevMsgFrom.call(this, object);
      if (object?.audioStickerMessage) {
        const inner = object.audioStickerMessage.message || object.audioStickerMessage;
        if (inner?.stickerMessage && object.audioStickerMessage.message?.stickerMessage?.audioMessage) {
          inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) Object.setPrototypeOf(msg, inner);
      }
      return msg;
    };
  }

  M.__audioStickerPatched = true;
};

/* ── Konversi ─────────────────────────────────────────────────────────────────────────────────────────────── */
// Tangga [fps, ukuran, kualitas] dari paling bagus → paling pas-pasan.
// fps tinggi diprioritaskan (60 dulu buat klip pendek), lalu ukuran/q turun, fps paling terakhir turun.
const WEBP_LADDER = [
  [60, 384, 30], [60, 320, 15],
  [30, 512, 46], [30, 448, 30], [30, 384, 20], [30, 336, 13], [30, 288, 8],
  [24, 384, 14], [24, 336, 9],
  [20, 384, 12], [20, 320, 8], [20, 288, 5],
  [15, 320, 8],
  [10, 320, 9], [10, 288, 7],
];

// Durasi video (detik) buat nyaring tangga (klip panjang nggak akan muat di fps tinggi).
const probeSeconds = async (file) => {
  try {
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
    return Number(String(stdout).trim()) || 0;
  } catch {
    return 0;
  }
};

// Perkiraan ukuran relatif: ukuran^ngecil × kualitas^ngecil (hasil ukur empiris di mesin ini).
const sizeModel = (size, q) => Math.pow(size / 512, 1.17) * Math.pow(q / 46, 0.29);

// Video → WebP animasi maks `maxSeconds` dtk. fps tinggi diprioritaskan (60 buat klip pendek), turun pelan
// sampai masuk ≤ `maxBytes`. Supaya cepet, satu sampel pendek dipakai buat nebak rung awal.
export const videoToAnimatedWebp = async (buffer, { maxSeconds = MAX_AUDIO_SECONDS, maxBytes = MAX_WEBP_BYTES, start = 0 } = {}) => {
  await fs.mkdir(config.paths.tmp, { recursive: true });
  const input = tmp("mp4");
  const probe = tmp("webp");
  const output = tmp("webp");
  const vf = (fps, size) =>
    `fps=${fps},scale=${size}:${size}:force_original_aspect_ratio=decrease,format=rgba,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,setsar=1`;
  const encode = (fps, size, q, seconds, out) =>
    run("ffmpeg", [
      "-y", ...(start > 0 ? ["-ss", String(start)] : []), "-i", input, "-t", String(seconds), "-an", "-vf", vf(fps, size),
      "-c:v", "libwebp", "-lossless", "0", "-compression_level", "6", "-q:v", String(q),
      "-loop", "0", "-preset", "picture", out,
    ]);
  try {
    await fs.writeFile(input, buffer);
    const full = (await probeSeconds(input)) || maxSeconds;
    const dur = Math.min(Math.max(0, full - start) || maxSeconds, maxSeconds);
    // Klip panjang ≥ ~10s nggak bakal muat di 60fps → skip biar nggak buang 2 pass mahal.
    const ladder = dur > 10 ? WEBP_LADDER.filter(([fps]) => fps <= 30) : WEBP_LADDER;

    // Probe: encode `probeDur` detik di setting referensi (30fps/512/q46) buat ngukur "berat" videonya.
    const probeDur = Math.min(2, dur) || 2;
    await encode(30, 512, 46, probeDur, probe);
    const bytesPerSec = (await fs.stat(probe)).size / probeDur;

    // Rung pertama yang perkiraannya masuk limit; mundur 1 langkah biar kualitas nggak keskip kebanyakan.
    const est = ([fps, size, q]) => bytesPerSec * dur * (fps / 30) * sizeModel(size, q);
    let startIdx = ladder.findIndex((r) => est(r) <= maxBytes);
    startIdx = startIdx < 0 ? ladder.length - 1 : Math.max(0, startIdx - 1);

    let webp = null;
    for (let i = startIdx; i < ladder.length; i++) {
      const [fps, size, q] = ladder[i];
      await encode(fps, size, q, maxSeconds, output);
      webp = await fs.readFile(output);
      if (webp.length <= maxBytes) break;
    }
    return webp;
  } finally {
    await rm(input, probe, output);
  }
};

export const isWebpAnimated = (buf) =>
  Buffer.isBuffer(buf) && buf.length > 22 && ((buf.toString("ascii", 12, 16) === "VP8X" && (buf[20] & 0x02) !== 0) || buf.includes("ANIM"));

// Audio/video apa pun → Ogg Opus mono (VN), maks `maxSeconds` dtk. `start` = potong mulai detik ke-`start`.
export const toOggOpus = async (buffer, ext, { maxSeconds = MAX_AUDIO_SECONDS, start = 0 } = {}) => {
  await fs.mkdir(config.paths.tmp, { recursive: true });
  const input = tmp(ext);
  const output = tmp("ogg");
  try {
    await fs.writeFile(input, buffer);
    const { stderr } = await run("ffmpeg", [
      "-y", ...(start > 0 ? ["-ss", String(start)] : []), "-i", input, "-vn", "-map", "0:a:0", "-t", String(maxSeconds),
      "-af", "aresample=48000:async=1:first_pts=0",
      "-c:a", "libopus", "-b:a", "48k", "-vbr", "on", "-ac", "1", "-ar", "48000", "-application", "audio",
      "-f", "ogg", output,
    ]);
    const ogg = await fs.readFile(output);
    if (ogg.length < 200) throw new Error(tl("Jalur audio kosong atau terlalu pendek.", "The audio track is empty or too short."));
    const times = [...String(stderr).matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
    const last = times.at(-1);
    const seconds = last ? Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) : 0;
    return { ogg, seconds };
  } finally {
    await rm(input, output);
  }
};

const waveform = (seed, length = 64) => {
  const wf = Buffer.alloc(length);
  for (let i = 0; i < length; i++) wf[i] = 18 + ((seed?.length ? seed[(i * 19 + 7) % seed.length] : i * 11) % 76);
  return wf;
};

export const buildAudioMessage = async (sock, buffer, ext, fallbackSeconds = 0, { start = 0, maxSeconds = MAX_AUDIO_SECONDS } = {}) => {
  const { ogg, seconds } = await toOggOpus(buffer, ext, { start, maxSeconds });
  const { audioMessage } = await prepareWAMessageMedia(
    { audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true },
    { upload: sock.waUploadToServer },
  );
  const sec = seconds > 0 ? seconds : fallbackSeconds > 0 ? fallbackSeconds : 5;
  audioMessage.seconds = Math.max(1, Math.min(MAX_AUDIO_SECONDS, Math.round(sec)));
  audioMessage.ptt = true;
  audioMessage.mimetype = "audio/ogg; codecs=opus";
  if (!audioMessage.waveform?.length) audioMessage.waveform = waveform(ogg);
  return audioMessage;
};

export const sendAudioSticker = async (sock, chatId, stickerBuffer, animated, audioMessage) => {
  patchAudioStickerProto();
  const prepared = await prepareWAMessageMedia({ sticker: stickerBuffer, isAnimated: animated }, { upload: sock.waUploadToServer });
  prepared.stickerMessage.isAnimated = Boolean(animated);
  prepared.stickerMessage.audioMessage = audioMessage;

  const payload = {
    __proto__: prepared,
    audioStickerMessage: { message: prepared },
    messageContextInfo: { messageSecret: randomBytes(32) },
  };
  await sock.relayMessage(chatId, payload, {});
};

// Buffer visual (video/stiker/gambar) → WebP stiker (video pakai jalur fps bertahap).
export const buildAudioStickerVisual = async (buffer, kind, meta, opts = {}) => {
  const webp =
    kind === "video"
      ? await videoToAnimatedWebp(buffer, opts)
      : kind === "sticker"
        ? buffer
        : await toWebp(buffer, { animated: false, fit: true });
  return withExif(webp, { ...meta, emojis: ["🔊"] });
};

// Visual + audio → video MP4 (mode cadangan `.saudio video`: hasil diputar sebagai GIF berulang).
export const combineToGifVideo = async (visualBuffer, visualKind, audioBuffer, aExt, { maxSeconds = MAX_AUDIO_SECONDS } = {}) => {
  await fs.mkdir(config.paths.tmp, { recursive: true });
  const isVid = visualKind === "video";
  const fv = tmp(isVid ? "mp4" : "jpg");
  const fa = tmp(aExt || "ogg");
  const out = tmp("mp4");
  const enc = [
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "30",
    "-vf", "scale='trunc(min(720,iw)/2)*2':-2,format=yuv420p",
    "-c:a", "aac", "-b:a", "96k", "-t", String(maxSeconds), "-shortest", "-movflags", "+faststart",
  ];
  try {
    await fs.writeFile(fv, visualBuffer);
    await fs.writeFile(fa, audioBuffer);
    const head = isVid ? ["-y", "-stream_loop", "-1", "-i", fv] : ["-y", "-loop", "1", "-framerate", "10", "-i", fv];
    await run("ffmpeg", [
      ...head, "-i", fa, "-map", "0:v:0", "-map", "1:a:0",
      ...(isVid ? [] : ["-tune", "stillimage"]), ...enc, out,
    ]);
    return await fs.readFile(out);
  } finally {
    await rm(fv, fa, out);
  }
};

export const audioExt = (media) =>
  media.kind === "video" ? "mp4" : /ogg|opus/i.test(media.mimetype ?? "") ? "ogg" : /mp4|m4a|aac/i.test(media.mimetype ?? "") ? "m4a" : "mp3";

/* ── Ambil media (gambar/video/stiker/audio) dari pesan ini atau pesan yang di-reply ───────────────────────── */
const aMedia = (kind, mimetype, seconds, download) => ({ kind, mimetype: mimetype ?? "", seconds: Number(seconds ?? 0), download });

export const ownVisual = (ctx) => {
  if (!ctx.mediaType || !VISUAL.has(ctx.mediaType)) return null;
  const content = extractMessageContent(ctx.raw.message) ?? {};
  return aMedia(ctx.mediaType, ctx.mimetype, content[ctx.type]?.seconds, () => ctx.download());
};

export const ownAudio = (ctx) => {
  if (ctx.mediaType !== "audio") return null;
  const content = extractMessageContent(ctx.raw.message) ?? {};
  return aMedia("audio", ctx.mimetype, content[ctx.type]?.seconds, () => ctx.download());
};

export const quotedVisual = (ctx) => {
  if (!ctx.quotedMediaType || !VISUAL.has(ctx.quotedMediaType)) return null;
  const node = ctx.quoted?.[ctx.quotedType] ?? {};
  return aMedia(ctx.quotedMediaType, node.mimetype, node.seconds, () => ctx.downloadQuoted());
};

export const quotedAudio = (ctx) => {
  if (ctx.quotedMediaType !== "audio") return null;
  const node = ctx.quoted?.[ctx.quotedType] ?? {};
  return aMedia("audio", node.mimetype, node.seconds, () => ctx.downloadQuoted());
};
