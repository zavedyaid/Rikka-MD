import fs from "node:fs";
import path from "node:path";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { apiList } from "../../lib/net/api.js";
import { db } from "../../lib/core/database.js";

/*
 * Helper bersama untuk plugin manajer plugin (addplugin / getplugin / delplugin / listplugin).
 * File underscore tidak dimuat loader.
 */
export const ROOT = path.resolve(config.paths.plugins);
export const BACKUP = path.join(config.paths.database, "plugin-backup");
export const SELF = path.join(ROOT, "owner", "addplugin.js"); // manajer ini sendiri tidak boleh ditimpa / dihapus lewat bot
export const SLUG = /^[a-z0-9][a-z0-9_-]{0,40}$/i;

export const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? walk(full) : e.name.endsWith(".js") ? [full] : [];
      })
    : [];

export const rel = (file) => path.relative(ROOT, file).replaceAll(path.sep, "/");

// "nama" | "kategori/nama" (.js opsional) → { category, name } atau null
export const parseRef = (value) => {
  const parts = String(value ?? "").replace(/\.js$/i, "").split("/").filter(Boolean);
  if (parts.length < 1 || parts.length > 2 || !parts.every((p) => SLUG.test(p))) return null;
  return parts.length === 2 ? { category: parts[0].toLowerCase(), name: parts[1] } : { category: null, name: parts[0] };
};

// Cari file yang ada: "kategori/nama" persis, atau "nama" di kategori mana pun.
export const locate = (ref) => {
  const files = walk(ROOT);
  if (ref.category) return files.find((f) => rel(f).toLowerCase() === `${ref.category}/${ref.name}.js`.toLowerCase());
  return files.find((f) => path.basename(f, ".js").toLowerCase() === ref.name.toLowerCase());
};

export const backup = (file) => {
  fs.mkdirSync(BACKUP, { recursive: true });
  const target = path.join(BACKUP, `${rel(file).replaceAll("/", "__")}.${Date.now()}.bak`);
  fs.copyFileSync(file, target);
  return target;
};


// Shared helpers from access.js
export const DAY = 86_400_000;

export const digits = (jid) => numberOf(jid) .replace(/\D/g, "");

export const isConfigOwner = (jid) => isOwnerIdentity({ pn: jid, lid: jid });

export const needTarget = (ctx, name, extra = "") =>
  ctx.reply(tl("own.access.1", { prefix: ctx.pfx, name, extra }));


// Shared helpers from api.js
export const normalize = (name) => String(name ?? "") .trim() .toLowerCase();

export const saveList = () => db.save("settings");
