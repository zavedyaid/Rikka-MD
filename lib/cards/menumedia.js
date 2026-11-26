import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { config } from "../core/config.js";
import { logger } from "../core/logger.js";

/*
 * Media menu (.menu): GIF dari config/menu/rikka.mp4 + audio (config/menu/rikka.{mp3,m4a,ogg,opus,wav}).
 *   - GIF   : rikka.mp4 tanpa suara (WhatsApp memutarnya sebagai GIF). Dibuat sekali, di-cache di tmp/menu/.
 *   - Audio : berkas audio terpisah bila ada; kalau tidak, suara diambil dari rikka.mp4. Tidak ada → null.
 * Berkas tidak ada / ffmpeg gagal → null (menu jatuh kembali ke gambar biasa). Dimatikan lewat config.json → menu.video / menu.audio = false.
 */
const run = promisify(execFile);
const DIR = path.join(config.paths.assets, "menu");
const TMP = path.join(config.paths.tmp, "menu");
const AUDIO_EXT = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg; codecs=opus", opus: "audio/ogg; codecs=opus", wav: "audio/wav" };

const memo = new Map(); // nama → { stamp, value }
const cached = async (name, source, make) => {
  const stat = fs.statSync(source);
  const stamp = `${stat.mtimeMs}:${stat.size}`;
  const hit = memo.get(name);
  if (hit?.stamp === stamp) return hit.value;
  const value = await make();
  memo.set(name, { stamp, value });
  return value;
};

const ffmpeg = async (args, output) => {
  fs.mkdirSync(TMP, { recursive: true });
  fs.rmSync(output, { force: true });
  await run("ffmpeg", ["-y", "-loglevel", "error", ...args, output], { timeout: 60_000 });
  return fs.readFileSync(output);
};

export const menuVideo = async () => {
  if (config.menu?.video === false) return null;
  const source = path.join(DIR, "rikka.mp4");
  if (!fs.existsSync(source)) return null;
  try {
    return await cached("video", source, async () => {
      try {
        return await ffmpeg(["-i", source, "-an", "-c:v", "copy", "-movflags", "+faststart"], path.join(TMP, "rikka-gif.mp4"));
      } catch {
        return fs.readFileSync(source); // tanpa ffmpeg: kirim apa adanya
      }
    });
  } catch (err) {
    logger.warn(`Menu video skipped (${err.message})`);
    return null;
  }
};

// WAJIB: audio menu selalu dikirim, tidak opsional.
//   menuAudio()          → rikka-short.mp3 (menu default, pendek)
//   menuAudio("all")     → rikka-all.mp3 (menu all / kategori); fallback ke rikka-short.mp3
// Format audio: mp3, m4a, ogg, opus, wav. Berkas tidak ada → lempar error (menu menampilkan peringatan).
export const menuAudio = async (kind) => {
  const base = kind === "all" ? "rikka-all" : "rikka-short";
  for (const [ext, mimetype] of Object.entries(AUDIO_EXT)) {
    for (const stem of [base, "rikka-short"]) {
      const file = path.join(DIR, `${stem}.${ext}`);
      if (fs.existsSync(file)) return await cached(`audio:${file}`, file, async () => ({ buffer: fs.readFileSync(file), mimetype }));
    }
  }
  throw new Error(`Audio menu wajib ada: assets/menu/${base}.mp3 tidak ditemukan (format didukung: ${Object.keys(AUDIO_EXT).join(", ")})`);
};
