import { definePlugin } from "../../lib/core/plugins.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/*
 * Status HD — render 1080p/720p 60fps lewat web, kirim balik ke WhatsApp.
 *
 * Alur:
 *   1. Kirim / reply video dengan caption `.statushd`  → bot simpan video,
 *      balas kode + link halaman render.
 *   2. Buka link, pilih 1080p 60fps / 720p 60fps. Render dikerjakan server
 *      panel (am.zavedya.id) pakai ffmpeg, progress-nya kelihatan di web.
 *   3. Kirim `.statushd <KODE>` (tombol di web sudah mengisi ini) → bot
 *      mengirim videonya + panduan biar tidak kekompres.
 *
 * Spool dipakai bersama server web ZaveDown (zavedown.zavedya.id):
 * /root/bot/data/statushd/<KODE>/
 *   source.mp4, session.json, render.json, out-1080p60.mp4, out-720p60.mp4
 */
const SPOOL = process.env.STATUSDH_DIR || "/root/bot/data/statushd";
const WEB = process.env.STATUSDH_WEB || "https://zavedown.zavedya.id/statushd/";
const MAX_BYTES = Number(process.env.STATUSDH_MAX_BYTES || 200 * 1024 * 1024);
const MAX_SECONDS = Number(process.env.STATUSDH_MAX_SECONDS || 300);

// Spool cuma cache: buang folder yang sudah lewat 24 jam biar tidak menumpuk (pernah sampai 727 MB).
const purgeOld = () => {
  try {
    for (const e of fs.readdirSync(SPOOL, { withFileTypes: true })) {
      const p = path.join(SPOOL, e.name);
      if (e.isDirectory() && Date.now() - fs.statSync(p).mtimeMs > 86_400_000) fs.rmSync(p, { recursive: true, force: true });
    }
  } catch {}
};
purgeOld();
setInterval(purgeOld, 3_600_000).unref?.();

const execFileAsync = promisify(execFile);
const CODE_RE = /^[A-Z0-9]{4,10}$/;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) code += ALPHABET[crypto.randomInt(ALPHABET.length)];
    if (!fs.existsSync(path.join(SPOOL, code))) return code;
  }
  return `S${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(file, value) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

async function probe(file) {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file],
      { maxBuffer: 4 * 1024 * 1024 },
    );
    const json = JSON.parse(stdout);
    const video = (json.streams || []).find((s) => s.codec_type === "video") || {};
    return {
      width: Number(video.width) || 0,
      height: Number(video.height) || 0,
      duration: Number(json.format?.duration) || 0,
      size: Number(json.format?.size) || 0,
      audio: (json.streams || []).some((s) => s.codec_type === "audio"),
    };
  } catch {
    return null;
  }
}

const fmtBytes = (b) => {
  const n = Number(b) || 0;
  if (n >= 1073741824) return `${(n / 1073741824).toFixed(2)} GB`;
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1024).toFixed(0)} KB`;
};

const fmtDur = (s) => {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

/** Newest finished render for a session, 1080p first. */
function bestRender(dir) {
  for (const quality of ["hd2x", "1080p60", "720p60"]) {
    const file = path.join(dir, `out-${quality}.mp4`);
    if (fs.existsSync(file) && fs.statSync(file).size > 2048) return { file, quality };
  }
  return null;
}

/*
 * Kode sekali pakai. Klaim dibuat atomik (O_EXCL) supaya dua permintaan bareng
 * tidak sama-sama lolos dan videonya kekirim dua kali. Kalau pengiriman gagal,
 * klaim dilepas biar user bisa coba lagi.
 */
const usedFile = (dir) => path.join(dir, "used.json");

function isUsed(dir) {
  return fs.existsSync(usedFile(dir));
}

function claim(dir, info) {
  try {
    const fd = fs.openSync(usedFile(dir), "wx");
    fs.writeSync(
      fd,
      JSON.stringify({ at: new Date().toISOString(), ...info }, null, 2),
    );
    fs.closeSync(fd);
    return true;
  } catch (err) {
    if (err.code === "EEXIST") return false;
    throw err;
  }
}

function release(dir) {
  try {
    fs.rmSync(usedFile(dir), { force: true });
  } catch {
    /* ignore */
  }
}

const GUIDE = [
  "📤 *BIAR TIDAK KEKOMPRES*",
  "1. Setelan WhatsApp → Penyimpanan dan data → Kualitas unggahan media → *HD*.",
  "2. Jangan tambah stiker, teks, emoji, atau filter — itu memaksa WA re-encode.",
  "3. Jangan upload ulang dari galeri. Dari chat: tekan lama video → *Teruskan* → *Status*.",
  "4. Status video maksimal ±60 detik.",
].join("\n");

export default definePlugin({
  name: "statushd",
  aliases: ["hdstatus", "statushd"],
  category: "maker",
  description: "Video → status HD 1080p/720p 60fps (render di web, kirim balik lewat bot)",
  usage: "statushd (kirim/reply video)  ·  statushd <KODE> (ambil hasil render)",
  limit: 0,

  async run({ ctx, sock }) {
    const arg = (ctx.argsStr || "").trim().toUpperCase();
    const code = CODE_RE.test(arg) ? arg : null;

    /* ── 1. Ambil hasil render: .statushd <KODE> ─────────────────────────── */
    if (code) {
      const dir = path.join(SPOOL, code);
      const session = readJson(path.join(dir, "session.json"));
      if (!session) {
        return ctx.reply(
          `❌ Kode *${code}* tidak ditemukan.\nKirim ulang videonya dengan caption *${ctx.pfx}statushd*.`,
          { preview: {} },
        );
      }
      if (session.chatId && session.chatId !== ctx.chatId && session.senderId !== ctx.senderId) {
        return ctx.reply("❌ Kode ini milik chat lain. Minta kode baru dari bot.", { preview: {} });
      }
      if (isUsed(dir)) {
        const used = readJson(usedFile(dir)) || {};
        const when = used.at ? ` (${new Date(used.at).toLocaleString("id-ID")})` : "";
        return ctx.reply(
          `❌ Kode *${code}* sudah dipakai${when}.\n` +
            `Satu kode cuma bisa dikirim *sekali* — kirim videonya lagi dengan caption *${ctx.pfx}statushd* buat dapat kode baru.`,
          { preview: {} },
        );
      }

      const render = bestRender(dir);
      if (!render) {
        const job = readJson(path.join(dir, "render.json")) || {};
        if (job.state === "rendering") {
          return ctx.reply(
            `⏳ *Lagi dirender* (${job.percent || 0}% · ${job.quality || ""}).\n` +
              `Tunggu sebentar, lalu kirim lagi *${ctx.pfx}statushd ${code}*.`,
            { preview: {} },
          );
        }
        if (job.state === "error") {
          return ctx.reply(
            `❌ Render gagal: ${job.error || "tidak diketahui"}\nBuka ${WEB}?code=${code} lalu coba kualitas lain.`,
            { preview: {} },
          );
        }
        return ctx.reply(
          `🎬 Video sudah masuk, tapi belum dirender.\nBuka ${WEB}?code=${code} → pilih 1080p 60fps atau 720p 60fps.`,
          { preview: {} },
        );
      }

      const size = fs.statSync(render.file).size;
      if (size > 96 * 1024 * 1024) {
        return ctx.reply(
          `❌ Hasil ${fmtBytes(size)} — terlalu besar untuk dikirim lewat WhatsApp.\n` +
            `Coba kualitas 720p di ${WEB}?code=${code}.`,
          { preview: {} },
        );
      }

      ctx.react?.("⏳");
      if (!claim(dir, { chatId: ctx.chatId, senderId: ctx.senderId, quality: render.quality })) {
        return ctx.reply(
          `❌ Kode *${code}* baru saja dipakai orang lain / permintaan sebelumnya.\n` +
            `Satu kode cuma bisa dikirim *sekali* — kirim videonya lagi buat dapat kode baru.`,
          { preview: {} },
        );
      }
      const buffer = fs.readFileSync(render.file);
      try {
        await ctx.reply(
          { video: buffer, mimetype: "video/mp4" },
          {
            caption:
              `✅ *STATUS HD · ${render.quality.replace("p60", "p 60fps")}*\n` +
              `> ${fmtBytes(session.size)} → ${fmtBytes(size)} · ${fmtDur(session.duration)}\n\n` +
              GUIDE,
          },
        );
      } catch (err) {
        // Pengiriman gagal → lepas klaim biar user bisa coba lagi.
        release(dir);
        throw err;
      }
      ctx.react?.("✅");
      return;
    }

    /* ── 2. Terima video: .statushd (kirim / reply video) ────────────────── */
    if (!ctx.hasMedia) {
      return ctx.reply(
        [
          "🎬 *STATUS HD*",
          `› Upload videonya di app *ZaveDown* → menu *Status HD* (paling gampang)`,
          `› Atau kirim / reply video di sini dengan caption *${ctx.pfx}statushd*`,
          `› Pilih 1080p 60fps atau 720p 60fps, tunggu render selesai`,
          `› Kirim kodenya ke sini: *${ctx.pfx}statushd A1B2C3* — bot yang kirim videonya`,
          `› Kode cuma bisa dipakai *sekali* (habis dikirim, kode mati)`,
          "",
          `Sudah punya kode? Kirim *${ctx.pfx}statushd A1B2C3*.`,
        ].join("\n"),
        { preview: {} },
      );
    }

    if (ctx.mediaType !== "video" && ctx.quotedMediaType !== "video") {
      return ctx.reply("❌ Yang bisa diproses cuma video. Kirim/reply video ya.", { preview: {} });
    }

    ctx.react?.("⏳");
    const media = await ctx.fetchMedia().catch(() => null);
    if (!media?.buffer?.length) {
      return ctx.reply("❌ Gagal mengunduh videonya. Coba kirim ulang.", { preview: {} });
    }
    if (media.buffer.length > MAX_BYTES) {
      return ctx.reply(
        `❌ Video ${fmtBytes(media.buffer.length)} — maksimal ${Math.round(MAX_BYTES / 1048576)} MB.`,
        { preview: {} },
      );
    }

    fs.mkdirSync(SPOOL, { recursive: true });
    const codeNew = newCode();
    const dir = path.join(SPOOL, codeNew);
    fs.mkdirSync(dir, { recursive: true });
    const source = path.join(dir, "source.mp4");
    fs.writeFileSync(source, media.buffer);

    const meta = await probe(source);
    if (!meta) {
      fs.rmSync(dir, { recursive: true, force: true });
      return ctx.reply("❌ File video tidak valid / tidak bisa dibaca.", { preview: {} });
    }
    if (meta.duration > MAX_SECONDS) {
      fs.rmSync(dir, { recursive: true, force: true });
      return ctx.reply(
        `❌ Durasi ${fmtDur(meta.duration)} — maksimal ${Math.round(MAX_SECONDS / 60)} menit.`,
        { preview: {} },
      );
    }

    writeJson(path.join(dir, "session.json"), {
      code: codeNew,
      chatId: ctx.chatId,
      senderId: ctx.senderId,
      senderNumber: ctx.senderNumber ?? null,
      createdAt: new Date().toISOString(),
      fileName: "source.mp4",
      title: meta.width && meta.height ? `Video ${meta.width}×${meta.height}` : "Video",
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      size: meta.size || media.buffer.length,
      fps: 30,
      audio: meta.audio,
    });

    await ctx.reply(
      [
        "🎬 *VIDEO DITERIMA*",
        `> ${meta.width}×${meta.height} · ${fmtDur(meta.duration)} · ${fmtBytes(meta.size || media.buffer.length)}`,
        "",
        `*KODE:* ${codeNew}`,
        `*LINK:* ${WEB}?code=${codeNew}`,
        "",
        "Buka link-nya, tekan videonya, lalu pilih:",
        "› *1080p 60fps* (paling tajam)",
        "› *720p 60fps* (lebih cepat)",
        "",
        `Kalau render sudah selesai, kirim *${ctx.pfx}statushd ${codeNew}* — atau tekan tombol “Kirim ke WhatsApp” di web.`,
        `_Kode sekali pakai — setelah videonya terkirim, kode ini tidak bisa dipakai lagi._`,
      ].join("\n"),
      { preview: {} },
    );
    return ctx.react?.("✅");
  },
});
