import { logger } from "../core/logger.js";
import { db } from "../core/database.js";
import { registry } from "../core/plugins.js";
import { executeCommand } from "../core/exec.js";
import { pickText } from "../net/extract.js";
import { truncate } from "../core/utils.js";
import { askAI } from "./vision.js";

/*
 * Mode agent AutoAI (khusus owner).
 *   masuk : "agent aktif" · "aktifkan agent" · "mode agent" · "wi agent"
 *   keluar: "agent off" · "matikan agent" · "keluar agent" · "stop"
 *
 * Selama mode aktif, setiap pesan owner dikerjakan agent langkah demi langkah:
 * agent memilih satu perintah bot, perintah dijalankan lewat executeCommand (hak owner),
 * hasilnya dikirim balik ke agent sampai tugas selesai atau batas langkah habis.
 * Sesi disimpan per chat di memori dan kedaluwarsa setelah 30 menit menganggur.
 */

const SESSION_TTL = 30 * 60_000;
export const MAX_STEPS = 6;

const sessions = new Map(); // chatId → { at }

export const agentSession = (chatId) => {
  const session = sessions.get(chatId);
  if (!session) return null;
  if (Date.now() - session.at > SESSION_TTL) {
    sessions.delete(chatId);
    return null;
  }
  return session;
};

export const openAgent = (chatId) => {
  const session = { at: Date.now() };
  sessions.set(chatId, session);
  return session;
};

export const closeAgent = (chatId) => sessions.delete(chatId);

export const touchAgent = (chatId) => {
  const session = sessions.get(chatId);
  if (session) session.at = Date.now();
};

const AGENT_WORD = /\b(agent|agen)\b/i;
const ON_WORD = /\b(aktif\w*|on|enable\w*|masuk|mulai|start\w*|hidup\w*|nyala\w*|mode)\b/i;
const OFF_WORD = /\b(off|nonaktif\w*|non-aktif\w*|mati\w*|keluar|stop|berhenti|batal\w*|selesai|exit|end|disable\w*)\b/i;
const BARE_EXIT = /^(stop|batal|exit|keluar|selesai|done|cancel|off)[\s.!?]*$/i;
const BARE_AGENT = /^(wa|wi|ai|bot)?\s*(agent|agen)(\s+(mode|on|aktif))?$/i;

/*
 * Perintah mode agent dari teks owner. Mengembalikan "on", "off", atau null (obrolan biasa).
 * Saat sesi aktif, kata keluar singkat ("stop", "batal", …) juga menutup sesi.
 */
export const agentCommand = (text, { active = false } = {}) => {
  const t = String(text ?? "").trim();
  if (!t) return null;
  if (active && BARE_EXIT.test(t)) return "off";
  if (!AGENT_WORD.test(t)) return null;
  if (OFF_WORD.test(t)) return "off";
  if (ON_WORD.test(t)) return "on";
  if (BARE_AGENT.test(t)) return "on";
  return null;
};

const CMD_TAG = /\[\[\s*CMD\s*:\s*([^\s\]]+)\s*([^\]]*?)\s*\]\]/i;

// Satu langkah agent: { command, args } atau null bila balasan AI adalah teks akhir.
export const parseAgentStep = (answer) => {
  const hit = String(answer ?? "").match(CMD_TAG);
  if (!hit) return null;
  return { command: hit[1].toLowerCase(), args: hit[2].replace(/[\r\n]+/g, " ").trim() };
};

// Perintah yang tidak boleh dijalankan agent: kode sembarang & yang bisa mematikan sesi.
const AGENT_SKIP = new Set(["eval", "exec", "addplugin", "delplugin", "restart", "agent"]);

const ascii = (text, max) =>
  truncate(
    String(text ?? "")
      .normalize("NFKD")
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
    max,
  );

// Daftar perintah yang tersedia untuk agent di chat ini (aturan akses statis: grup / private).
export const agentCatalog = (env) => {
  const { ctx } = env;
  const list = [];
  for (const plugin of registry.plugins) {
    if (AGENT_SKIP.has(plugin.name)) continue;
    const rule = plugin.access ?? {};
    if (rule.group && !ctx.isGroup) continue;
    if (rule.private && ctx.isGroup) continue;
    list.push({ name: plugin.name, desc: plugin.description ?? "" });
  }
  return list;
};

export const catalogLines = (list, width = 40) => list.map((c) => (width && c.desc ? `- ${c.name}: ${ascii(c.desc, width)}` : `- ${c.name}`));

// Perpendek deskripsi bertahap sampai muat (model gratis punya batas konteks kecil).
const catalogBlock = (list, budget = 9000) => {
  for (const width of [48, 30, 0]) {
    const lines = catalogLines(list, width);
    if (lines.join("\n").length <= budget || width === 0) return lines.join("\n");
  }
  return "";
};

export const agentPrompt = ({ task, catalog, steps = [], media = "", maxSteps = MAX_STEPS }) =>
  [
    "Kamu adalah AGENT di dalam bot WhatsApp Rikka-MD. Kamu bekerja langsung di bot dan menjalankan perintah bot atas perintah OWNER.",
    `Tugas dari owner: "${task}"`,
    media ? `Media pada pesan tugas: ${media}.` : "",
    "",
    "Balas HANYA dengan salah satu format:",
    "1) [[CMD: nama argumen]]  → jalankan SATU perintah bot (argumen opsional).",
    "2) Teks biasa (tanpa tag)  → tugas selesai; teks itu dikirim ke owner sebagai jawaban akhir.",
    "",
    "Aturan:",
    "- Satu perintah per balasan; hasilnya akan dikirim balik kepadamu.",
    "- Jangan mengarang hasil. Bila perintah gagal, baca errornya lalu coba cara lain atau akhiri dengan penjelasan.",
    "- Jangan menulis tag CMD di dalam penjelasan biasa.",
    `- Maksimal ${maxSteps} langkah.`,
    "",
    "Daftar perintah yang boleh kamu jalankan:",
    catalogBlock(catalog),
    steps.length ? `\nLangkah yang sudah dijalankan:\n${steps.map((s, i) => `${i + 1}. ${s.command} → ${s.outcome}`).join("\n")}` : "",
    "\nLangkah berikutnya:",
  ]
    .filter(Boolean)
    .join("\n");

const MEDIA_KINDS = ["image", "video", "audio", "document", "sticker"];

/*
 * Jalankan satu perintah sebagai owner dan tangkap hasilnya untuk agent.
 * Balasan perintah tetap terkirim ke chat; teks + statusnya dikembalikan sebagai observasi.
 */
export const executeAgentCommand = async (env, name, argsStr = "") => {
  const plugin = registry.resolve(name);
  if (!plugin?.run) return { ok: false, outcome: `perintah "${name}" tidak dikenal` };

  const { ctx } = env;
  const args = argsStr ? argsStr.split(/\s+/) : [];
  const captured = [];
  let sentMedia = false;

  const reply = async (content, opts) => {
    if (typeof content === "string") captured.push(content);
    else if (Buffer.isBuffer(content) || content instanceof Uint8Array) sentMedia = true;
    else if (content && typeof content === "object") {
      if (typeof content.text === "string") captured.push(content.text);
      else if (typeof content.caption === "string") captured.push(content.caption);
      if (MEDIA_KINDS.some((kind) => content[kind])) sentMedia = true;
    }
    return ctx.reply(content, opts);
  };

  const derived = {
    ...env,
    ctx: { ...ctx, command: name, args, argsStr, isCmd: true, text: `${ctx.prefix ?? "."}${name} ${argsStr}`.trim(), reply },
  };

  let result;
  try {
    result = await executeCommand(plugin, derived);
  } catch (err) {
    return { ok: false, outcome: `error: ${err.message}` };
  }

  const bits = [];
  if (result?.denied) bits.push("DITOLAK (aturan akses)");
  else if (result?.usage) bits.push("butuh argumen (kartu penggunaan dikirim)");
  else if (result?.noLimit) bits.push("limit habis");
  else bits.push(result?.ran ? "dijalankan" : "tidak dijalankan");
  const text = truncate(captured.join("\n").trim().replace(/\s+\n/g, "\n"), 600);
  if (text) bits.push(text);
  if (sentMedia) bits.push("[media terkirim ke chat]");
  return { ok: Boolean(result?.ran), outcome: bits.join(" → ") };
};

/*
 * Satu tugas owner di mode agent. ask/execute bisa diganti untuk pengujian offline.
 */
export const runAgentTurn = async (env, { ask = askAI, execute = executeAgentCommand, maxSteps = MAX_STEPS } = {}) => {
  const { ctx, role } = env;
  if (!role?.owner) return false;
  const task = String(ctx.text ?? "").trim();
  if (!task) return false;

  const model = db.settings.autoAiModel ?? "bansos";
  const catalog = agentCatalog(env);
  const media = [ctx.mediaType, ctx.quotedMediaType].filter((kind, i, all) => ["image", "video", "audio"].includes(kind) && all.indexOf(kind) === i).join(", ");
  const steps = [];
  const seen = new Map();

  ctx.typing?.();
  for (let i = 0; i < maxSteps; i++) {
    let answer;
    try {
      answer = String(pickText(await ask(model, agentPrompt({ task, catalog, steps, media, maxSteps }))) ?? "").trim();
    } catch (err) {
      logger.warn(`Agent: AI gagal — ${err.message}`);
      await ctx.reply(`❌ Agent gagal menghubungi AI: ${err.message}`, { preview: {} });
      return true;
    }

    const step = parseAgentStep(answer);
    if (!step) {
      const final = answer
        .replace(/\[\[[^\]]*\]\]/g, "")
        .replace(/^rikka(\s+takanashi)?\s*[:：-]\s*/i, "")
        .trim();
      if (final) await ctx.reply(truncate(final, 1500), { quoted: true, preview: {} });
      return true;
    }

    const key = `${step.command} ${step.args}`.trim();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count > 2) {
      await ctx.reply(`⚠️ Agent berhenti: perintah *${key}* diulang terus.`, { preview: {} });
      return true;
    }

    logger.info(`Agent running .${key} for ${ctx.senderNumber ?? ctx.senderId}`);
    const result = await execute(env, step.command, step.args);
    steps.push({ command: key, outcome: result.outcome });
  }

  await ctx.reply(`⚠️ Agent berhenti: batas ${maxSteps} langkah tercapai.`, { preview: {} });
  return true;
};
