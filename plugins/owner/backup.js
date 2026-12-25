import { definePlugin } from "../../lib/core/plugins.js";
import fs from "node:fs";
import path from "node:path";
import { BACKUP_DIR, backupSettings, buildBackup, cleanBackups, findBackup, listBackups, refreshAutoBackup } from "../../lib/core/backup.js";
import { config } from "../../lib/core/config.js";
import { db } from "../../lib/core/database.js";
import { localeOf, t } from "../../lib/i18n/i18n.js";

/*
 * Owner only.  .backup [database | file | full | auto on|off [jam] | list | get <no> | clean]
 *   (kosong) / database : database + config
 *   file                : semua berkas proyek KECUALI node_modules, npm, session, database
 *   full                : seluruh proyek termasuk database + session (tanpa node_modules, npm)
 * Backup dibuat di memori, dikirim ke chat PRIBADI owner, lalu tidak disimpan di server (tidak menumpuk di folder backups/).
 */
const MODE_ALIAS = { database: "database", db: "database", data: "database", file: "file", files: "file", berkas: "file", full: "full", all: "full", semua: "full" };
const kb = (n) => (n / 1024).toFixed(1);
const when = (ms) => new Intl.DateTimeFormat(localeOf(), { timeZone: config.timezone, dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));

// Dokumen dikirim polos: tanpa lencana AI & tanpa label "diteruskan dari channel" (kombinasi itu bisa membuat dokumen tidak tampil di WhatsApp).
const PLAIN_DOC = { ai: false, contextInfo: { isForwarded: false, forwardingScore: 0, forwardedNewsletterMessageInfo: undefined } };

// Koneksi bisa putus saat kirim (mis. 408 connection lost) → tunggu socket terbuka lagi lalu coba ulang.
const openSock = (sock, ms = 45_000) =>
  new Promise((resolve) => {
    if (sock?.ws?.isOpen) return resolve(true);
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (sock?.ws?.isOpen) { clearInterval(iv); resolve(true); }
      else if (Date.now() - t0 > ms) { clearInterval(iv); resolve(false); }
    }, 1_000);
  });
const replyQuiet = (ctx, text) => ctx.reply(text, { preview: {} }).catch(() => {});

const sendZip = async ({ sock, ctx }, source, name, caption) => {
  const dest = ctx.isGroup ? ctx.senderPn ?? ctx.senderId : ctx.chatId;
  const document = Buffer.isBuffer(source) ? source : fs.readFileSync(source);
  const payload = { document, mimetype: "application/zip", fileName: name, caption, ...PLAIN_DOC };
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await sock.sendMessage(dest, payload);
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      if (!/connection|closed|timeout|timed out/i.test(err.message ?? "")) break;
      if (!(await openSock(sock))) break;
      await new Promise((r) => setTimeout(r, 2_000));
    }
  }
  if (lastErr) {
    await replyQuiet(ctx, t("bk.failed", { err: lastErr.message }));
    return false;
  }
  if (ctx.isGroup) await replyQuiet(ctx, t("bk.sentPrivate"));
  return true;
};

export default definePlugin({
  name: "backup",
  aliases: ["bk", "cadangan"],
  category: "owner",
  access: { owner: true },
  description: "Create database / files / full backups (sent, not stored) and schedule automatic backups",
  usage: "backup [database|file|full|auto on|off [hours]|list|get <no>|clean]",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, sub = (ctx.args[0] ?? "").toLowerCase();

    if (sub === "help") return ctx.reply(t("bk.help", { p }));

    if (sub === "list") {
      const all = listBackups();
      if (!all.length) return ctx.reply(t("bk.empty", { p }));
      return ctx.reply([t("bk.listHead", { n: all.length }), ...all.slice(0, 15).map((b, i) => `${i + 1}. ${b.name} — ${kb(b.size)} KB · ${when(b.at)}`), "", t("bk.help", { p }).split("\n").slice(3, 4).join("")].join("\n"));
    }

    if (sub === "get") {
      const found = findBackup(ctx.args[1]);
      if (!found) return ctx.reply(t("bk.notFound", { p }));
      return sendZip(env, path.join(BACKUP_DIR, found.name), found.name, `💾 ${found.name}`);
    }

    if (sub === "clean" || sub === "hapus") {
      const r = cleanBackups();
      return ctx.reply(r.removed ? t("bk.cleaned", { n: r.removed, size: kb(r.bytes) }) : t("bk.cleanNone"));
    }

    if (sub === "auto") {
      const mode = (ctx.args[1] ?? "").toLowerCase();
      const hours = Number(ctx.args[2]);
      db.settings.backup ??= {};
      if (mode === "on" || mode === "off") {
        db.settings.backup.auto = mode === "on";
        if (Number.isFinite(hours) && hours > 0) db.settings.backup.hours = hours;
        db.save("settings");
        refreshAutoBackup();
        const cur = backupSettings();
        return ctx.reply(mode === "on" ? t("bk.autoOn", { hours: cur.hours }) : t("bk.autoOff"));
      }
      const cur = backupSettings();
      return ctx.reply(t("bk.autoShow", { state: cur.auto ? t("bk.on") : t("bk.off"), hours: cur.hours, send: cur.sendToOwner ? t("bk.yes") : t("bk.no") }));
    }

    const mode = MODE_ALIAS[sub] ?? (sub ? null : "database");
    if (!mode) return ctx.reply(t("bk.help", { p }));
    try {
      await ctx.reply(`⏳ Membuat backup ${mode}…`, { preview: {} });
      const result = buildBackup({ mode });
      await sendZip(env, result.buffer, result.name, `${t("bk.created", { name: result.name, size: kb(result.size), files: result.files })}\n${t(`bk.mode.${mode}`)}`);
    } catch (err) {
      await replyQuiet(ctx, t("bk.failed", { err: err.message }));
    }
  },
});
