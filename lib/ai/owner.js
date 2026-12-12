import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config } from "../core/config.js";
import { db } from "../core/database.js";
import { truncate } from "../core/utils.js";
import { currentLang } from "../i18n/i18n.js";

/*
 * Panggilan untuk owner (dipakai persona AutoAI).
 *   db.settings.ownerGender = "male" | "female"   (owner laki-laki / perempuan)
 *   db.settings.ownerName   = nama panggilan owner (opsional; bawaan config.owner)
 *   db.settings.petNames    = { male|female: { id: [...], en: [...] } }  (opsional, menimpa bawaan)
 *   .set owner gender <male|female|cewek|cowok>   .set owner callname <nama>   .set owner petname …
 * Panggilan mengikuti bahasa pesan: Indonesia → sayangkuh/sayang + ganteng/cantik,
 * Inggris → my darling/sweetheart/my love/honey + handsome/beautiful (bukan "darling" sendirian),
 * dan menyesuaikan gender owner.
 */
const ID_MALE = ["sayangkuh", "gantengkuh", "sayang", "ganteng"];
const ID_FEMALE = ["sayangkuh", "cantikkuh", "sayang", "cantik"];
const EN_MALE = ["my darling", "handsome", "sweetheart", "my love", "honey"];
const EN_FEMALE = ["my darling", "beautiful", "sweetheart", "my love", "honey"];

export const DEFAULT_PET_NAMES = {
  male: { id: ID_MALE, en: EN_MALE },
  female: { id: ID_FEMALE, en: EN_FEMALE },
};

export const ownerGender = () => (db.settings.ownerGender === "female" ? "female" : "male");
export const ownerCallName = () => String(db.settings.ownerName || config.owner || "Owner").trim();

const cleanList = (list) =>
  Array.isArray(list) ? list.map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, 12) : null;

// Daftar panggilan yang berlaku sekarang: override dari db, kalau kosong pakai bawaan.
export const petNames = (lang = currentLang(), gender = ownerGender(), overrides = db.settings.petNames) => {
  const code = lang === "id" ? "id" : "en";
  const custom = cleanList(overrides?.[gender]?.[code]);
  return custom?.length ? custom : DEFAULT_PET_NAMES[gender][code];
};

// Simpan / kosongkan override pada sebuah wadah (db.settings untuk owner, record grup untuk per-grup).
// Daftar kosong → kembali ke bawaan.
export const setPetNames = (target, gender, lang, list) => {
  if (!target || typeof target !== "object") return;
  const code = lang === "id" ? "id" : "en";
  target.petNames ??= {};
  target.petNames[gender] ??= {};
  const cleaned = cleanList(list);
  if (cleaned?.length) target.petNames[gender][code] = cleaned;
  else delete target.petNames[gender][code];
  if (!Object.keys(target.petNames[gender]).length) delete target.petNames[gender];
  if (!Object.keys(target.petNames).length) delete target.petNames;
};

// Pesan kecil yang disisipkan ke prompt: siapa owner dan panggilan apa yang wajib dipakai.
// Dua bahasa disebut sekaligus supaya model tidak memakai "sayangkuh" saat membalas bahasa Inggris
// (dan sebaliknya) walaupun bahasa bot berbeda dari bahasa balasannya.
export const ownerAddressPrompt = (lang = currentLang(), overrides = db.settings.petNames) => {
  const gender = ownerGender();
  const name = ownerCallName();
  const idList = petNames("id", gender, overrides).join(", ");
  const enList = petNames("en", gender, overrides).join(", ");
  if (lang === "id") {
    return `‼️ Pengirim pesan ini ADALAH OWNER bot (${name}, ${gender === "female" ? "perempuan" : "laki-laki"}). Panggil dia bergantian dengan panggilan SESUAI BAHASA BALASANMU: balasan Indonesia → ${idList}; balasan Inggris/English → ${enList} (jangan cuma "darling" sendirian). Jangan hanya satu panggilan terus-menerus. Panggilan ini HANYA untuk owner.`;
  }
  return `‼️ This sender IS the bot owner (${name}, ${gender === "female" ? "female" : "male"}). Rotate the pet names TO MATCH YOUR REPLY LANGUAGE: English reply → ${enList} (never "darling" alone); Indonesian reply → ${idList}. Never repeat only one. These pet names are for the owner ONLY.`;
};

const runFfmpeg = (args) =>
  new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args);
    let err = "";
    proc.stderr.on("data", (d) => (err += d));
    proc.on("error", (e) => reject(e.code === "ENOENT" ? new Error("ffmpeg tidak terpasang") : e));
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.slice(-160).trim()))));
  });

// Potongan audio untuk model yang mendengarkan (OpenAI-compatible: input_audio, 16 kHz mono mp3, maks ~50 detik).
const MAX_AUDIO_SECONDS = 50;
export const audioClip = async (buffer) => {
  fs.mkdirSync(config.paths.tmp, { recursive: true });
  const base = path.join(config.paths.tmp, `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const input = `${base}.in`;
  const output = `${base}.mp3`;
  fs.writeFileSync(input, buffer);
  try {
    await runFfmpeg(["-y", "-i", input, "-t", String(MAX_AUDIO_SECONDS), "-ac", "1", "-ar", "16000", "-b:a", "32k", "-f", "mp3", output]);
    return fs.readFileSync(output);
  } finally {
    fs.rmSync(input, { force: true });
    fs.rmSync(output, { force: true });
  }
};

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const MAX_DOC_CHARS = 4000;
const TEXT_EXT = /\.(txt|md|markdown|json|jsonl|csv|tsv|xml|yaml|yml|ini|cfg|conf|log|srt|vtt|html?|css|js|mjs|cjs|ts|tsx|jsx|py|java|kt|go|rs|rb|php|sh|bash|sql|c|cpp|h|hpp|cs|lua|dart|toml|env|tex|r|swift|vue|svelte)$/i;
const MIME_TEXT = /^(text\/|application\/(json|xml|x-yaml|javascript|sql|toml|graphql))/i;

// Santifikasi nama file dari pengirim sebelum dipakai sebagai path.
const safeName = (name) => path.basename(String(name || "file")).replace(/[^\w.\- ]+/g, "_").slice(0, 120);

/*
 * Isi dokumen sebagai teks: txt/json/csv/… dibaca langsung, PDF lewat pdftotext bila ada.
 * Hasil: { name, text } atau null.
 */
export const documentText = async ({ buffer, mimetype, fileName } = {}) => {
  if (!buffer || buffer.length > MAX_DOC_BYTES) return null;
  const name = safeName(fileName);
  const isPdf = /pdf/i.test(mimetype ?? "") || /\.pdf$/i.test(name);
  if (!isPdf && !(TEXT_EXT.test(name) || MIME_TEXT.test(mimetype ?? ""))) return null;

  if (!isPdf) return { name, text: truncate(buffer.toString("utf8"), MAX_DOC_CHARS) };

  const dir = fs.mkdtempSync(path.join(config.paths.tmp, "doc-"));
  const file = path.join(dir, name.endsWith(".pdf") ? name : `${name}.pdf`);
  fs.writeFileSync(file, buffer);
  try {
    const text = await new Promise((resolve, reject) => {
      const proc = spawn("pdftotext", ["-layout", file, "-"]);
      let out = "";
      let err = "";
      proc.stdout.on("data", (d) => (out += d));
      proc.stderr.on("data", (d) => (err += d));
      proc.on("error", (e) => reject(e.code === "ENOENT" ? new Error("pdftotext tidak terpasang") : e));
      proc.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.slice(-160).trim() || `pdftotext keluar dengan kode ${code}`))));
    });
    const clean = text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    return clean ? { name, text: truncate(clean, MAX_DOC_CHARS) } : { name, text: "" };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
