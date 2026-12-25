import { authorize } from "./access.js";
import { withPluginApi } from "../net/api.js";
import { config } from "./config.js";
import { db } from "./database.js";
import { groups } from "../group/groups.js";
import { announceLevelUp } from "../rpg/levelup.js";
import { logger } from "./logger.js";
import { usageCard, usageNeeded } from "./usage.js";
import { gainExp } from "./utils.js";
import { sisaPenjara, teksPenjara } from "../rpg/penjara.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Satu pintu untuk menjalankan command (dipakai handler dan AutoAI):
 * akses → limit (dipotong di muka, dikembalikan bila gagal) → statistik & EXP → jalankan → pesan limit → naik level.
 */
const LOW = 3;

// Di penjara: semua perintah RPG & judi dikunci, kecuali yang hanya melihat data / mengurus akun.
const BOLEH_DI_PENJARA = new Set(["penjara", "rpg", "inventory", "ktp", "kk", "pajak", "leaderboard", "rekening", "surat", "bpjs", "rs", "panduan", "dompet", "uud", "lapor", "kalender", "pengadilan", "ekonomi", "makan", "setpin", "atmpin"]);
const JUDI = new Set(["wheel", "coin", "bj", "dadu", "baccarat", "casino", "roulette", "jackpot", "slot", "highcard", "hilo"]);
const ditahan = (plugin, user) => sisaPenjara(user.rpg ?? {}) > 0 && (JUDI.has(plugin.name) || (plugin.category === "rpg" && !BOLEH_DI_PENJARA.has(plugin.name)));

// Pesan setelah limit terpakai. Matikan dengan  .off owner limitnotice
export const limitNotice = ({ cost, left }) => {
  const total = config.limit?.default;
  const lines = [`🎟️ Limit terpakai *${cost}* • sisa *${left}*${total ? `/${total}` : ""}`];
  if (left <= 0) lines.push(tl("lb.exec.exec.1"));
  else if (left <= LOW) lines.push("⚠️ Limit hampir habis.");
  return lines.join("\n");
};

export const executeCommand = async (plugin, env, { announce = true } = {}) => {
  const { ctx, role, user } = env;

  const denied = await authorize(plugin, env);
  if (denied) {
    await ctx.reply(denied);
    return { ran: false, denied: true };
  }

  // Perintah tidak jelas (kosong / "help") → tampilkan cara pakai, tanpa memotong limit.
  if (usageNeeded(plugin, ctx)) {
    await ctx.reply(usageCard(plugin, ctx.pfx));
    return { ran: false, usage: true };
  }

  if (ditahan(plugin, user)) {
    await ctx.reply(teksPenjara(user.rpg, ctx.pfx));
    return { ran: false, jailed: true };
  }

  const cost = plugin.limit ?? 0;
  const charged = cost > 0 && !role.premium;
  if (charged) {
    if (user.limit < cost) {
      await ctx.reply(tl("lb.exec.exec.2", { limit: user.limit, cost }));
      return { ran: false, noLimit: true };
    }
    user.limit -= cost;
  }

  db.stats[plugin.name] = (db.stats[plugin.name] ?? 0) + 1;
  const levelBefore = user.level;
  gainExp(user, plugin.exp);
  db.save("users", "stats");

  logger.cmd({
    command: `${ctx.pfx}${ctx.command}`,
    name: ctx.pushName,
    number: ctx.senderNumber,
    where: ctx.isGroup ? (groups.peek(ctx.chatId)?.subject ?? "grup") : null,
  });
  ctx.typing?.();

  let failed = false;
  try {
    // Plugin dengan field `api: "nama"` → semua api.get/post-nya diarahkan ke API itu (tanpa mengubah kode plugin).
    await withPluginApi(plugin.api, () => plugin.run(env));
  } catch (err) {
    failed = true;
    if (charged) {
      user.limit += cost;
      db.save("users");
    }
    logger.error(`[${plugin.name}] ${err.stack ?? err.message}`);
    await ctx.reply(`❌ Terjadi kesalahan: ${err.message}`);
  }

  // Limit terpakai & tidak gagal → kabari sisa limitnya.
  if (!failed && charged && config.features?.limitNotice !== false) {
    await ctx.reply(limitNotice({ cost, left: user.limit }), { quoted: false, preview: {} }).catch(() => {});
  }

  // Setelah balasan command terkirim, baru umumkan kalau naik level.
  if (announce) await announceLevelUp(env, levelBefore);
  return { ran: true, failed };
};
