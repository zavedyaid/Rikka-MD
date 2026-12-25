import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { config } from "../core/config.js";
import { sniff } from "../core/utils.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Unggah file (gambar, video, audio, dokumen) → link publik via Zavedya CDN.
 *   POST {cdn.uploadUrl}  (multipart, field "file")  → { success, url, key, size }
 *   uploadFile(buffer, { mimetype, fileName })  → untuk .tourl
 *   uploadImage(buffer, { mimetype })           → pembungkus untuk API yang butuh imageUrl
 *
 * Endpoint & batas dibaca dari config.cdn (config/config.json):
 *   cdn.uploadUrl  default https://cdn.zavedya.id/upload
 *   cdn.token      opsional → header x-upload-token
 *   cdn.maxBytes   default 90 MB (batas server CDN)
 */
const run = promisify(execFile);

const CDN = () => ({
  url: config.cdn?.uploadUrl || "https://cdn.zavedya.id/upload",
  token: process.env.CDN_UPLOAD_TOKEN || config.cdn?.token || "",
  max: Number(config.cdn?.maxBytes) || 90 * 1024 * 1024,
});

const EXT = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/x-matroska": "mkv",
  "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav", "audio/aac": "aac",
  "application/pdf": "pdf", "application/zip": "zip", "text/plain": "txt", "application/json": "json",
};

// Batas satu upload; plugin memakai ini buat validasi awal.
export const MAX_UPLOAD = CDN().max;

const randomName = (ext) => `rikka-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

export const uploadFile = async (buffer, { mimetype, fileName } = {}) => {
  if (!buffer?.length) throw new Error(tl("lb.upload.upload.1"));

  const cdn = CDN();
  if (buffer.length > cdn.max) throw new Error(tl("lb.upload.upload.2", { v: Math.round(cdn.max / 1024 / 1024) }));

  const mime = mimetype || sniff(buffer)?.mime || "application/octet-stream";
  const name = fileName || randomName(EXT[mime] ?? "bin");
  const tmp = path.join(os.tmpdir(), `up-${randomName("bin")}`);

  try {
    await fs.writeFile(tmp, buffer);
    const args = ["-sS", "-m", "180", "-w", "\n%{http_code}", "-F", `file=@${tmp};filename=${name};type=${mime}`];
    if (cdn.token) args.push("-H", `x-upload-token: ${cdn.token}`);
    args.push(cdn.url);

    const { stdout } = await run("curl", args, { maxBuffer: 16 * 1024 * 1024 });
    const nl = stdout.lastIndexOf("\n");
    const body = stdout.slice(0, nl).trim();
    const status = Number(stdout.slice(nl + 1).trim());

    let data = {};
    try { data = JSON.parse(body); } catch { /* bukan JSON (mis. halaman error) */ }

    if (status >= 200 && status < 300 && data?.url) return data.url;

    const detail = data?.details || data?.error || body.slice(0, 120) || `HTTP ${status}`;
    throw new Error(`Upload ke CDN gagal (HTTP ${status}) — ${detail}`);
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
};

export const uploadImage = async (buffer, opts = {}) =>
  uploadFile(buffer, { mimetype: opts.mimetype || sniff(buffer)?.mime || "image/jpeg", fileName: opts.fileName });
