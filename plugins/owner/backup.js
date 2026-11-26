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

const sendZip = async ({ sock, ctx }, source, name, caption) => {
  const dest = ctx.isGroup ? ctx.senderPn ?? ctx.senderId : ctx.chatId;
  const document = Buffer.isBuffer(source) ? source : fs.readFileSync(source);
  try {
    await sock.sendMessage(dest, { document, mimetype: "application/zip", fileName: name, caption, ...PLAIN_DOC });
  } catch (err) {
    await ctx.reply(t("bk.failed", { err: err.message }), { preview: {} });
    return;
  }
  if (ctx.isGroup) await ctx.reply(t("bk.sentPrivate"), { preview: {} });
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
      await ctx.reply(t("bk.failed", { err: err.message }));
    }
  },
});
