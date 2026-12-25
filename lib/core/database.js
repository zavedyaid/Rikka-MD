import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { logger } from "./logger.js";

const TABLES = ["users", "groups", "response", "stats", "settings", "redeem", "clans"];
const isPlain = (v) => v && typeof v === "object" && !Array.isArray(v);

const fill = (target, defaults) => {
  let changed = false;
  for (const [key, value] of Object.entries(defaults)) {
    if (target[key] === undefined) {
      target[key] = isPlain(value) ? structuredClone(value) : value;
      changed = true;
    } else if (isPlain(value) && isPlain(target[key])) {
      changed = fill(target[key], value) || changed;
    }
  }
  return changed;
};

const userDefaults = () => ({
  name: "",
  banned: false,
  premium: { on: false, expiredAt: 0 },
  limit: config.limit?.default ?? 25,
  exp: 0,
  level: 1,
  afk: -1,
  afkReason: "",
  rpg: null, // data RPG (lib/rpg.js) — dibuat otomatis saat pertama main
  reg: null, // data registrasi: { on, name, age, gender, sn, no, at } — diisi .register
  createdAt: Date.now(),
});

const groupDefaults = (id) => ({
  id,
  isBanned: false,
  welcome: false,
  goodbye: false,
  adminNotif: false,
  autoAi: false,
  ownerGreet: true,
  antiLink: false,
  antiSpam: false,
  delete: false,
  sWelcome: "",
  sBye: "",
  warnLink: {},
});

class Database {
  #dir = config.paths.database;
  #dirty = new Set();
  #timer = null;

  constructor() {
    for (const table of TABLES) this[table] = {};
  }

  #file(table) {
    return path.join(this.#dir, `${table}.json`);
  }

  load() {
    fs.mkdirSync(this.#dir, { recursive: true });
    const legacy = path.join(config.paths.root, "lib/database");

    for (const table of TABLES) {
      const file = this.#file(table);
      const old = path.join(legacy, `${table}.json`);

      if (!fs.existsSync(file) && fs.existsSync(old)) {
        fs.copyFileSync(old, file);
        logger.info(`Migrating legacy database: ${table}.json`);
      }

      try {
        this[table] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      } catch (err) {
        const backup = `${file}.corrupt-${Date.now()}`;
        fs.copyFileSync(file, backup);
        logger.warn(`${table}.json rusak (${err.message}) — dicadangkan ke ${path.basename(backup)}`);
        this[table] = {};
      }
    }

    // Migrasi mata uang: kunci lama "g\u006fld" → "rp" (saldo dijumlahkan, tidak hilang).
    const OLD = "g\u006fld";
    const migrate = (node) => {
      if (!node || typeof node !== "object") return false;
      let changed = false;
      if (Object.hasOwn(node, OLD)) {
        const value = node[OLD];
        node.rp = typeof value === "number" ? value + (Number(node.rp) || 0) : (node.rp ?? value);
        delete node[OLD];
        changed = true;
      }
      for (const child of Object.values(node)) changed = migrate(child) || changed;
      return changed;
    };
    // Database lama (masih pakai kunci lama) memakai nominal kecil: saldo dikali 1000 sekali saja,
    // supaya sebanding dengan gaji & harga baru. Setelah kunci diganti, blok ini tidak jalan lagi.
    const oldScale = Object.values(this.users ?? {}).some((u) => u?.rpg && Object.hasOwn(u.rpg, OLD));
    const up = (obj, key) => { if (typeof obj?.[key] === "number") obj[key] *= 1000; };
    if (oldScale) {
      for (const u of Object.values(this.users)) {
        const r = u?.rpg;
        if (!r) continue;
        for (const key of [OLD, "bank", "saldoLama"]) up(r, key);
        for (const account of Object.values(r.accounts ?? {})) up(account, "saldo");
      }
      up(this.settings, "kasNegara");
      up(this.settings?.negara, "bansos");
      up(this.settings?.negara, "korupsi");
      for (const range of Object.values(this.settings?.gaji ?? {})) { up(range, 0); up(range, 1); }
      for (const clan of Object.values(this.clans ?? this.settings?.clans ?? {})) up(clan, "treasury");
      for (const listing of this.settings?.market?.items ?? []) up(listing, "price");
      for (const table of TABLES) this.save(table);
    }
    for (const table of TABLES) if (migrate(this[table])) this.save(table);

    logger.ok(`Database ready — ${Object.keys(this.users).length} users, ${Object.keys(this.groups).length} groups`);
  }

  save(...tables) {
    for (const table of tables.length ? tables : TABLES) this.#dirty.add(table);
    this.#timer ??= setTimeout(() => this.flush(), 2000).unref();
  }

  flush() {
    clearTimeout(this.#timer);
    this.#timer = null;
    for (const table of this.#dirty) {
      const value = this[table];
      if (!value || typeof value !== "object") continue; // tabel belum di-load — jangan ditulis
      const file = this.#file(table);
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2));
      fs.renameSync(`${file}.tmp`, file);
    }
    this.#dirty.clear();
  }

  // Owner tambahan (.addowner) — disimpan sebagai deretan angka nomor / LID di settings.owners.
  isExtraOwner({ pn, lid } = {}) {
    const owners = this.settings.owners;
    if (!Array.isArray(owners) || !owners.length) return false;
    const digits = (jid) => String(jid ?? "").split("@")[0].replace(/\D/g, "");
    return [pn, lid].map(digits).filter(Boolean).some((d) => owners.includes(d));
  }

  user(jid, name) {
    const record = (this.users[jid] ??= {});
    let changed = fill(record, userDefaults());
    if (name && record.name !== name) {
      record.name = name;
      changed = true;
    }
    if (changed) this.save("users");
    return record;
  }

  group(id) {
    const record = (this.groups[id] ??= {});
    // Migrasi: dulu "welcome" juga mengatur pesan keluar & promote/demote.
    if (record.welcome && record.goodbye === undefined) {
      record.goodbye = true;
      record.adminNotif = true;
    }
    if (fill(record, groupDefaults(id))) this.save("groups");
    return record;
  }
}

export const db = new Database();
