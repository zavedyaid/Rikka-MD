import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { api, ApiError } from "../net/api.js";
import { config } from "../core/config.js";
import { pickText } from "../net/extract.js";
import { sniff } from "../core/utils.js";
import { uploadImage } from "../messaging/upload.js";
import { audioClip, documentText } from "./owner.js";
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
 * Provider OpenAI-compatible: config.aiCustom (bila diisi) lalu cadangan gratis tanpa key.
 * Endpoint: POST <url>/chat/completions (Bearer key bila ada). Hasil dinormalkan ke { result }.
 */
const contentOf = (text) =>
  Array.isArray(text) ? text.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("") : String(text ?? "");

const openaiCompat = async ({ url, key, model }, prompt, visual, timeout = 60_000) => {
  const base = String(url).replace(/\/+$/, "");
  // Audio (voice note) → input_audio hanya untuk provider OpenAI-compatible; model yang tidak mendukung akan error dan dicoba provider berikutnya.
  const content = visual?.kind === "audio" && visual.buffer
    ? [{ type: "text", text: prompt }, { type: "input_audio", input_audio: { data: visual.buffer.toString("base64"), format: "mp3" } }]
    : visual?.url
    ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: visual.url } }]
    : prompt;
  const headers = { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (compatible; RikkaBot/1.0)" };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ model: model || "gpt-4o-mini", messages: [{ role: "user", content }] }),
    signal: AbortSignal.timeout(timeout),
  });
  const raw = await res.text();
  if (!res.ok) throw new ApiError(`${base} HTTP ${res.status}: ${raw.slice(0, 160)}`, { status: res.status, data: raw });
  let json;
  try { json = JSON.parse(raw); } catch { return { result: raw }; }
  const text = json?.choices?.[0]?.message?.content ?? json?.result ?? json?.response ?? "";
  const out = contentOf(text).trim();
  if (!out) throw new ApiError(`jawaban kosong dari ${base}`);
  return { result: out, _raw: json };
};

// Cadangan gratis TANPA key — dicoba berurutan bila provider sebelumnya gagal/mati.
//   kilo        : 200 permintaan/jam per IP, model gratis termasuk yang bisa lihat gambar
//   pollinations: ~100 balasan/hari per IP (tanpa key) — alias "openai" sudah ditolak, yang aktif "openai-fast"
//   ovh         : 2 permintaan/menit per IP (tanpa key, hanya teks)
//   kilo-vl     : model gratis yang benar-benar menerima gambar (kilo-auto/small)
// vision: true = bisa menerima gambar. Saat ada lampiran gambar/video, provider vision:false DILEWATI
// supaya tidak ada model buta yang menjawab mengarang.
const FREE_PROVIDERS = [
  { name: "kilo", url: "https://ai-gateway.kilo.ai/api/v1", model: "openrouter/free", vision: true },
  { name: "pollinations", url: "https://text.pollinations.ai/openai", model: "openai-fast", vision: false },
  { name: "ovh", url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1", model: "gpt-oss-120b", vision: false },
  { name: "kilo-vl", url: "https://ai-gateway.kilo.ai/api/v1", model: "kilo-auto/small", vision: true },
];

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

// Gambar / video / audio / dokumen / stiker dari pesan ini atau pesan yang di-reply → { url, kind } / { kind: "audio", buffer } / { kind: "document", text } (null bila tidak ada).
// Jenis ASLI dideteksi dari isi file (magic bytes), bukan dari label pesan: foto yang dikirim
// sebagai dokumen tetap dibaca sebagai gambar, video/audio yang dikirim sebagai file juga.
const VISUAL_KINDS = ["image", "video", "audio", "document", "sticker"];

// Jenis ASLI sebuah lampiran: dokumen bisa saja berisi gambar/video/audio (foto dikirim sebagai file).
export const mediaKindOf = (media) => {
  if (!media || media.kind !== "document") return media?.kind ?? null;
  const real = sniff(media.buffer);
  return ["image", "video", "audio"].includes(real.type) ? real.type : "document";
};

export const attachVisual = async (ctx) => {
  const kind = ctx.mediaType ?? ctx.quotedMediaType;
  if (!VISUAL_KINDS.includes(kind)) return null;

  ctx.react?.("⏳");
  const media = await ctx.fetchMedia().catch(() => null);
  if (!media || !VISUAL_KINDS.includes(media.kind)) return null;

  // Jenis asli dari isinya (dokumen bisa saja berisi gambar/video/audio).
  const effective = mediaKindOf(media);
  const real = media.kind === "document" ? sniff(media.buffer) : null;
  const mimetype = real?.mime ?? media.mimetype ?? "";

  // Stiker (webp) → PNG agar bisa dilihat model.
  if (media.kind === "sticker") {
    const png = await sharp(media.buffer, { animated: false }).png().toBuffer();
    const url = await uploadImage(png, { mimetype: "image/png" });
    return { url, kind: "sticker" };
  }

  // Dokumen biasa → teksnya jadi bagian prompt.
  if (media.kind === "document" && effective === "document") {
    const fileName = (ctx.mediaType === "document" ? ctx.raw?.message?.documentMessage?.fileName : ctx.quoted?.documentMessage?.fileName) ?? "file";
    const doc = await documentText({ buffer: media.buffer, mimetype, fileName }).catch(() => null);
    return doc ? { kind: "document", name: doc.name, text: doc.text } : { kind: "document", name: fileName, text: "" };
  }

  // Audio / voice note → dipotong singkat lalu dikirim ke model yang bisa mendengar (bila didukung).
  if (effective === "audio") {
    if (media.buffer.length > MAX_BYTES) throw new ApiError(tl("lb.vision.vision.5", { v: "Audio", v1: MAX_BYTES / 1024 / 1024 }));
    const buffer = await audioClip(media.buffer);
    return { kind: "audio", buffer };
  }

  if (media.buffer.length > MAX_BYTES) throw new ApiError(tl("lb.vision.vision.5", { v: effective === "video" ? "Video" : tl("lb.vision.vision.4"), v1: MAX_BYTES / 1024 / 1024 }));

  const isVideo = effective === "video";
  const buffer = isVideo ? await frameFromVideo(media.buffer) : media.buffer;
  const url = await uploadImage(buffer, { mimetype: isVideo ? "image/jpeg" : mimetype || "image/jpeg" });
  return { url, kind: effective };
};

const withVisual = (prompt, visual) =>
  [
    prompt,
    "",
    `[Lampiran: ${visual.kind === "video" ? "satu cuplikan (frame) dari sebuah video" : "sebuah gambar"} — ${visual.url}]`,
    `Jika kamu tidak dapat melihat lampiran tersebut, balas hanya dengan: ${MARK}`,
  ].join("\n");

/*
 * Tanya AI. Urutan provider: config.aiCustom (bila diisi) → cadangan gratis tanpa key.
 * Hasil: { result, _via (provider yang menjawab), _requested, _visual }.
 */
export const askAI = async (model, prompt, visual = null) => {
  const c = config.aiCustom ?? {};
  const chain = [];
  if (c.url) chain.push({ name: "bansos", url: c.url, key: c.key, model: c.model, vision: true });
  chain.push(...FREE_PROVIDERS);
  // Ada lampiran gambar/video → hanya provider yang bisa melihat yang dicoba.
  const needsEyes = visual && ["image", "video", "sticker"].includes(visual.kind);
  const candidates = needsEyes ? chain.filter((p) => p.vision) : chain;

  const seen = new Set();
  const errs = [];
  for (const p of candidates) {
    const sig = `${p.url}|${p.model}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    try {
      const data = await openaiCompat(p, prompt, visual);
      return Object.assign(data, { _via: p.name, _requested: model, ...(visual ? { _visual: visual } : {}) });
    } catch (err) {
      errs.push(`${p.name}: ${err.message}`);
    }
  }
  throw new ApiError(`Semua penyedia AI gagal — ${errs.join(" • ")}`);
};

// Catatan kecil di akhir jawaban bila model dialihkan / sumbernya video.
export const noteOf = (data) => {
  const notes = [];
  if (data?._via && data._via !== data._requested) notes.push(tl("lb.vision.vision.9", { _via: data._via, _requested: data._requested }));
  if (data?._visual?.kind === "video") notes.push(tl("lb.vision.vision.10"));
  return notes.length ? `\n\n_${notes.join(" • ")}_` : "";
};
