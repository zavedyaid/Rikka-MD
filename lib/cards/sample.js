/*
 * lib/cards/sample.js — data contoh untuk SEMUA jenis kartu (welcome, goodbye, levelup, profile, hero,
 * atm, result, grid, register). Dipakai `.cardtest <jenis>` dan tools/dev/card-preview.mjs, jadi tidak
 * butuh pemain/DB sungguhan untuk melihat hasil render.
 */

const ITEMS = [
  { name: "Dragon Slayer", l2: "Legendary · ATK +120", l3: "x1 · dipakai", icon: "sword", color: "0xffd566" },
  { name: "Aegis Plate", l2: "Epic · DEF +85", l3: "x2", icon: "shield", color: "0xc07bff" },
  { name: "Elixir", l2: "Rare · HP +250", l3: "x12", icon: "potion", color: "0x6fd7ff" },
  { name: "Mystic Fish", l2: "Uncommon · Stamina +3", l3: "x8", icon: "fish", color: "0x9be7a8" },
  { name: "Rp Ore", l2: "Common · material", l3: "x24", icon: "ore", color: "0x9fc4f5" },
  { name: "Skill Gem", l2: "Epic · upgrade", l3: "x3", icon: "gem", color: "0xff9aaa" },
];

const BASE = {
  name: "Zavedya",
  group: "Rikka-MD Official",
  count: 1284,
  avatar: null,
};

const SAMPLES = {
  welcome: () => ({ ...BASE }),
  goodbye: () => ({ ...BASE }),
  levelup: () => ({ ...BASE, oldLevel: 12, newLevel: 13, ratio: 0.62, rank: "ELITE" }),
  profile: () => ({
    ...BASE,
    age: 21,
    gender: "Male",
    number: "84899084251",
    status: "OWNER",
    level: 27,
    exp: "18.420",
    need: "24.000",
    ratio: 0.77,
    limit: "Unlimited",
    rp: "1.284.500",
    sn: "SN-8842-77",
    no: "0042",
  }),
  hero: () => ({
    ...BASE,
    lvl: 27,
    title: "Shadow Monarch",
    cls: "SHADOW MONARCH",
    hpText: "1.240 / 1.500",
    hpR: 0.83,
    stText: "18 / 25",
    stR: 0.72,
    xpText: "18.420 / 24.000",
    xpR: 0.77,
    weapon: "Dragon Slayer",
    armor: "Aegis Plate",
    atk: 412,
    def: 268,
    rp: "1.284.500",
    diamond: 76,
    footer: "Kills 1.284  ·  Dungeon 96",
  }),
  atm: () => ({
    ...BASE,
    bank: "bri",
    number: "0042 1170 4421 0093",
    rek: "GM-8842117004",
    since: "07/25",
    balance: "1.284.500 G",
    wallet: "240.000 G",
    total: "1.524.500 G",
    interest: "+12.845 Rp / hari",
    limit: "1.284.500 / 5.000.000",
    ratio: 0.26,
    note: "Simulasi game — saldo memakai Rp (G).",
  }),
  ktp: () => ({ ...BASE, no: "RK-9F2A-77C1", ttl: "Bandung, 12-05-2001", gender: "Laki-laki", goldar: "O", alamat: "Jl. Sakura No. 7, Rikka City", status: "Lajang", kerja: "Petualang", terbit: "22 Desember 2026" }),
  kk: () => ({ ...BASE, no: "KK-31B0-5D9E", alamat: "Jl. Sakura No. 7, Rikka City", terbit: "22 Desember 2026", members: [["Zavedya", "Kepala Keluarga"], ["Rikka", "Adik"], ["Yuta", "Kakak"]].map(([nama, hub], i) => ({ nama, hub, no: `RK-9F2A-77C${i + 1}` })) }),
  register: () => ({
    ...BASE,
    age: 21,
    gender: "Male",
    number: "84899084251",
    status: "OWNER",
    sn: "SN-8842-77",
    no: "0042",
    date: "25/11/2026",
    level: 27,
    rank: "Shadow Monarch",
  }),
  result: () => ({
    ...BASE,
    title: "Berburu",
    subtitle: "Hutan Terlarang · malam",
    badge: "+1.240 EXP",
    accent: "0x9be7a8",
    pill: "Lv 27",
    hpText: "1.240 / 1.500",
    hpR: 0.83,
    xpText: "18.420 / 24.000",
    xpR: 0.77,
    footer: "Stamina 18/25  ·  🪙 1.284.500  ·  💎 76",
    rows: [
      { icon: "fang", text: "Shadow Wolf", sub: "kalah · +320 EXP · +75 G" },
      { icon: "crate", text: "Peti kayu", sub: "dibuka · Elixir x2" },
      { icon: "coin", text: "Uang receh", sub: "+120 G" },
    ],
  }),
  leaderboard: () => ({
    ...BASE,
    title: "TOP PETUALANG",
    chips: ["Petualang", "128 pemain", "Peringkatmu #12"],
    items: ["Zavedya", "Rikka", "Yuta", "Nibutani", "Sanae", "Kumin", "Isshiki", "Touka", "Kuzuha", "Shinka"].map((n, i) => ({ name: n, rawName: n, l2: `XP ${(9 - i + 1) * 1840}`, l3: `Level ${60 - i * 4}`, icon: "star", avatar: null })),
  }),
  grid: () => ({
    ...BASE,
    title: "INVENTORY ZAVEDYA",
    subtitle: "8 item · .inv <halaman> · .use <nama>",
    badge: "1 / 1",
    chips: ["🪙 1.284.500 G", "💎 76", "⚡ 18/25", "HP 1.240/1.500"],
    items: ITEMS,
    empty: "Inventory kosong",
  }),
};

export const sampleData = (kind) => SAMPLES[kind]?.() ?? { ...BASE };

export const SAMPLE_KINDS = Object.keys(SAMPLES);
