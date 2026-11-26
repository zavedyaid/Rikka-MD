import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { sniff } from "../core/utils.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Unggah file (gambar, video, audio, dokumen) → link publik via Pomf (tanpa API key).
 *   POST https://pomf.lain.la/upload.php  (multipart, field "files[]") — dijalankan via curl
 *   uploadFile(buffer, { mimetype, fileName })  → untuk .tourl
 *   uploadImage(buffer, { mimetype })           → pembungkus untuk API yang butuh imageUrl
 */
const run = promisify(execFile);
const MIRRORS = ["https://pomf.lain.la/upload.php", "https://pomf2.lain.la/upload.php"];

const EXT = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/x-matroska": "mkv",
  "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav", "audio/aac": "aac",
  "application/pdf": "pdf", "application/zip": "zip", "text/plain": "txt", "application/json": "json",
};

export const MAX_UPLOAD = 50 * 1024 * 1024; // 50 MB

export const uploadFile = async (buffer, { mimetype, fileName } = {}) => {
  if (!buffer?.length) throw new Error(tl("lb.upload.upload.1"));
  if (buffer.length > MAX_UPLOAD) throw new Error(tl("lb.upload.upload.2", { v: MAX_UPLOAD / 1024 / 1024 }));

  const mime = mimetype || sniff(buffer)?.mime || "application/octet-stream";
  const name = fileName || `rikka-${Date.now()}.${EXT[mime] ?? "bin"}`;
  const errors = [];

  for (const endpoint of MIRRORS) {
    const tmp = path.join(os.tmpdir(), `up-${randomName()}`);
    try {
      await fs.writeFile(tmp, buffer);
      const { stdout } = await run("curl", ["-s", "-m", "90", "-F", `files[]=@${tmp};type=${mime}`, endpoint], { maxBuffer: 16 * 1024 * 1024 });
      const data = JSON.parse(stdout);
      const url = data?.files?.[0]?.url;
      if (url) return url;
      errors.push(`${new URL(endpoint).host}: ${stdout.slice(0, 80)}`);
    } catch (err) {
      errors.push(`${new URL(endpoint).host}: ${err.message?.slice(0, 100)}`);
    } finally {
      await fs.unlink(tmp).catch(() => {});
    }
  }
  throw new Error(`Upload gagal — ${errors.join(" | ")}`);
};

const randomName = () => `${Date.now()}-${Math.random().toString(36).slice(2)}.${EXT.missing ?? "bin"}`;

export const uploadImage = async (buffer, opts = {}) =>
  uploadFile(buffer, { mimetype: opts.mimetype || sniff(buffer)?.mime || "image/jpeg", fileName: opts.fileName });
