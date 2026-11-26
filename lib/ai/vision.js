import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { api, ApiError } from "../net/api.js";
import { config } from "../core/config.js";
import { pickText } from "../net/extract.js";
import { uploadImage } from "../messaging/upload.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * AI yang bisa "melihat": gambar → dikirim sebagai imageUrl, video → diambil satu frame (ffmpeg) lalu diperlakukan sebagai gambar.
 * Dipakai oleh semua command AI (.gemini .gpt …) dan AutoAI.
 *
 *   const visual = await attachVisual(ctx);          // null bila tidak ada gambar/video
 *   const data = await askAI("gemini", prompt, visual);
 *
 * Alurnya: gambar diunggah ke cdn.zavedya.id → GET /ai/<model>?prompt=…&imageUrl=<link>.
 * Bila model tidak bisa melihat (error, atau menjawab [TANPA_GAMBAR]), otomatis dicoba model berikutnya di VISION_CHAIN.
 * Ubah VISION_CHAIN / VISION_PARAM di sini bila API memakai nama lain.
 */
export const DEFAULT_VISION_PROMPT = "Jelaskan isi gambar ini secara singkat dan jelas.";
export const VISION_CHAIN = ["gemini", "gpt", "claude", "qwen", "kimi"];
export const VISION_PARAM = "imageUrl";
const MARK = "[TANPA_GAMBAR]";
// Model yang diminta ke API per penyedia. "gemini-3.6-flash" tidak ada di API → "Model tidak tersedia" (.gemini & AutoAI gagal).
const EXTRA = { gemini: { model: "gemini-2.5-flash" } };
const MODEL_ERR = /model.*(?:tidak tersedia|not (?:found|available|supported)|unavailable)|(?:tidak tersedia|unavailable).*model/i;

/*
 * Provider OpenAI-compatible ("bansos"): dipakai lewat model `bansos`.
 * Diatur di config.json: { "aiCustom": { "url": "https://…/v1", "key": "…", "model": "dpa/qwen3.8-flash" } }
 * Endpoint: POST <url>/chat/completions (Bearer key). Hasil dinormalkan ke bentuk yang sama dengan relay lama.
 */
const callBansos = async (prompt, visual = null) => {
  const c = config.aiCustom ?? {};
  if (!c.url || !c.key) throw new ApiError("aiCustom belum diatur di config.json");
  const base = String(c.url).replace(/\/+$/, "");
  const content = visual?.url
    ? typeof prompt === "string" && /https?:\/\//.test(prompt)
      ? prompt
      : [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: visual.url } }]
    : prompt;
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
    body: JSON.stringify({ model: c.model || "gpt-4o-mini", messages: [{ role: "user", content }] }),
    signal: AbortSignal.timeout(120_000),
  });
  const raw = await res.text();
  if (!res.ok) throw new ApiError(`bansos HTTP ${res.status}: ${raw.slice(0, 160)}`, { status: res.status, data: raw });
  let json;
  try { json = JSON.parse(raw); } catch { return { result: raw }; }
  const text = json?.choices?.[0]?.message?.content ?? json?.result ?? "";
  return { result: typeof text === "string" ? text : JSON.stringify(text), _raw: json };
};

// API per-model (owner: .modelapi <model> <api>) — bila diset, model itu ditanya ke API bernama, bukan default.
const modelApi = async (model) => {
  try {
    const { db } = await import("../core/database.js");
    return db.settings?.modelApis?.[model];
  } catch {
    return undefined;
  }
};

// GET /ai/<model>. Bila API menolak nama model di EXTRA, ulangi tanpa parameter model (pakai bawaan server) — jadi tidak mati lagi kalau nama modelnya berubah.
const callModel = async (candidate, params) => {
  const extra = EXTRA[candidate];
  const name = await modelApi(candidate);
  try {
    return await api.get(`/ai/${candidate}`, { ...params, ...extra }, name);
  } catch (err) {
    if (extra && MODEL_ERR.test(String(err?.message))) return api.get(`/ai/${candidate}`, params, name);
    throw err;
  }
};
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_TRIES = 3;

const run = (args, timeout = 30_000) =>
  new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => proc.kill("SIGKILL"), timeout);
    proc.stderr.on("data", (d) => (err += d));
    proc.on("error", (e) => {
      clearTimeout(timer);
      reject(e.code === "ENOENT" ? new Error(tl("lb.vision.vision.1")) : e);
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(new Error(tl("lb.vision.vision.2", { v: err.slice(-160).trim() })));
    });
  });

// Satu frame JPEG dari video (detik ke-1; kalau video lebih pendek, frame pertama).
export const frameFromVideo = async (buffer) => {
  fs.mkdirSync(config.paths.tmp, { recursive: true });
  const base = path.join(config.paths.tmp, `frame-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const input = `${base}.mp4`;
  const output = `${base}.jpg`;
  fs.writeFileSync(input, buffer);
  try {
    for (const at of ["1", "0"]) {
      await run(["-y", "-ss", at, "-i", input, "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-q:v", "3", "-pix_fmt", "yuvj420p", "-strict", "unofficial", output]).catch(() => {});
      if (fs.existsSync(output) && fs.statSync(output).size > 0) return fs.readFileSync(output);
    }
    throw new Error(tl("lb.vision.vision.3"));
  } finally {
    fs.rmSync(input, { force: true });
    fs.rmSync(output, { force: true });
  }
};

// Gambar / video dari pesan ini atau pesan yang di-reply → { url, kind } (null bila tidak ada).
export const attachVisual = async (ctx) => {
  const kind = ctx.mediaType ?? ctx.quotedMediaType;
  if (!["image", "video"].includes(kind)) return null;

  ctx.react?.("⏳");
  const media = await ctx.fetchMedia().catch(() => null);
  if (!media || !["image", "video"].includes(media.kind)) return null;
  if (media.buffer.length > MAX_BYTES) throw new ApiError(tl("lb.vision.vision.5", { v: media.kind === "video" ? "Video" : tl("lb.vision.vision.4"), v1: MAX_BYTES / 1024 / 1024 }));

  const isVideo = media.kind === "video";
  const buffer = isVideo ? await frameFromVideo(media.buffer) : media.buffer;
  const url = await uploadImage(buffer, { mimetype: isVideo ? "image/jpeg" : media.mimetype || "image/jpeg" });
  return { url, kind: media.kind };
};

const withVisual = (prompt, visual) =>
  [
    prompt,
    "",
    `[Lampiran: ${visual.kind === "video" ? "satu cuplikan (frame) dari sebuah video" : "sebuah gambar"} — ${visual.url}]`,
    `Jika kamu tidak dapat melihat lampiran tersebut, balas hanya dengan: ${MARK}`,
  ].join("\n");

/*
 * Tanya AI — semuanya lewat provider bansos (config.aiCustom), tanpa relay zavedya.
 * Hasil: JSON API + _via (model yang menjawab), _requested, _visual.
 */
export const askAI = async (model, prompt, visual = null) => {
  const data = await callBansos(prompt, visual);
  return Object.assign(data, { _via: "bansos", _requested: model === "bansos" ? model : `${model} (via bansos)`, ...(visual ? { _visual: visual } : {}) });
};

// Catatan kecil di akhir jawaban bila model dialihkan / sumbernya video.
export const noteOf = (data) => {
  const notes = [];
  if (data?._via && data._via !== data._requested) notes.push(tl("lb.vision.vision.9", { _via: data._via, _requested: data._requested }));
  if (data?._visual?.kind === "video") notes.push(tl("lb.vision.vision.10"));
  return notes.length ? `\n\n_${notes.join(" • ")}_` : "";
};
