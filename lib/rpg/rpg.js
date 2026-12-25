import { lelah, PINTAR_AWAL } from "./kondisi.js";
import { masukPenjara, sisaPenjara, teksPenjara } from "./penjara.js";
import { lex, localeOf, t } from "../i18n/i18n.js";
import crypto from "node:crypto";
import { db } from "../core/database.js";
import { config } from "../core/config.js";
import { clansTable } from "./clantable.js";
import { prize } from "./prize.js";
import { BANKS, attachBank, mutasi, rekeningList, totalBank } from "./bank.js";
import { BATAS_BUNGA, PAJAK_BUNGA, catat, potongPPh } from "./pajak.js";
import { pick, randomInt, slugify } from "../core/utils.js";
import { t as tl } from "../i18n/i18n.js";

const dayOf = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

/*
 * RPG Rikka-MD — data & aturan permainan (tanpa I/O). Tampilan kartu: lib/rpgui.js, perintah: plugins/rpg/*.
 * Data pemain: db.users[jid].rpg. Semua nilai di sini bisa diubah bebas (item, monster, harga, hadiah).
 */

export const RARITY = {
  1: { name: "Biasa", color: "0x9aa7b5" },
  2: { name: "Bagus", color: "0x6fdc8c" },
  3: { name: "Langka", color: "0x5aa9ff" },
  4: { name: "Epik", color: "0xb57bff" },
  5: { name: "Legendaris", color: "0xffc857" },
};

// id → { name, type: weapon|armor|potion|material|fish|crate, rar, sell, buy?, atk?, def?, heal?, stamina?, icon }
export const ITEMS = {
  atm: { name: "Kartu ATM", type: "tool", rar: 3, sell: 0, unique: true, icon: "coin" },
  pedangkayu: { name: "Pedang Kayu", type: "weapon", rar: 1, atk: 3, sell: 40_000, buy: 1_500_000, icon: "sword" },
  pedangbesi: { name: "Pedang Besi", type: "weapon", rar: 2, atk: 8, sell: 250_000, buy: 8_000_000, icon: "sword" },
  pedangbaja: { name: "Pedang Baja", type: "weapon", rar: 3, atk: 15, sell: 900_000, buy: 28_000_000, icon: "sword" },
  pedangmithril: { name: "Pedang Mithril", type: "weapon", rar: 4, atk: 28, sell: 3_000_000, icon: "sword" },
  pedangnaga: { name: "Pedang Sisik Naga", type: "weapon", rar: 5, atk: 45, sell: 9_000_000, icon: "sword" },
  bajukain: { name: "Baju Kain", type: "armor", rar: 1, def: 2, sell: 30_000, buy: 1_200_000, icon: "shield" },
  bajukulit: { name: "Baju Kulit", type: "armor", rar: 2, def: 5, sell: 200_000, buy: 6_000_000, icon: "shield" },
  zirahbesi: { name: "Zirah Besi", type: "armor", rar: 3, def: 10, sell: 600_000, buy: 18_000_000, icon: "shield" },
  zirahbaja: { name: "Zirah Baja", type: "armor", rar: 4, def: 18, sell: 1_800_000, buy: 50_000_000, icon: "shield" },
  zirahnaga: { name: "Zirah Sisik Naga", type: "armor", rar: 5, def: 32, sell: 8_000_000, icon: "shield" },
  potionhp: { name: "Potion HP", type: "potion", rar: 1, heal: 60, sell: 40_000, buy: 1_000_000, icon: "potion" },
  potionbesar: { name: "Potion Besar", type: "potion", rar: 2, heal: 180, sell: 110_000, buy: 2_800_000, icon: "potion" },
  elixir: { name: "Elixir", type: "potion", rar: 3, heal: 99999, sell: 350_000, buy: 9_000_000, icon: "potion" },
  energi: { name: "Minuman Energi", type: "potion", rar: 2, stamina: 50, sell: 100_000, buy: 2_500_000, icon: "heart" },
  kayu: { name: "Kayu", type: "material", rar: 1, sell: 6_000, icon: "leaf" },
  batu: { name: "Batu", type: "material", rar: 1, sell: 5_000, icon: "ore" },
  herbal: { name: "Herbal", type: "material", rar: 1, sell: 10_000, icon: "leaf" },
  kulit: { name: "Kulit Hewan", type: "material", rar: 1, sell: 15_000, icon: "bag" },
  taring: { name: "Taring", type: "material", rar: 2, sell: 25_000, icon: "fang" },
  besi: { name: "Bijih Besi", type: "material", rar: 2, sell: 20_000, icon: "ore" },
  emas: { name: "Bijih Emas", type: "material", rar: 3, sell: 60_000, icon: "ore" },
  kristal: { name: "Kristal", type: "material", rar: 3, sell: 150_000, icon: "gem" },
  mithril: { name: "Bijih Mithril", type: "material", rar: 4, sell: 400_000, icon: "gem" },
  sisiknaga: { name: "Sisik Naga", type: "material", rar: 5, sell: 600_000, icon: "star" },
  ikankecil: { name: "Ikan Kecil", type: "fish", rar: 1, sell: 15_000, icon: "fish" },
  ikanmas: { name: "Ikan Mas", type: "fish", rar: 2, sell: 40_000, icon: "fish" },
  tuna: { name: "Tuna", type: "fish", rar: 3, sell: 90_000, icon: "fish" },
  ikanlangka: { name: "Ikan Emas Langka", type: "fish", rar: 4, sell: 300_000, icon: "fish" },
  petikayu: { name: "Peti Kayu", type: "crate", rar: 1, sell: 80_000, buy: 4_000_000, icon: "crate" },
  petiemas: { name: "Peti Emas", type: "crate", rar: 3, sell: 400_000, icon: "crate" },
  petidiamond: { name: "Peti Berlian", type: "crate", rar: 4, sell: 1_200_000, icon: "crate" },
};

export const TYPE_LABEL = { get weapon() { return lex("Senjata"); }, get armor() { return lex("Zirah"); }, get potion() { return lex("Ramuan"); }, get material() { return lex("Bahan"); }, get fish() { return lex("Ikan"); }, get crate() { return lex("Peti"); }, get tool() { return lex("Kartu"); } };

// Resep tempa: id → { bahan: jumlah, rp }
export const RECIPES = {
  pedangbesi: { besi: 6, kayu: 3, rp: 2_000_000 },
  bajukulit: { kulit: 6, herbal: 2, rp: 1_000_000 },
  zirahbesi: { besi: 10, kulit: 4, rp: 4_000_000 },
  pedangbaja: { besi: 12, kristal: 3, rp: 8_000_000 },
  zirahbaja: { besi: 14, kristal: 4, rp: 12_000_000 },
  pedangmithril: { mithril: 8, kristal: 5, besi: 10, rp: 25_000_000 },
  pedangnaga: { sisiknaga: 10, mithril: 6, kristal: 6, rp: 80_000_000 },
  zirahnaga: { sisiknaga: 12, mithril: 6, kristal: 6, rp: 80_000_000 },
};

// Peti: rp [min,max], diamond [peluang, min, max], items [id, peluang, min, max]
const CRATES = {
  petikayu: { rp: [1_000_000, 3_000_000], diamond: [0, 0, 0], items: [["potionhp", 0.6, 1, 2], ["kayu", 1, 2, 5], ["besi", 0.3, 1, 3]] },
  petiemas: { rp: [5_000_000, 12_000_000], diamond: [0.35, 1, 2], items: [["potionbesar", 0.7, 1, 2], ["kristal", 0.4, 1, 2], ["emas", 0.6, 1, 3], ["energi", 0.3, 1, 1]] },
  petidiamond: { rp: [15_000_000, 35_000_000], diamond: [0.9, 3, 6], items: [["mithril", 0.6, 1, 3], ["elixir", 0.5, 1, 2], ["petiemas", 0.3, 1, 1], ["kristal", 0.7, 2, 4]] },
};

// Monster: [nama, minLevel, hp, atk, def, xp, [rpMin, rpMax], drops [[id, peluang, min, max]]]
const M = (name, minLv, hp, atk, def, xp, rp, drops) => ({ name, minLv, hp, atk, def, xp, rp, drops });
export const MONSTERS = [
  M("Slime", 1, 30, 6, 1, 12, [8_000, 18_000], [["herbal", 0.5, 1, 2], ["kulit", 0.2, 1, 1]]),
  M("Serigala", 1, 50, 9, 2, 20, [12_000, 25_000], [["kulit", 0.6, 1, 2], ["taring", 0.4, 1, 1]]),
  M("Goblin", 3, 60, 11, 3, 26, [15_000, 30_000], [["kayu", 0.7, 1, 3], ["kulit", 0.4, 1, 1], ["petikayu", 0.05, 1, 1]]),
  M("Kelelawar Raksasa", 6, 90, 16, 4, 45, [25_000, 50_000], [["taring", 0.6, 1, 2], ["herbal", 0.3, 1, 2]]),
  M("Troll Batu", 6, 160, 22, 9, 80, [40_000, 80_000], [["batu", 0.8, 2, 4], ["besi", 0.5, 1, 2], ["petikayu", 0.08, 1, 1]]),
  M("Laba-laba Kristal", 9, 130, 26, 6, 90, [50_000, 90_000], [["kristal", 0.25, 1, 1], ["taring", 0.5, 1, 2]]),
  M("Golem Besi", 12, 300, 34, 18, 150, [80_000, 140_000], [["besi", 0.8, 2, 4], ["mithril", 0.15, 1, 1], ["petiemas", 0.06, 1, 1]]),
  M("Griffin", 12, 260, 42, 12, 170, [90_000, 150_000], [["taring", 0.6, 1, 3], ["kulit", 0.6, 2, 4]]),
  M("Ogre", 15, 380, 46, 16, 200, [110_000, 180_000], [["kulit", 0.7, 2, 4], ["emas", 0.4, 1, 2]]),
  M("Ksatria Kegelapan", 20, 600, 65, 30, 420, [200_000, 360_000], [["kristal", 0.4, 1, 2], ["emas", 0.5, 1, 3], ["mithril", 0.25, 1, 2], ["petiemas", 0.1, 1, 1]]),
  M("Penyihir Lich", 20, 520, 85, 20, 500, [240_000, 420_000], [["kristal", 0.5, 1, 3], ["mithril", 0.3, 1, 2], ["petiemas", 0.12, 1, 1]]),
];
export const BOSSES = [
  M("Raja Slime", 5, 250, 20, 8, 150, [100_000, 200_000], [["petikayu", 1, 1, 1], ["herbal", 1, 2, 4]]),
  M("Raja Troll", 12, 700, 40, 20, 450, [300_000, 600_000], [["petiemas", 1, 1, 1], ["besi", 1, 3, 6], ["mithril", 0.3, 1, 2]]),
  M("Naga Api", 20, 1500, 110, 45, 2000, [800_000, 1_500_000], [["sisiknaga", 1, 3, 6], ["petidiamond", 0.3, 1, 1], ["mithril", 0.8, 2, 4]]),
];

export const xpNeed = (lvl) => Math.round(40 * lvl + 15 * lvl * lvl);
export const titleOf = (lvl) => lex(lvl < 5 ? "Petualang Pemula" : lvl < 10 ? "Petualang" : lvl < 20 ? "Ksatria" : lvl < 30 ? "Pahlawan" : "Legenda");

// Nama item / rarity / monster / boss / misi diterjemahkan saat dipakai (lex) — Indonesia = teks asli.
const lexName = (obj) => {
  const original = obj.name;
  Object.defineProperty(obj, "name", { get: () => lex(original), enumerable: true, configurable: true });
};
[...Object.values(ITEMS), ...Object.values(RARITY), ...MONSTERS, ...BOSSES].forEach(lexName);
export const STAMINA_MAX = 100;

/* ── data pemain ─────────────────────────────────────────────────────────── */
export const getRpg = (user) => {
  if (!user.rpg) {
    user.rpg = {
      lvl: 1, xp: 0, hp: 100, stamina: STAMINA_MAX, rp: 0, diamond: 0,
      inv: { pedangkayu: 1, bajukain: 1 }, equip: { weapon: "pedangkayu", armor: "bajukain" },
      t: Date.now(), daily: { last: "", streak: 0 }, weekly: 0, kills: 0, dungeons: 0, gift: false,
    };
  }
  const r = user.rpg;
  attachBank(r); r.cd ??= {}; r.pintar ??= PINTAR_AWAL; r.valas ??= {}; r.q ??= { day: "", kill: 0, mine: 0, fish: 0, claimed: false };
  r.drv ??= { ojol: 0, gocar: 0, gofood: 0, total: 0, star5: 0 };
  r.pvp ??= { duelWin: 0, duelLose: 0, suitWin: 0, suitLose: 0, suitDraw: 0, raceWin: 0, raceLose: 0 };
  refresh(r);
  return r;
};

/* ── kelas karakter (.class) — pengali stat + peluang crit/dodge ── */
export const CLASSES = {
  warrior: { icon: "🛡️", name: "Warrior", hp: 1.2, atk: 1.0, def: 1.15, crit: 0.1, dodge: 0, id: "Tahan banting: HP & DEF tinggi", en: "Tanky: high HP & DEF" },
  mage: { icon: "🔮", name: "Mage", hp: 0.9, atk: 1.3, def: 0.9, crit: 0.12, dodge: 0, id: "Serangan sihir besar, tubuh rapuh", en: "Big spell damage, fragile body" },
  archer: { icon: "🏹", name: "Archer", hp: 1.0, atk: 1.1, def: 1.0, crit: 0.25, dodge: 0, id: "Peluang critical tinggi (25%)", en: "High critical chance (25%)" },
  rogue: { icon: "🗡️", name: "Rogue", hp: 0.95, atk: 1.15, def: 0.95, crit: 0.15, dodge: 0.15, id: "Lincah: 15% menghindar serangan", en: "Agile: 15% to dodge attacks" },
  cleric: { icon: "✨", name: "Cleric", hp: 1.3, atk: 0.95, def: 1.1, crit: 0.08, dodge: 0, id: "HP paling besar, bertahan lama", en: "Biggest HP, outlasts everyone" },
};
export const CLAN_PERK = 0.02; // +2% HP/ATK/DEF per level klan (maks Lv 10 = +20%)
const clanMult = (r) => {
  const c = r.clan ? clansTable()[r.clan] : null;
  return c ? 1 + CLAN_PERK * (c.lvl ?? 1) : 1;
};

export const statsOf = (r) => {
  const w = ITEMS[r.equip.weapon], a = ITEMS[r.equip.armor], k = CLASSES[r.cls], m = clanMult(r);
  return {
    maxHp: Math.round((100 + (r.lvl - 1) * 25) * (k?.hp ?? 1) * m),
    atk: Math.round((5 + (r.lvl - 1) * 2 + (w?.atk ?? 0)) * (k?.atk ?? 1) * m),
    def: Math.round((2 + (r.lvl - 1) + (a?.def ?? 0)) * (k?.def ?? 1) * m),
    crit: k?.crit ?? 0.1, dodge: k?.dodge ?? 0,
  };
};

// HP pulih 1 per 20 dtk, stamina 1 per 45 dtk (dihitung saat dibutuhkan).
export const refresh = (r) => {
  const now = Date.now(), dt = Math.max(0, now - (r.t ?? now)), { maxHp } = statsOf(r);
  r.stamina = Math.min(STAMINA_MAX, r.stamina + Math.floor(dt / 45_000));
  r.hp = Math.min(maxHp, r.hp + Math.floor(dt / 20_000));
  r.t = r.stamina >= STAMINA_MAX && r.hp >= maxHp ? now : r.t + Math.floor(dt / 45_000) * 45_000;
  if (r.hp > maxHp) r.hp = maxHp;
  return r;
};

export const count = (r, id) => r.inv[id] ?? 0;
export const addItem = (r, id, n = 1) => { r.inv[id] = (r.inv[id] ?? 0) + n; };
export const takeItem = (r, id, n = 1) => {
  if (count(r, id) < n) return false;
  r.inv[id] -= n;
  if (r.inv[id] <= 0) { delete r.inv[id]; for (const slot of ["weapon", "armor"]) if (r.equip[slot] === id) r.equip[slot] = null; }
  return true;
};

// Cari item dari id / nama (tanpa spasi, tanpa huruf besar): "pedang kayu" → pedangkayu
export const findItem = (query) => {
  const q = slugify(query);
  if (!q) return null;
  if (ITEMS[q]) return q;
  return Object.keys(ITEMS).find((id) => slugify(ITEMS[id].name) === q) ?? Object.keys(ITEMS).find((id) => id.startsWith(q) || slugify(ITEMS[id].name).includes(q)) ?? null;
};

/* ── XP & level ──────────────────────────────────────────────────────────── */
export const addXp = (r, amount) => {
  r.xp += amount;
  const ups = [];
  while (r.xp >= xpNeed(r.lvl)) {
    r.xp -= xpNeed(r.lvl); r.lvl++;
    const bonus = 100_000 * r.lvl; r.rp += bonus; ups.push({ lvl: r.lvl, bonus });
    r.hp = statsOf(r).maxHp;
  }
  return ups;
};

/* ── hadiah ──────────────────────────────────────────────────────────────── */
const rarOf = (id) => RARITY[ITEMS[id]?.rar ?? 1];
export const itemRow = (id, n) => ({ icon: ITEMS[id].icon, text: `${ITEMS[id].name} x${n}`, sub: `${RARITY[ITEMS[id].rar].name} · ${TYPE_LABEL[ITEMS[id].type]}` });

// Terapkan tabel drop → baris hasil.
export const rollDrops = (r, drops) => {
  const rows = [];
  for (const [id, chance, lo, hi] of drops) if (Math.random() < chance) { const n = randomInt(lo, hi); addItem(r, id, n); rows.push(itemRow(id, n)); }
  return rows;
};
export const rpRow = (n) => ({ icon: "coin", text: `+Rp${n.toLocaleString("id-ID")}`, sub: t("row.money") });
export const diamondRow = (n) => ({ icon: "gem", text: `+${t("row.diamond", { n })}`, sub: t("row.premium") });
export const xpRows = (r, xp) => {
  const rows = [{ icon: "star", text: `+${xp} XP`, sub: t("row.exp") }];
  for (const up of addXp(r, xp)) rows.push({ icon: "star", text: t("row.levelUp", { lvl: up.lvl }), sub: t("row.levelUpSub", { bonus: up.bonus }) });
  return rows;
};

// Buka 1 peti → { rp, diamond, items: { id: n } } (jumlah digabung oleh crateRows).
export const openCrate = (r, id) => {
  const c = CRATES[id], out = { rp: randomInt(...c.rp), diamond: 0, items: {} };
  r.rp += out.rp;
  if (Math.random() < c.diamond[0]) { out.diamond = randomInt(c.diamond[1], c.diamond[2]); r.diamond += out.diamond; }
  for (const [item, chance, lo, hi] of c.items) if (Math.random() < chance) { const n = randomInt(lo, hi); addItem(r, item, n); out.items[item] = (out.items[item] ?? 0) + n; }
  return out;
};
export const crateRows = (outs) => {
  const rp = outs.reduce((a, o) => a + o.rp, 0), diamond = outs.reduce((a, o) => a + o.diamond, 0), items = {};
  for (const o of outs) for (const [k, v] of Object.entries(o.items)) items[k] = (items[k] ?? 0) + v;
  return [rpRow(rp), ...(diamond ? [diamondRow(diamond)] : []), ...Object.entries(items).map(([k, v]) => itemRow(k, v))];
};
export const isCrate = (id) => Boolean(CRATES[id]);

/* ── pertarungan ─────────────────────────────────────────────────────────── */
export const fight = (stats, mon, hp) => {
  let mhp = mon.hp, rounds = 0;
  while (hp > 0 && mhp > 0 && rounds < 60) {
    rounds++;
    let dmg = Math.max(1, Math.round(stats.atk * (0.85 + Math.random() * 0.3) - mon.def * 0.5));
    if (Math.random() < (stats.crit ?? 0.1)) dmg = Math.round(dmg * 1.8);
    mhp -= dmg;
    if (mhp <= 0) break;
    if (Math.random() < (stats.dodge ?? 0)) continue;
    hp -= Math.max(1, Math.round(mon.atk * (0.85 + Math.random() * 0.3) - stats.def * 0.6));
  }
  return { win: mhp <= 0, hp: Math.max(0, hp), rounds };
};

const eligible = (lvl) => MONSTERS.filter((m) => m.minLv <= lvl).slice(-4);

// Hasil aksi = { title, subtitle, badge, accent, rows, ok }  (ditampilkan sebagai kartu "result")
const need = (r, cost) => (r.stamina < cost ? tl("rpgl.1", { stamina: r.stamina, cost }) : null);
const lowHp = (r) => (r.hp < statsOf(r).maxHp * 0.15 ? tl("rpgl.2") : null);
export const preflight = (r, cost, needsHp = true) => (sisaPenjara(r) ? teksPenjara(r) : need(r, cost) ?? (needsHp ? lowHp(r) : null));

export const hunt = (r) => {
  r.stamina -= 10; lelah(r, "hunt");
  const mon = pick(eligible(r.lvl)), st = statsOf(r), res = fight(st, mon, r.hp);
  r.hp = Math.max(1, res.hp);
  if (!res.win) {
    const lost = Math.min(r.rp, Math.round(r.rp * 0.05));
    r.rp -= lost; r.hp = Math.max(1, Math.round(st.maxHp * 0.1));
    return { title: tl("rpgl.3"), subtitle: tl("rpgl.4", { name: mon.name }), badge: tl("rpgl.5"), accent: "0xff8a9a", rows: [{ icon: "heart", text: tl("rpgl.6"), sub: tl("rpgl.7", { rounds: res.rounds }) }, ...(lost ? [{ icon: "coin", text: tl("rpgl.8", { lost }), sub: tl("rpgl.9") }] : [])], ok: false };
  }
  r.kills++; track(r, "kill");
  const rp = randomInt(...mon.rp); r.rp += rp;
  const rows = [rpRow(rp), ...rollDrops(r, mon.drops), ...xpRows(r, mon.xp)];
  return { title: tl("rpgl.10"), subtitle: tl("rpgl.11", { name: mon.name, rounds: res.rounds }), badge: tl("rpgl.12"), accent: "0x6fdc8c", rows, ok: true };
};

export const dungeon = (r) => {
  r.stamina -= 30; lelah(r, "dungeon");
  const st = statsOf(r), boss = [...BOSSES].reverse().find((b) => b.minLv <= r.lvl) ?? BOSSES[0];
  const foes = [...Array(3)].map(() => pick(eligible(r.lvl)));
  let hp = r.hp, xp = 0, rp = 0; const loot = [], beaten = [];
  for (const foe of [...foes, boss]) {
    const res = fight(st, foe, hp); hp = res.hp;
    if (!res.win) {
      r.hp = Math.max(1, Math.round(st.maxHp * 0.1)); const lost = Math.min(r.rp, Math.round(r.rp * 0.1)); r.rp -= lost;
      return { title: tl("rpgl.13"), subtitle: tl("rpgl.14", { name: foe.name, length: beaten.length }), badge: tl("rpgl.15"), accent: "0xff8a9a", rows: [{ icon: "heart", text: tl("rpgl.16"), sub: beaten.length ? tl("rpgl.17", { v: beaten.join(", ") }) : tl("rpgl.18") }, ...(lost ? [{ icon: "coin", text: tl("rpgl.19", { lost }), sub: tl("rpgl.20") }] : [])], ok: false };
    }
    beaten.push(foe.name); xp += foe.xp; const g = randomInt(...foe.rp); rp += g; r.kills++; track(r, "kill");
    loot.push(...foe.drops);
  }
  r.hp = Math.max(1, hp); r.rp += rp; r.dungeons++;
  const rows = [rpRow(rp), ...rollDrops(r, loot), ...xpRows(r, xp)];
  return { title: tl("rpgl.21"), subtitle: tl("rpgl.22", { name: boss.name }), badge: tl("rpgl.23"), accent: "0xffd566", rows, ok: true };
};

export const mine = (r) => {
  r.stamina -= 8; lelah(r, "mine"); track(r, "mine");
  const table = [["batu", 1, 1, 3, 1], ["besi", 0.45, 1, 2, 1], ["emas", 0.2, 1, 2, 5], ["kristal", 0.12, 1, 1, 10], ["mithril", 0.06, 1, 1, 18]];
  const rows = [];
  for (const [id, ch, lo, hi, minLv] of table) if (r.lvl >= minLv && Math.random() < ch) { const n = randomInt(lo, hi); addItem(r, id, n); rows.push(itemRow(id, n)); }
  if (Math.random() < 0.15) { const dmg = randomInt(5, 15); r.hp = Math.max(1, r.hp - dmg); rows.push({ icon: "heart", text: tl("rpgl.24", { dmg }), sub: tl("rpgl.25") }); }
  rows.push(...xpRows(r, randomInt(8, 20)));
  return { title: tl("rpgl.26"), subtitle: tl("rpgl.27"), badge: tl("rpgl.28"), accent: "0x6fd7ff", rows, ok: true };
};

export const fish = (r) => {
  r.stamina -= 6; lelah(r, "fish"); track(r, "fish");
  const roll = Math.random(), rows = [];
  const id = roll < 0.05 && r.lvl >= 8 ? "ikanlangka" : roll < 0.2 && r.lvl >= 3 ? "tuna" : roll < 0.5 ? "ikanmas" : "ikankecil";
  const n = randomInt(1, 2); addItem(r, id, n); rows.push(itemRow(id, n));
  if (Math.random() < 0.03) { addItem(r, "petikayu", 1); rows.push(itemRow("petikayu", 1)); }
  rows.push(...xpRows(r, randomInt(5, 12)));
  return { title: tl("rpgl.29"), subtitle: tl("rpgl.30"), badge: tl("rpgl.31"), accent: "0x6fd7ff", rows, ok: true };
};

/* ── hadiah harian / mingguan / pendaftaran ──────────────────────────────── */
export const claimDaily = (r) => {
  const today = dayOf(Date.now());
  if (r.daily.last === today) return null;
  const yesterday = dayOf(Date.now() - 86_400_000);
  r.daily.streak = r.daily.last === yesterday ? r.daily.streak + 1 : 1; r.daily.last = today;
  const rp = 1_100_000 + Math.min(r.daily.streak, 14) * 100_000; r.rp += rp; addItem(r, "potionhp", 2);
  const rows = [rpRow(rp), itemRow("potionhp", 2)];
  if (r.daily.streak % 7 === 0) { addItem(r, "petiemas", 1); rows.push(itemRow("petiemas", 1)); }
  return { title: tl("rpgl.32"), subtitle: tl("rpgl.35", { streak: r.daily.streak, v: r.daily.streak % 7 ? tl("rpgl.33", { v: Math.ceil(r.daily.streak / 7) * 7 }) : tl("rpgl.34") }), badge: tl("rpgl.36", { streak: r.daily.streak }), accent: "0xffd566", rows, ok: true };
};
export const WEEK = 7 * 86_400_000;
export const claimWeekly = (r) => {
  if (Date.now() - (r.weekly ?? 0) < WEEK) return null;
  r.weekly = Date.now(); r.rp += 7_500_000; r.diamond += 5; addItem(r, "petiemas", 1); addItem(r, "potionbesar", 3);
  return { title: tl("rpgl.37"), subtitle: tl("rpgl.38"), badge: tl("rpgl.39"), accent: "0xffd566", rows: [rpRow(7_500_000), diamondRow(5), itemRow("petiemas", 1), itemRow("potionbesar", 3)], ok: true };
};
export const registerGift = (r) => {
  if (r.gift) return [];
  r.gift = true; r.rp += 500_000; addItem(r, "potionhp", 3); addItem(r, "petikayu", 1);
  return [rpRow(500), itemRow("potionhp", 3), itemRow("petikayu", 1)];
};

export const topPlayers = (n = 10) =>
  Object.entries(db.users).filter(([, u]) => u.rpg && u.reg?.on).map(([jid, u]) => ({ jid, name: u.reg.name, lvl: u.rpg.lvl, xp: u.rpg.xp, rp: u.rpg.rp }))
    .sort((a, b) => b.lvl - a.lvl || b.xp - a.xp).slice(0, n);

/* ── misi harian ─────────────────────────────────────────────────────────── */
export const QUESTS = [
  { key: "kill", goal: 5, name: "Kalahkan 5 monster", icon: "sword" },
  { key: "mine", goal: 3, name: "Menambang 3 kali", icon: "ore" },
  { key: "fish", goal: 3, name: "Memancing 3 kali", icon: "fish" },
];
QUESTS.forEach(lexName);
export const questState = (r) => {
  const today = dayOf(Date.now());
  if (r.q.day !== today) r.q = { day: today, kill: 0, mine: 0, fish: 0, claimed: false };
  return r.q;
};
export function track(r, key, n = 1) { r.q ??= { day: "", kill: 0, mine: 0, fish: 0, claimed: false }; questState(r)[key] += n; }
export const questDone = (r) => QUESTS.every((q) => questState(r)[q.key] >= q.goal);
export const questRows = (r) => QUESTS.map((q) => { const v = Math.min(questState(r)[q.key], q.goal); return { icon: q.icon, text: `${q.name}${v >= q.goal ? tl("rpgl.40") : ""}`, sub: tl("rpgl.41", { v, goal: q.goal }) }; });
export const claimQuests = (r) => {
  const q = questState(r);
  if (q.claimed || !questDone(r)) return null;
  q.claimed = true; r.rp += 1_500_000; r.diamond += 1; addItem(r, "petikayu", 1);
  return [rpRow(1_500_000), diamondRow(1), itemRow("petikayu", 1)];
};

/* ── kerja, duel, rampok (cooldown) ──────────────────────────────────────── */
export const cooldownLeft = (r, key, ms) => Math.max(0, (r.cd[key] ?? 0) + ms - Date.now());
export const startCooldown = (r, key) => { r.cd[key] = Date.now(); lelah(r, key); };
export const CD = { kerja: 20 * 60_000, duel: 5 * 60_000, rampok: 60 * 60_000, balap: 5 * 60_000, ojol: 2 * 60_000, gocar: 4 * 60_000, gofood: 3 * 60_000 };

const taxRows = (tax) => (tax ? [{ icon: "bag", text: `-Rp${tax.toLocaleString("id-ID")}`, sub: "Pajak PPh 21" }] : []);
const JOBS = ["Kurir Guild", "Penjaga Toko", "Koki Kedai", "Pemburu Upahan", "Penjaga Gerbang", "Penyihir Magang", "Nelayan Pelabuhan"];
export const work = (r) => {
  startCooldown(r, "kerja");
  const job = lex(pick(JOBS)), rp = 150_000 + r.lvl * 20_000 + randomInt(0, 200_000);
  r.rp += rp;
  const tax = potongPPh(r, rp);
  return { title: tl("rpgl.42"), subtitle: tl("rpgl.43", { job }), badge: tl("rpgl.44"), accent: "0xffd566", rows: [rpRow(rp), ...taxRows(tax), ...xpRows(r, randomInt(10, 25))], ok: true };
};

const duelSim = (a, b) => {
  const sa = statsOf(a), sb = statsOf(b);
  let ha = sa.maxHp, hb = sb.maxHp, turn = Math.random() < 0.5 ? 0 : 1, rounds = 0;
  while (ha > 0 && hb > 0 && rounds < 120) {
    rounds++;
    const [at, df] = turn ? [sb, sa] : [sa, sb];
    let dmg = Math.max(1, Math.round(at.atk * (0.85 + Math.random() * 0.3) - df.def * 0.5));
    if (Math.random() < (at.crit ?? 0.1)) dmg = Math.round(dmg * 1.8);
    if (Math.random() < (df.dodge ?? 0)) dmg = 0;
    if (turn) ha -= dmg; else hb -= dmg;
    turn ^= 1;
  }
  return { aWins: hb <= 0, rounds };
};
// Duel PvP: a menantang b. Taruhan diambil dari dompet yang kalah.
export const duel = (a, b, bet, nameB) => {
  startCooldown(a, "duel");
  const res = duelSim(a, b), stake = Math.min(bet, a.rp, b.rp);
  const [win, lose] = res.aWins ? [a, b] : [b, a];
  lose.rp -= stake; win.rp += stake;
  win.pvp.duelWin++; lose.pvp.duelLose++;
  const rows = [{ icon: "sword", text: res.aWins ? tl("rpgl.45", { nameB }) : tl("rpgl.46", { nameB }), sub: tl("rpgl.47", { rounds: res.rounds }) }];
  if (stake) rows.push(res.aWins ? rpRow(stake) : { icon: "coin", text: tl("rpgl.48", { stake }), sub: tl("rpgl.49") });
  if (res.aWins) rows.push(...xpRows(a, 30 + b.lvl * 5));
  return { title: tl("rpgl.50"), subtitle: tl("rpgl.51", { nameB }), badge: res.aWins ? tl("rpgl.52") : tl("rpgl.53"), accent: res.aWins ? "0x6fdc8c" : "0xff8a9a", rows, ok: res.aWins };
};

// Rampok dompet (uang di BANK aman).
export const rob = (a, b, nameB) => {
  if (sisaPenjara(a)) return { title: "PENJARA", subtitle: "Tidak bisa merampok dari dalam sel", badge: "DITAHAN", accent: "0xff8a9a", rows: [{ icon: "shield", text: `Sisa ${sisaPenjara(a)} menit` }], ok: false };
  startCooldown(a, "rampok");
  const chance = Math.min(0.7, Math.max(0.2, 0.45 + (a.lvl - b.lvl) * 0.02));
  if (Math.random() < chance) {
    const take = Math.max(1, Math.min(Math.round(b.rp * (0.1 + Math.random() * 0.1)), 5_000_000));
    b.rp -= take; a.rp += take;
    return { title: tl("rpgl.54"), subtitle: tl("rpgl.55", { nameB }), badge: tl("rpgl.56"), accent: "0x6fdc8c", rows: [rpRow(take), { icon: "bag", text: tl("rpgl.57"), sub: tl("rpgl.58") }], ok: true };
  }
  const fine = Math.min(a.rp, Math.min(500_000, Math.round(a.rp * 0.1))); a.rp -= fine; b.rp += fine;
  const ditangkap = Math.random() < 0.5;
  if (ditangkap) masukPenjara(a, 5, "percobaan perampokan");
  return { title: tl("rpgl.59"), subtitle: tl("rpgl.60", { nameB }), badge: tl("rpgl.61"), accent: "0xff8a9a", rows: [{ icon: "coin", text: tl("rpgl.62", { fine }), sub: tl("rpgl.63", { nameB }) }, ...(ditangkap ? [{ icon: "shield", text: "Ditangkap polisi: penjara 5 menit" }] : [])], ok: false };
};

/* ── ojol / gocar / gofood ───────────────────────────────────────────────── */
// Tiap pesanan: rating acak 1–5 menentukan bayaran; ada tip, bonus streak bintang 5, dan hadiah kelipatan pesanan.
// routes = jumlah rute (teksnya di config/lang: route.<jenis>.<n>).
export const TRIPS = {
  ojol: { title: "OJOL", name: "Ojol", cost: 8, minLv: 1, base: [60_000, 140_000], per: 6_000, xp: [10, 22], accent: "0x6fdc8c", routes: 6, drop: ["energi", 0.06, 1, 1] },
  gocar: { title: "GOCAR", name: "GoCar", cost: 14, minLv: 3, base: [150_000, 320_000], per: 10_000, xp: [18, 36], accent: "0x5aa9ff", routes: 5, drop: ["petikayu", 0.05, 1, 1] },
  gofood: { title: "GOFOOD", name: "GoFood", cost: 10, minLv: 2, base: [100_000, 220_000], per: 8_000, xp: [14, 30], accent: "0xffd566", routes: 7, drop: ["potionhp", 0.18, 1, 2] },
};
const STAR_MULT = { 1: 0.5, 2: 0.7, 3: 0.9, 4: 1.1, 5: 1.3 };
const rollStar = () => { const x = Math.random(); return x < 0.03 ? 1 : x < 0.1 ? 2 : x < 0.25 ? 3 : x < 0.55 ? 4 : 5; };

export const trip = (r, kind) => {
  const before = r.rp;
  const res = runTrip(r, kind);
  const tax = potongPPh(r, r.rp - before);
  res.rows.splice(1, 0, ...taxRows(tax));
  return res;
};
const runTrip = (r, kind) => {
  const spec = TRIPS[kind];
  r.stamina -= spec.cost; startCooldown(r, kind);
  const route = t(`route.${kind}.${randomInt(0, spec.routes - 1)}`);
  const event = Math.random();
  const rows = [];

  if (event < 0.06) {
    const comp = randomInt(15_000, 40_000); r.rp += comp; r.drv.star5 = 0;
    rows.push(rpRow(comp), { icon: "bag", text: t("trip.cancelled"), sub: t("trip.cancelledSub") });
    rows.push(...xpRows(r, randomInt(2, 6)));
    return { title: spec.title, subtitle: t("trip.cancelSub", { route }), badge: t("trip.cancelBadge"), accent: "0xff8a9a", rows, ok: false, stars: 0 };
  }

  const stars = rollStar();
  let rp = Math.round((randomInt(...spec.base) + r.lvl * spec.per) * STAR_MULT[stars]);
  if (event < 0.16) { rp = Math.round(rp * 0.8); rows.push({ icon: "heart", text: t("trip.jam"), sub: t("trip.jamSub") }); }
  r.rp += rp; rows.unshift(rpRow(rp));
  r.drv[kind]++; r.drv.total++;

  if (stars >= 4 && Math.random() < 0.3) { const tip = randomInt(20_000, 120_000); r.rp += tip; rows.push({ icon: "coin", text: t("trip.tip", { n: tip }), sub: t("trip.tipSub") }); }
  if (Math.random() < 0.04) { r.diamond += 1; rows.push(diamondRow(1)); }
  const [dropId, chance, lo, hi] = spec.drop;
  if (Math.random() < chance) { const n = randomInt(lo, hi); addItem(r, dropId, n); rows.push(itemRow(dropId, n)); }

  r.drv.star5 = stars === 5 ? r.drv.star5 + 1 : 0;
  if (stars === 5 && r.drv.star5 % 5 === 0) { r.rp += 300_000; rows.push({ icon: "star", text: t("trip.streak"), sub: t("trip.streakSub", { n: r.drv.star5 }) }); }
  if (r.drv.total % 50 === 0) { addItem(r, "petiemas", 1); r.diamond += 3; rows.push(itemRow("petiemas", 1), diamondRow(3)); }
  else if (r.drv.total % 10 === 0) { addItem(r, "petikayu", 1); rows.push({ ...itemRow("petikayu", 1), sub: t("trip.milestone", { n: r.drv.total }) }); }

  rows.push(...xpRows(r, randomInt(...spec.xp)));
  return { title: spec.title, subtitle: t("trip.subtitle", { route, n: stars }), badge: `${stars}/5`, accent: stars >= 4 ? spec.accent : "0xffc857", rows, ok: true, stars };
};

/* ── balap & suit PvP (pakai tag) ────────────────────────────────────────── */
// Balap ojol: a menantang b. Kecepatan = level + keberuntungan. Taruhan diambil dari dompet yang kalah.
export const race = (a, b, bet, nameB) => {
  startCooldown(a, "balap");
  const sa = a.lvl * 2 + randomInt(1, 100), sb = b.lvl * 2 + randomInt(1, 100);
  const aWins = sa === sb ? Math.random() < 0.5 : sa > sb, stake = Math.min(bet, a.rp, b.rp);
  const [win, lose] = aWins ? [a, b] : [b, a];
  lose.rp -= stake; win.rp += stake; win.pvp.raceWin++; lose.pvp.raceLose++;
  const rows = [{ icon: "sword", text: aWins ? t("race.rowWin", { name: nameB }) : t("race.rowLose", { name: nameB }), sub: t("race.speed", { a: sa, b: sb }) }];
  if (stake) rows.push(aWins ? rpRow(stake) : { icon: "coin", text: t("race.lost", { n: stake }), sub: t("race.lostSub") });
  if (aWins) rows.push(...xpRows(a, 20 + b.lvl * 3));
  return { title: t("race.title"), subtitle: t("race.sub", { name: nameB }), badge: aWins ? t("res.win") : t("res.lose"), accent: aWins ? "0x6fdc8c" : "0xff8a9a", rows, ok: aWins };
};

// Hadiah catur: menang +Rp250 & 60 XP, remis +Rp50 & 20 XP (diberikan plugin catur bila permainan cukup panjang).
export const chessReward = (r, win) => {
  const rp = win ? prize() : prize(250_000, 1_000_000), xp = win ? 60 : 20; // menang 500–2000 · remis 250–1000
  r.rp += rp; xpRows(r, xp);
  const item = win && Math.random() < 0.4 ? "petikayu" : null; // bonus peti untuk pemenang
  if (item) addItem(r, item, 1);
  return { rp, xp, item };
};

// Hadiah UNO: pemenang dapat Rp ACAK 500–2000 + XP (+40% peluang peti kayu).
export const unoReward = (r) => {
  const rp = prize(), xp = 60;
  r.rp += rp; xpRows(r, xp);
  const item = Math.random() < 0.4 ? "petikayu" : null;
  if (item) addItem(r, item, 1);
  return { rp, xp, item };
};

export const SUIT = {
  batu: { icon: "✊", get name() { return t("suit.batu"); }, beats: "gunting" },
  gunting: { icon: "✌️", get name() { return t("suit.gunting"); }, beats: "kertas" },
  kertas: { icon: "✋", get name() { return t("suit.kertas"); }, beats: "batu" },
};
const SUIT_WORDS = { batu: "batu", rock: "batu", "✊": "batu", gunting: "gunting", scissors: "gunting", "✌️": "gunting", "✌": "gunting", kertas: "kertas", paper: "kertas", "✋": "kertas" };
export const parseSuit = (text) => SUIT_WORDS[String(text ?? "").trim().toLowerCase().replace(/[.!\s]+$/g, "")] ?? null;
// 0 = seri, 1 = x menang, 2 = y menang
export const suitWinner = (x, y) => (x === y ? 0 : SUIT[x].beats === y ? 1 : 2);

// Hadiah suit: pemenang dapat taruhan (dari dompet yang kalah) + bonus acak 500–Rp2000 + XP; yang kalah dapat sedikit XP hiburan.
export const suitSettle = (win, lose, bet) => {
  const stake = Math.min(bet, win.rp, lose.rp), bonus = prize();
  lose.rp -= stake; win.rp += stake + bonus;
  win.pvp.suitWin++; lose.pvp.suitLose++;
  return {
    stake, bonus,
    winRows: [...(stake ? [rpRow(stake)] : []), { icon: "coin", text: t("suit.bonus", { n: bonus }), sub: t("suit.bonusSub") }, ...xpRows(win, 25 + lose.lvl * 3)],
    loseRows: [...(stake ? [{ icon: "coin", text: t("suit.lost", { n: stake }), sub: t("suit.lostSub") }] : []), ...xpRows(lose, 10)],
  };
};

/* ── leaderboard (banyak kategori) ───────────────────────────────────────── */
const nf = (n) => Number(n ?? 0).toLocaleString("id-ID");
const rpgOf = (u) => u.rpg;
// Setiap papan: label & teks tampilan diambil dari config/lang (lb.<kunci>.label / .main / .sub).
const board = (key, icon, aliases, score, vars) => ({
  icon, aliases, score,
  get label() { return t(`lb.${key}.label`); },
  show: (u) => { const v = vars(u); return [t(`lb.${key}.main`, v), t(`lb.${key}.sub`, v)]; },
});
export const LEADERBOARDS = {
  petualang: board("petualang", "star", ["rpg", "hero", "petualangan", "adventurer"], (u) => (rpgOf(u) ? rpgOf(u).lvl * 1e9 + rpgOf(u).xp : null), (u) => ({ lvl: rpgOf(u).lvl, xp: nf(rpgOf(u).xp) })),
  uang: board("uang", "coin", ["money", "duit", "kaya", "harta", "wealth"], (u) => (rpgOf(u) ? rpgOf(u).rp + totalBank(rpgOf(u)) : null), (u) => ({ n: nf(rpgOf(u).rp + totalBank(rpgOf(u))) })),
  rp: board("rp", "coin", ["dompet", "koin", "wallet"], (u) => (rpgOf(u) ? rpgOf(u).rp : null), (u) => ({ n: nf(rpgOf(u).rp) })),
  bank: board("bank", "bag", ["tabungan", "atm", "savings"], (u) => (rpgOf(u) ? totalBank(rpgOf(u)) : null), (u) => ({ n: nf(totalBank(rpgOf(u))) })),
  berlian: board("berlian", "gem", ["diamond", "diamonds", "gem"], (u) => (rpgOf(u) ? rpgOf(u).diamond : null), (u) => ({ n: nf(rpgOf(u).diamond) })),
  limit: board("limit", "potion", ["limitku"], (u) => u.limit ?? 0, (u) => ({ n: nf(u.limit), l: u.level ?? 1 })),
  level: board("level", "star", ["lvl", "exp"], (u) => (u.level ?? 1) * 1e9 + (u.exp ?? 0), (u) => ({ l: u.level ?? 1, exp: nf(u.exp) })),
  kill: board("kill", "sword", ["monster", "bunuh", "kills"], (u) => (rpgOf(u) ? rpgOf(u).kills : null), (u) => ({ n: nf(rpgOf(u).kills) })),
  dungeon: board("dungeon", "shield", ["dg", "ekspedisi", "dungeons"], (u) => (rpgOf(u) ? rpgOf(u).dungeons : null), (u) => ({ n: nf(rpgOf(u).dungeons) })),
  orderan: board("orderan", "heart", ["order", "orders", "ojol", "gocar", "gofood", "driver"], (u) => (rpgOf(u) ? rpgOf(u).drv?.total ?? 0 : null), (u) => ({ n: nf(rpgOf(u).drv?.total ?? 0) })),
  duel: board("duel", "sword", ["pvp"], (u) => (rpgOf(u) ? rpgOf(u).pvp?.duelWin ?? 0 : null), (u) => ({ n: nf(rpgOf(u).pvp?.duelWin ?? 0) })),
  suit: board("suit", "fang", ["suitpvp"], (u) => (rpgOf(u) ? rpgOf(u).pvp?.suitWin ?? 0 : null), (u) => ({ n: nf(rpgOf(u).pvp?.suitWin ?? 0) })),
  chess: board("chess", "shield", ["catur"], (u) => (u.chess ? u.chess.win : null), (u) => ({ n: nf(u.chess.win), d: nf(u.chess.draw), l: nf(u.chess.loss) })),
  dino: board("dino", "leaf", ["dinorunner", "hyrox"], (u) => u.games?.dino?.best || null, (u) => ({ n: nf(u.games.dino.best) })),
  abyss: board("abyss", "sword", ["rikkaabyss", "menara"], (u) => (u.games?.abyss?.best ? Math.floor(u.games.abyss.best / 10) : null), (u) => ({ n: u.games.abyss.best >= 100 ? 10 : Math.floor(u.games.abyss.best / 10), w: nf(u.games.abyss.won ?? 0) })),
  catursolo: board("catursolo", "shield", ["chessai", "vsai", "caturai"], (u) => (u.chessAi && Object.keys(u.chessAi.cleared ?? {}).length ? Math.max(...Object.keys(u.chessAi.cleared).map(Number)) : null), (u) => ({ n: Math.max(...Object.keys(u.chessAi.cleared).map(Number)), w: nf(u.chessAi.win) })),
  g2048: board("g2048", "gem", ["2048"], (u) => u.games?.["2048"]?.best || null, (u) => ({ n: nf(u.games["2048"].best) })),
  balap: board("balap", "leaf", ["race"], (u) => (rpgOf(u) ? rpgOf(u).pvp?.raceWin ?? 0 : null), (u) => ({ n: nf(rpgOf(u).pvp?.raceWin ?? 0) })),
};
export const resolveBoard = (query) => {
  const k = slugify(query ?? "") || "petualang";
  return LEADERBOARDS[k] ? k : Object.keys(LEADERBOARDS).find((id) => LEADERBOARDS[id].aliases.includes(k)) ?? null;
};
// → { top: [{ jid, name, score, main, sub, rank }], total, me: { rank, main } | null }
export const boardOf = (key, meJid, n = 10) => {
  const b = LEADERBOARDS[key];
  const all = Object.entries(db.users)
    .filter(([, u]) => u.reg?.on)
    .map(([jid, u]) => ({ jid, name: u.reg.name ?? u.name ?? jid.split("@")[0], score: b.score(u), u }))
    .filter((x) => x.score !== null && x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x, i) => { const [main, sub] = b.show(x.u); return { jid: x.jid, name: x.name, score: x.score, main, sub, rank: i + 1 }; });
  const me = all.find((x) => x.jid === meJid);
  return { top: all.slice(0, n), total: all.length, me: me ? { rank: me.rank, main: me.main } : null };
};

/* ── ATM / bank ──────────────────────────────────────────────────────────── */
export const bankCap = (r) => 100_000_000 + r.lvl * 100_000_000;
// Limit simpanan berlaku untuk TOTAL semua rekening.
export const bankRoom = (r) => Math.max(0, bankCap(r) - totalBank(r));

// Bunga harian (dipotong PPh final) & biaya admin 30 harian untuk setiap rekening. Mengembalikan bunga bersih.
export const accrue = (r) => {
  const day = 86_400_000, now = Date.now();
  let total = 0;
  for (const id of rekeningList(r)) {
    const acc = r.accounts[id], bank = BANKS[id];
    const days = Math.floor((now - acc.bungaAt) / day);
    if (days > 0) {
      let gross = 0;
      for (let i = 0; i < Math.min(7, days); i++) gross += Math.min(5000, Math.floor((acc.saldo + gross) * bank.bunga));
      gross = Math.min(gross, bankRoom(r));
      const tax = totalBank(r) > BATAS_BUNGA ? Math.floor(gross * PAJAK_BUNGA) : 0;
      if (gross > tax) { acc.saldo += gross - tax; mutasi(acc, tax ? `Bunga (pajak ${tax})` : "Bunga", gross - tax); }
      catat(r, "bunga", tax);
      total += gross - tax;
      acc.bungaAt = days > 7 ? now : acc.bungaAt + days * day;
    }
    const months = Math.floor((now - acc.adminAt) / (30 * day));
    if (months > 0) {
      const fee = Math.min(acc.saldo, bank.admin * months);
      if (fee) { acc.saldo -= fee; mutasi(acc, "Biaya admin", -fee); }
      acc.adminAt += months * 30 * day;
    }
  }
  return total;
};
const active = (r) => r.accounts?.[r.activeBank];
export const deposit = (r, n) => { const amt = Math.max(0, Math.min(n, r.rp, bankRoom(r))); r.rp -= amt; r.bank += amt; if (amt && active(r)) mutasi(active(r), "Setor tunai", amt); return amt; };
export const withdraw = (r, n) => { const amt = Math.max(0, Math.min(n, r.bank)); r.bank -= amt; r.rp += amt; if (amt && active(r)) mutasi(active(r), "Tarik tunai", -amt); return amt; };

/* ── Kartu ATM: PIN + sesi ───────────────────────────────────────────────── */
// Kartu ATM otomatis ada setelah .rekening buka <bank>. Buka ATM: .atm + PIN → sesi 10 menit untuk deposit / tarik / transfer.
export const hasAtm = (r) => rekeningList(r).length > 0;
const PIN_RE = /^\d{4,6}$/;
export const validPin = (pin) => PIN_RE.test(String(pin ?? ""));
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString("hex");
export const hasPin = (r) => Boolean(r.pin?.hash);
export const setPin = (r, pin) => {
  const salt = crypto.randomBytes(12).toString("hex");
  r.pin = { salt, hash: hashPin(pin, salt) };
  r.pinFail = { n: 0, until: 0 };
};
export const checkPin = (r, pin) => {
  if (!hasPin(r)) return false;
  const a = Buffer.from(hashPin(pin, r.pin.salt), "hex"), b = Buffer.from(r.pin.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
// Salah PIN 5× → ATM terkunci 10 menit. Mengembalikan menit sisa (0 = tidak terkunci).
export const pinLockedMinutes = (r) => Math.max(0, Math.ceil(((r.pinFail?.until ?? 0) - Date.now()) / 60_000));
export const pinFailed = (r) => {
  r.pinFail ??= { n: 0, until: 0 };
  r.pinFail.n += 1;
  if (r.pinFail.n >= 5) { r.pinFail = { n: 0, until: Date.now() + 10 * 60_000 }; return 0; }
  return 5 - r.pinFail.n;
};
export const pinOk = (r) => { r.pinFail = { n: 0, until: 0 }; };
const ATM_SESSION = 10 * 60_000;
const atmOpen = new Map(); // jid → ms habis
export const openAtm = (jid) => atmOpen.set(jid, Date.now() + ATM_SESSION);
export const atmIsOpen = (jid) => (atmOpen.get(jid) ?? 0) > Date.now();

// "1000", "1.5k", "2m", "all"
export const parseAmount = (text, max) => {
  const t = String(text ?? "").toLowerCase().replace(/^(rp|idr)\s*/, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(/,/g, ".").trim();
  if (/^(all|semua|habis)$/.test(t)) return max;
  const m = t.match(/^(\d+(?:\.\d+)?)(k|rb|m|jt)?$/);
  return m ? Math.floor(Number(m[1]) * ({ k: 1e3, rb: 1e3, m: 1e6, jt: 1e6 }[m[2]] ?? 1)) : 0;
};
