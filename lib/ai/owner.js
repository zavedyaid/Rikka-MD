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
 *   db.settings.ownerName   = nama panggilan owner (opsional; bawaan config.ownerName)
 *   .set owner gender <male|female|cewek|cowok>   .set owner callname <nama>
 * Panggilan mengikuti bahasa pesan: Indonesia → sayang/gantengku…, Inggris → darling/sweetheart…,
 * dan menyesuaikan gender owner (cantik untuk cewek, ganteng untuk cowok).
 */
const ID_MALE = ["sayangkuh", "gantengkuh", "sayang", "ganteng"];
const ID_FEMALE = ["sayangkuh", "cantikkuh", "sayang", "cantik"];
const EN_MALE = ["darling", "sweetheart", "handsome", "my love", "honey"];
const EN_FEMALE = ["darling", "sweetheart", "beautiful", "my love", "honey"];

export const ownerGender = () => (db.settings.ownerGender === "female" ? "female" : "male");
export const ownerCallName = () => String(db.settings.ownerName || config.owner || "Owner").trim();

export const petNames = (lang = currentLang(), gender = ownerGender()) =>
  lang === "id" ? (gender === "female" ? ID_FEMALE : ID_MALE) : gender === "female" ? EN_FEMALE : EN_MALE;

// Pesan kecil yang disisipkan ke prompt: siapa owner dan panggilan apa yang wajib dipakai.
export const ownerAddressPrompt = (lang = currentLang()) => {
  const gender = ownerGender();
  const name = ownerCallName();
  const list = petNames(lang, gender).join(", ");
  if (lang === "id") {
    return `‼️ Pengirim pesan ini ADALAH OWNER bot (${name}, ${gender === "female" ? "perempuan" : "laki-laki"}). Panggil dia bergantian dengan: ${list} — jangan hanya satu panggilan terus-menerus. Panggilan ini HANYA untuk owner.`;
  }
  return `‼️ This sender IS the bot owner (${name}, ${gender === "female" ? "female" : "male"}). Rotate the pet names: ${list} — never repeat only one. These pet names are for the owner ONLY.`;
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
