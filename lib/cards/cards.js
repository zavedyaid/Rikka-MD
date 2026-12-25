import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import { logger } from "../core/logger.js";
import path from "node:path";
import { config } from "../core/config.js";
import { currentLang, localeOf, t } from "../i18n/i18n.js";
import { getBuffer, randomCardArt, sniff } from "../core/utils.js";
import { ART, MEMBER, MEMBER_H, SIDE_ART, cardBackground, cardOverlay, circleMask, memberOverlay, progressBar } from "./cardbg.js";
import { db } from "../core/database.js";
import { BANKS, POSTER, POSTER_LAYOUT, posterOverlay } from "./poster.js";
import { renderSvgCard, svgRendererEnabled } from "./svg.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Kartu gambar untuk welcome, goodbye, level-up, register, profil, RPG, dst. Latar digambar kode (lib/cardbg.js — tanpa berkas gambar),
 * font Poppins dari config/fonts.
 * Dirender dengan ffmpeg (drawtext + overlay) — tanpa library tambahan; ffmpeg sudah dipakai bot untuk stiker.
 *
 *   const image = await renderCard("welcome", { name, group, count, avatar });   // Buffer JPEG 1280×720
 *
 * Koordinat di bawah mengikuti kanvas 1920×1080 (sama dengan lib/cardbg.js).
 */
const OUT_W = 1280;
const OUT_H = 720;
const TOP_FIX = 3; // koreksi y label (top → drawtext)

const CARDS = path.join(config.paths.assets, "cards");
const FONTS = path.join(config.paths.assets, "fonts");
const FONT_FILE = { bold: "Poppins-Bold.ttf", medium: "Poppins-Medium.ttf", display: "Anton-Regular.ttf", jp: "RikkaJP.otf" };

let metrics;
const widths = (font) => {
  metrics ??= JSON.parse(fs.readFileSync(path.join(CARDS, "metrics.json"), "utf8"));
  return metrics[font];
};

// Huruf "bergaya" yang tidak diurai NFKC (small caps) → huruf biasa.
const SMALL_CAPS = { ᴀ: "A", ʙ: "B", ᴄ: "C", ᴅ: "D", ᴇ: "E", ꜰ: "F", ɢ: "G", ʜ: "H", ɪ: "I", ᴊ: "J", ᴋ: "K", ʟ: "L", ᴍ: "M", ɴ: "N", ᴏ: "O", ᴘ: "P", ʀ: "R", ꜱ: "S", ᴛ: "T", ᴜ: "U", ᴠ: "V", ᴡ: "W", ʏ: "Y", ᴢ: "Z" };

/*
 * Teks aman untuk font Poppins. Nama grup / pengguna sering memakai "font" Unicode (𝑀𝒊𝒚𝒂𝒌𝒐, ｍｉｙａｋｏ, ⓜⓘⓨⓐ, ᴍɪʏᴀᴋᴏ):
 * dinormalkan dulu ke huruf biasa. Emoji & aksara yang tidak ada di font dibuang, lalu tanda kurung yang jadi kosong dirapikan.
 */
export const sanitize = (text, font) => {
  const w = widths(font);
  const plain = String(text ?? "").normalize("NFKC").replace(/[ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ]/g, (ch) => SMALL_CAPS[ch]);
  return [...plain]
    .filter((ch) => w[ch] !== undefined)
    .join("")
    .replace(/\[\s*\]|\(\s*\)|\{\s*\}|<\s*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—|•·:]+|[\s\-–—|•·:]+$/g, "")
    .trim();
};

// Bersihkan; bila tak ada huruf / angka tersisa → pakai cadangan.
export const readable = (text, fallback) => {
  const clean = sanitize(text, "bold");
  return /[\p{L}\p{N}]/u.test(clean) ? clean : fallback;
};

const measure = (text, font, size) => {
  const w = widths(font);
  let total = 0;
  for (const ch of text) total += (w[ch] ?? 0.6) * size;
  return total;
};

// Pilih ukuran terbesar (≤ max) yang muat di `width`; bila di ukuran min masih terlalu lebar → potong dengan "…".
export const fit = (text, font, width, max, min) => {
  let size = max;
  while (size > min && measure(text, font, size) > width) size -= 2;
  let out = text;
  while (out.length > 1 && measure(out, font, size) > width) out = `${out.slice(0, -2).trimEnd()}…`;
  return { text: out, size };
};

const run = (args, timeout = 25_000) =>
  new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => proc.kill("SIGKILL"), timeout);
    proc.stderr.on("data", (d) => (err += d));
    proc.on("error", (e) => {
      clearTimeout(timer);
      reject(e.code === "ENOENT" ? new Error(tl("lb.cards.cards.1")) : e);
    });
    proc.on("close", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(new Error(tl("lb.cards.cards.2", { v: err.slice(-1500).trim() })));
    });
  });

// Satu latar untuk SEMUA bahasa (lib/cardbg.js, tanpa teks bahasa). Label (subjudul, kolom, pesan, kaki kartu) digambar saat render
// dari config/lang/<kode>.json (kunci "card.lbl.*") lewat LABELS di bawah.

const esc = (p) => {
  if (p.includes("'")) throw new Error(tl("lb.cards.cards.3"));
  return p.replaceAll("\\", "/").replaceAll(":", "\\:");
};

// Warna latar avatar pengganti, tetap untuk nama yang sama.
const PALETTE = ["0x5b7fa6", "0x7a6fb0", "0xb06f8f", "0x4f9d8f", "0xc08a4e", "0x6f8f4f", "0xa5604f", "0x4f7fa5"];
export const placeholderColor = (name) => PALETTE[[...String(name)].reduce((sum, ch) => sum + ch.codePointAt(0), 0) % PALETTE.length];

// Pita bawah: nama & grup di tengah, angka raksasa di kanan.
const memberTexts = (d, accent, big, date = "") => [
  { text: d.name, font: "bold", left: 388, cy: 835, width: 940, max: 92, min: 40 },
  { text: String(d.group).toUpperCase(), font: "bold", left: 390, cy: 915, width: 940, max: 40, min: 24, color: accent },
  { text: date, font: "medium", left: 390, cy: 966, width: 940, max: 28, min: 18, color: "0xaaaab4" },
  { text: big, font: "display", cx: 1640, cy: 855, width: 500, max: 160, min: 70, bias: 0.6 },
];

/* ── tata letak (kanvas 1920×1080) ─────────────────────────────────────── */
// text: [teks, font, cx, cy, lebar maks, ukuran maks, ukuran min, warna]
const LAYOUT = {
  // Welcome / goodbye / level-up (kanvas 1920×1005, gaya sampul majalah: lib/cardbg.js).
  welcome: {
    avatar: { x: 150, y: 777, s: 200, mask: true },
    texts: (d) => memberTexts(d, "0x7da0ff", `#${d.count}`, d.date),
  },
  goodbye: {
    avatar: { x: 150, y: 777, s: 200, mask: true },
    texts: (d) => memberTexts(d, "0xff7d9c", `${d.count}`, d.date),
  },
  levelup: {
    avatar: { x: 150, y: 777, s: 200, mask: true },
    texts: (d) => memberTexts({ ...d, group: d.rank || d.group }, "0xffaa40", `${d.oldLevel} » ${d.newLevel}`),
    bar: { x: 390, y: 956, h: 20, max: 900 },
  },
  // ── Kartu profil + RPG (latar: lib/cardbg.js) ──
  profile: {
    avatar: { x: 130, y: 280, s: 300, mask: true },
    texts: (d) => [
      { text: d.name, font: "bold", left: 490, cy: 348, width: 660, max: 68, min: 34 },
      { text: `${t("card.years", { n: d.age })}`, font: "bold", left: 490, cy: 478, width: 220, max: 50, min: 30 },
      { text: d.gender, font: "bold", left: 740, cy: 478, width: 410, max: 50, min: 30 },
      { text: `+${d.number}`, font: "bold", left: 490, cy: 608, width: 660, max: 50, min: 30 },
      { text: d.status, font: "bold", cx: 280, cy: 653, width: 260, max: 34, min: 20, color: "0xbfe3ff" },
      { text: `Lv ${d.level}${d.rank ? ` ${d.rank}` : ""}  ·  EXP ${d.exp} / ${d.need}  ·  ${Math.round(Math.min(1, d.ratio ?? 0) * 100)}%`, font: "bold", left: 250, cy: 722, width: 890, max: 40, min: 24, color: "0xffd566" },
      { text: String(d.limit), font: "bold", left: 130, cy: 900, width: 430, max: 46, min: 26 },
      { text: `Rp${Number(d.rp).toLocaleString("id-ID")}`, font: "bold", left: 620, cy: 900, width: 520, max: 46, min: 26 },
      { text: `SN ${d.sn}   ·   No. ${d.no}`, font: "bold", left: 132, cy: 968, width: 740, max: 34, min: 20, color: "0xbcd6ff" },
    ],
    boxes: (d) => [{ x: 132, y: 774, w: 1006 * Math.min(1, d.ratio ?? 0), h: 22, color: "0x6fd7ff" }],
  },
  hero: {
    avatar: { x: 130, y: 280, s: 300, mask: true },
    texts: (d) => [
      { text: d.name, font: "bold", left: 490, cy: 348, width: 660, max: 68, min: 34 },
      { text: `Lv ${d.lvl}`, font: "bold", left: 490, cy: 465, width: 160, max: 50, min: 28, color: "0xffd566" },
      { text: d.title, font: "bold", left: 680, cy: 465, width: 470, max: 42, min: 22 },
      { text: d.hpText, font: "bold", left: 640, cy: 522, width: 500, max: 30, min: 20, color: "0xff9aaa" },
      { text: d.stText, font: "bold", left: 690, cy: 612, width: 450, max: 30, min: 20, color: "0x9be7a8" },
      { text: d.xpText, font: "bold", left: 640, cy: 702, width: 500, max: 30, min: 20, color: "0xffd566" },
      { text: d.weapon, font: "bold", left: 490, cy: 846, width: 320, max: 36, min: 20 },
      { text: d.armor, font: "bold", left: 830, cy: 846, width: 320, max: 36, min: 20 },
      { text: String(d.atk), font: "bold", left: 130, cy: 782, width: 140, max: 46, min: 26 },
      { text: String(d.def), font: "bold", left: 290, cy: 782, width: 140, max: 46, min: 26 },
      { text: d.rp, font: "bold", left: 130, cy: 902, width: 140, max: 34, min: 18, color: "0xffd566" },
      { text: String(d.diamond), font: "bold", left: 290, cy: 902, width: 140, max: 34, min: 18, color: "0x7fe6ff" },
      { text: d.cls, font: "bold", cx: 280, cy: 653, width: 260, max: 34, min: 20, color: "0xffe6a8" },
      { text: d.footer, font: "medium", left: 132, cy: 966, width: 760, max: 26, min: 16, color: "0x96b9eb" },
    ],
    boxes: (d) => [
      { x: 492, y: 548, w: 646 * Math.min(1, d.hpR ?? 0), h: 18, color: "0xff6a85" },
      { x: 492, y: 638, w: 646 * Math.min(1, d.stR ?? 0), h: 18, color: "0x5fd68a" },
      { x: 492, y: 728, w: 646 * Math.min(1, d.xpR ?? 0), h: 18, color: "0xffc94d" },
    ],
  },
  // Inventory / toko: 12 slot (3 kolom × 4 baris). d.items = [{ name, l2, l3, icon, color }]
  grid: {
    texts: (d) => [
      { text: d.title, font: "display", left: 132, cy: 150, width: 1050, max: 68, min: 36 },
      { text: d.subtitle, font: "medium", left: 134, cy: 212, width: 1050, max: 30, min: 18, color: "0x96c3ff" },
      { text: d.badge, font: "bold", cx: 1360, cy: 154, width: 190, max: 30, min: 16, color: "0x6fd7ff" },
      ...d.chips.map((c, i) => ({ text: c, font: "bold", cx: 280 + i * 330, cy: 268, width: 270, max: 32, min: 16 })),
      ...d.items.flatMap((it, i) => {
        const sx = 110 + (i % 3) * 450, sy = 330 + Math.floor(i / 3) * 150;
        return [
          { text: it.name, font: "bold", left: sx + 135, cy: sy + 36, width: 265, max: 34, min: 18 },
          { text: it.l2, font: "medium", left: sx + 135, cy: sy + 74, width: 265, max: 25, min: 14, color: "0x9fc4f5" },
          { text: it.l3, font: "bold", left: sx + 135, cy: sy + 106, width: 265, max: 29, min: 16, color: "0xffd566" },
        ];
      }),
      ...(d.items.length ? [] : [{ text: d.empty ?? t("card.empty"), font: "bold", cx: 745, cy: 600, width: 900, max: 48, min: 24, color: "0x9fc4f5" }]),
    ],
    icons: (d) => d.items.flatMap((it, i) => (it.avatar !== undefined ? [] : [{ name: it.icon, x: 110 + (i % 3) * 450 + 22, y: 330 + Math.floor(i / 3) * 150 + 17, s: 96 }])),
    // Foto profil per item (leaderboard): it.avatar = Buffer | null (null → lingkaran berwarna + huruf awal nama)
    avatars: (d) => d.items.flatMap((it, i) => (it.avatar !== undefined ? [{ buf: it.avatar, name: it.rawName ?? it.name, x: 110 + (i % 3) * 450 + 22, y: 330 + Math.floor(i / 3) * 150 + 17, s: 96, mask: true }] : [])),
    boxes: (d) => d.items.map((it, i) => ({ x: 110 + (i % 3) * 450, y: 330 + Math.floor(i / 3) * 150 + 14, w: 8, h: 102, color: it.color })),
  },
  // Hasil aksi RPG (berburu, menambang, hadiah, dst.). d.rows = [{ icon, text, sub }]
  result: {
    avatar: { x: 130, y: 280, s: 300, mask: true },
    texts: (d) => [
      { text: d.title, font: "display", left: 132, cy: 150, width: 770, max: 68, min: 36 },
      { text: d.subtitle, font: "medium", left: 134, cy: 212, width: 770, max: 30, min: 18, color: d.accent ?? "0x96c3ff" },
      { text: d.badge, font: "bold", cx: 1040, cy: 154, width: 190, max: 30, min: 16, color: d.accent ?? "0x6fd7ff" },
      { text: d.pill, font: "bold", cx: 280, cy: 653, width: 260, max: 34, min: 20, color: "0xbfe3ff" },
      { text: d.hpText, font: "bold", left: 190, cy: 720, width: 240, max: 28, min: 16, color: "0xff9aaa" },
      { text: d.xpText, font: "bold", left: 190, cy: 820, width: 240, max: 28, min: 16, color: "0xffd566" },
      { text: d.footer, font: "medium", left: 132, cy: 966, width: 760, max: 26, min: 16, color: "0x96b9eb" },
      ...d.rows.slice(0, 6).flatMap((r, i) => [
        { text: r.text, font: "bold", left: 580, cy: 314 + i * 92, width: 560, max: 38, min: 20 },
        ...(r.sub ? [{ text: r.sub, font: "medium", left: 580, cy: 354 + i * 92, width: 560, max: 25, min: 15, color: "0x9fc4f5" }] : []),
      ]),
    ],
    icons: (d) => d.rows.slice(0, 6).map((r, i) => ({ name: r.icon, x: 490, y: 300 + i * 92, s: 72 })),
    boxes: (d) => [
      { x: 132, y: 746, w: 296 * Math.min(1, d.hpR ?? 0), h: 18, color: "0xff6a85" },
      { x: 132, y: 846, w: 296 * Math.min(1, d.xpR ?? 0), h: 18, color: "0xffc94d" },
    ],
  },
  // Kartu ATM (bank RPG)
  atm: {
    texts: (d) => [
      { text: d.number, font: "bold", left: 190, cy: 600, width: 780, max: 80, min: 44 },
      { text: d.name, font: "bold", left: 190, cy: 740, width: 480, max: 42, min: 24 },
      { text: d.since, font: "bold", left: 720, cy: 740, width: 260, max: 42, min: 24 },
      { text: d.balance, font: "bold", left: 1130, cy: 348, width: 660, max: 64, min: 30, color: "0xffd566" },
      { text: d.wallet, font: "bold", left: 1130, cy: 478, width: 660, max: 54, min: 28 },
      { text: d.total, font: "bold", left: 1130, cy: 608, width: 660, max: 54, min: 28 },
      { text: d.interest, font: "bold", left: 1130, cy: 738, width: 660, max: 44, min: 24, color: "0x9be7a8" },
      { text: d.limit, font: "bold", left: 1130, cy: 862, width: 660, max: 40, min: 22 },
      { text: d.note, font: "medium", left: 132, cy: 872, width: 900, max: 30, min: 18, color: "0x9fc4f5" },
    ],
    boxes: (d) => [{ x: 1132, y: 902, w: 656 * Math.min(1, d.ratio ?? 0), h: 18, color: "0xffc94d" }],
  },
  // Kartu register. Latar & label tetap digambar lib/cardbg.js; di sini hanya nilai yang berubah.
  // `left` = teks rata kiri mulai x itu; `cy` = garis tengah teks.
  register: {
    avatar: { x: 130, y: 280, s: 300, mask: true },
    texts: (d) => [
      { text: d.name, font: "bold", left: 490, cy: 348, width: 660, max: 68, min: 34 },
      { text: `${t("card.years", { n: d.age })}`, font: "bold", left: 490, cy: 478, width: 220, max: 50, min: 30 },
      { text: d.gender, font: "bold", left: 740, cy: 478, width: 410, max: 50, min: 30 },
      { text: `+${d.number}`, font: "bold", left: 490, cy: 608, width: 660, max: 50, min: 30 },
      { text: d.status, font: "bold", cx: 280, cy: 653, width: 260, max: 34, min: 20, color: "0xbfe3ff" },
      { text: d.sn, font: "bold", left: 130, cy: 772, width: 430, max: 48, min: 28 },
      { text: `No. ${d.no}`, font: "bold", left: 620, cy: 772, width: 520, max: 48, min: 28 },
      { text: d.date, font: "bold", left: 130, cy: 892, width: 430, max: 36, min: 22 },
      { text: `Level ${d.level}${d.rank ? `  ·  ${d.rank}` : ""}`, font: "bold", left: 620, cy: 892, width: 520, max: 42, min: 26 },
    ],
  },
};

/* ── label bahasa (digambar dinamis di atas latar tanpa teks) ──────────── */
// top = koordinat atas teks pada kanvas 1920×1080 (sama dengan tools/assets/build-*.py). Teks = t("card.lbl.<kunci>") sesuai bahasa pesan.
const LBL = (key, x, y, o = {}) => ({ text: t(`card.lbl.${key}`), font: "medium", left: x, top: y, width: 1000, max: 26, min: 15, color: "0x8cb2e8", ...o });
const SUB = (key, x, color, y = 184) => LBL(key, x, y, { max: 28, min: 18, color, width: 850 });
const MSG = (key, x, y) => LBL(key, x, y, { max: 36, min: 22, color: "0xe1eeff", alpha: 0.92, width: 850 });
const FOOT = (x) => LBL("footer", x, 954, { max: 23, min: 14, color: "0x96b9eb", alpha: 0.78, width: 740 });

const LABELS = {
  welcome: () => [
    LBL("welcomeMsg1", 162, 670, { max: 28, min: 18, width: 420, color: "0x333340" }),
    LBL("total", 0, 0, { font: "bold", left: undefined, top: undefined, cx: 1640, cy: 964, width: 480, max: 28, min: 18, color: "0xaaaab4" }),
  ],
  goodbye: () => [
    LBL("goodbyeMsg1", 162, 670, { max: 28, min: 18, width: 420, color: "0x333340" }),
    LBL("membersLeft", 0, 0, { font: "bold", left: undefined, top: undefined, cx: 1640, cy: 964, width: 480, max: 28, min: 18, color: "0xaaaab4" }),
  ],
  levelup: () => [
    LBL("levelupMsg1", 162, 670, { max: 28, min: 18, width: 420, color: "0x333340" }),
    LBL("now", 0, 0, { font: "bold", left: undefined, top: undefined, cx: 1640, cy: 964, width: 480, max: 28, min: 18, color: "0xaaaab4" }),
  ],
  register: () => [
    LBL("name", 490, 268), LBL("age", 490, 398), LBL("whatsapp", 490, 528),
    LBL("cardNo", 620, 708), LBL("registered", 130, 828), FOOT(132),
  ],
  profile: () => [
    SUB("profileSub", 134, "0x96c3ff"),
    LBL("profileBadge", 982, 139, { font: "bold", max: 28, min: 18, color: "0x6ed7ff", width: 170 }),
    LBL("name", 490, 268), LBL("age", 490, 398), LBL("whatsapp", 490, 528),
  ],
  hero: () => [SUB("heroSub", 134, "0xffe1a0"), LBL("name", 490, 268), LBL("title", 670, 388)],
  result: () => [LBL("result", 490, 262)],
  atm: () => [
    SUB("atmSub", 134, "0xffe1a0"),
    LBL("bankBalance", 1130, 268), LBL("wallet", 1130, 398), LBL("totalAssets", 1130, 528), LBL("dailyInterest", 1130, 658), LBL("bankLimit", 1130, 788),
  ],
};
for (const [kind, labels] of Object.entries(LABELS)) LAYOUT[kind].labels = labels;

Object.assign(LAYOUT, POSTER_LAYOUT); // tema poster (lib/cards/poster.js)

// Semua jenis kartu yang punya tata letak (dipakai .cardtest + tools/dev/card-preview.mjs).
export { BANKS };
export const CARD_KINDS = Object.keys(LAYOUT);
// Tata letak mentah — dipakai tools dev untuk mengecek tumpang-tindih teks tanpa render.
export const CARD_LAYOUT = LAYOUT;

const ZONE = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
const stampNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat(localeOf(), { timeZone: config.timezone, day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}${ZONE[config.timezone] ? ` ${ZONE[config.timezone]}` : ""}`;
};

// Latar lebar (16:9) untuk welcome/goodbye/level-up; di-crop, tidak pernah ditarik/digepengkan.
const wideArt = () => {
  const dir = path.join(config.paths.assets, "cardart-wide");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)) : [];
  return files.length ? path.join(dir, files[crypto.randomInt(files.length)]) : null;
};

const renderOnce = async (kind, input) => {
  const layout = LAYOUT[kind];
  if (!layout) throw new Error(tl("lb.cards.cards.4", { kind }));
  const data = { ...input, name: readable(input.name, input.fallbackName ?? t("card.member")), group: readable(input.group, t("card.group")) };
  if (kind === "welcome" || kind === "goodbye") data.date = stampNow();
  if (kind === "register") for (const key of ["gender", "status", "sn", "date"]) data[key] = String(input[key] ?? "-");

  fs.mkdirSync(config.paths.tmp, { recursive: true });
  const base = path.join(config.paths.tmp, `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const temp = [];
  const write = (file, content) => {
    fs.writeFileSync(file, content);
    temp.push(file);
    return file;
  };

  try {
    // Latar = gradien cardbg (tajam, tanpa foto blur). Karakter HD dari assets/cardart/
    // ditempel di SISI BEBAS panel (kanan untuk welcome/profile, kiri untuk goodbye) —
    // tidak di-blur dan tidak tertutup panel kaca. Panel overlay lalu ditumpuk di atasnya.
    const member = POSTER[kind] ?? MEMBER[kind];
    const art = layout.avatar ? wideArt() || randomCardArt() : undefined;
    const overlay = POSTER[kind] ? posterOverlay(kind, data.bank) : memberOverlay(kind);
    const bg = { file: cardBackground(MEMBER[kind] ? kind : "welcome").file, texts: overlay.texts };
    const A = member?.art ?? ART;

    // Backend SVG (config.features.cardRenderer = "svg") menggambar semua isi kartu sebagai SVG.
    // Gagal (sharp hilang, dsb.) → lanjut ke jalur ffmpeg di bawah, jadi kartu tidak pernah hilang.
    if (svgRendererEnabled() && !member) {
      try {
        return await renderSvgCard({ kind, layout, data, bgTexts: bg.texts });
      } catch (err) {
        logger.warn(`Kartu ${kind}: render SVG gagal (${String(err.message).split("\n")[0].slice(0, 120)}) — fallback ffmpeg`);
      }
    }

    const inputs = [bg.file];
    const chain = [member ? `[0:v]format=rgb24,crop=1920:${MEMBER_H}:0:0[s0]` : "[0:v]format=rgb24[s0]"];
    let last = "s0";
    let n = 1;
    const next = () => `s${n++}`;

    // Karakter HD di sisi bebas panel: 720×860, menempel di bawah.
    // Tepi yang menempel panel diberi fade transparan supaya menyatu, bukan garis lurus keras.
    if (art && member) {
      // Latar = gambar yang sama, di-blur & digelapkan; di atasnya gambar tajam PENUH di sisi bebas.
      const i = inputs.push(art) - 1;
      const out = next();
      chain.push(
        `[${i}:v]scale=${A.w}:${A.h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${A.w}:${A.h},unsharp=5:5:0.6[art${i}]`,
        `[${last}][art${i}]overlay=${A.x}:${A.y}[${out}]`,
      );
      last = out;
    } else if (art) {
      // Kartu lain: gambar 16:9 di sisi bebas panel (tidak ditarik, tidak tertutup).
      const { x, y, w, h } = SIDE_ART;
      const i = inputs.push(art) - 1;
      const out = next();
      chain.push(
        `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}[art${i}]`,
        `[${last}][art${i}]overlay=${x}:${y}[${out}]`,
      );
      last = out;
    }

    // Panel kaca + hiasan di atas karakter.
    {
      const i = inputs.push(overlay.file) - 1;
      const out = next();
      chain.push(`[${i}:v]format=rgba[ovl${i}]`, `[${last}][ovl${i}]overlay=0:0,format=rgb24[${out}]`);
      last = out;
    }

    // avatar: foto profil, atau — bila tidak ada / disembunyikan — kotak berwarna dengan huruf awal nama
    let initial = null;
    if (layout.avatar) {
      const av = layout.avatar;
      let source;
      if (data.avatar?.length) {
        const ext = sniff(data.avatar).ext;
        source = write(`${base}-avatar.${ext === "bin" ? "jpg" : ext}`, data.avatar);
      } else {
        source = { lavfi: `color=c=${placeholderColor(data.name)}:s=${av.s}x${av.s}:r=1` };
        initial = ([...data.name].find((ch) => /[\p{L}\p{N}]/u.test(ch)) ?? "?").toUpperCase();
      }
      const i = inputs.push(source) - 1;
      const j = inputs.push(circleMask()) - 1;
      const out = next();
      chain.push(
        `[${i}:v]scale=${av.s}:${av.s}:force_original_aspect_ratio=increase,crop=${av.s}:${av.s},format=rgba[a${i}]`,
        `[${j}:v]scale=${av.s}:${av.s},format=gray[m${j}]`,
        `[a${i}][m${j}]alphamerge[am${i}]`,
        `[${last}][am${i}]overlay=${av.x}:${av.y}[${out}]`,
      );
      last = out;
    }

    // foto profil tambahan (mis. tiap baris leaderboard); tanpa foto → lingkaran berwarna + huruf awal
    const extraInitials = [];
    for (const [n, av] of (layout.avatars?.(data) ?? []).entries()) {
      let source;
      if (av.buf?.length) {
        const ext = sniff(av.buf).ext;
        source = write(`${base}-xa${n}.${ext === "bin" ? "jpg" : ext}`, av.buf);
      } else {
        source = { lavfi: `color=c=${placeholderColor(av.name)}:s=${av.s}x${av.s}:r=1` };
        extraInitials.push({ text: ([...readable(av.name, "?")].find((ch) => /[\p{L}\p{N}]/u.test(ch)) ?? "?").toUpperCase(), av });
      }
      const i = inputs.push(source) - 1;
      const j = inputs.push(circleMask()) - 1;
      const out = next();
      chain.push(
        `[${i}:v]scale=${av.s}:${av.s}:force_original_aspect_ratio=increase,crop=${av.s}:${av.s},format=rgba[xa${i}]`,
        `[${j}:v]scale=${av.s}:${av.s},format=gray[xm${j}]`,
        `[xa${i}][xm${j}]alphamerge[xam${i}]`,
        `[${last}][xam${i}]overlay=${av.x}:${av.y}[${out}]`,
      );
      last = out;
    }

    // ikon item (config/cards/rpg/<nama>.png)
    for (const ic of layout.icons?.(data) ?? []) {
      let file = path.join(CARDS, "rpg", `${ic.name}.png`);
      if (!fs.existsSync(file)) file = path.join(CARDS, "rpg", "star.png");
      const i = inputs.push(file) - 1;
      const out = next();
      chain.push(`[${i}:v]scale=${ic.s}:${ic.s},format=rgba[ic${i}]`, `[${last}][ic${i}]overlay=${ic.x}:${ic.y}[${out}]`);
      last = out;
    }

    // bar progres (level-up): satu pil emas hasil lib/cardbg.js
    if (layout.bar && Number.isFinite(data.ratio) && data.ratio > 0.01) {
      const { x, y, h, max } = layout.bar;
      const w = Math.max(h + 2, Math.round(Math.min(1, data.ratio) * max));
      const bi = inputs.push(write(`${base}-bar.png`, progressBar(w, h))) - 1;
      const out = next();
      chain.push(`[${last}][${bi}:v]overlay=${x}:${y}[${out}]`);
      last = out;
    }

    // teks
    const items = [...layout.texts(data), ...(layout.labels?.(data) ?? []), ...bg.texts];
    if (initial && layout.avatar) {
      const av = layout.avatar;
      const size = Math.round(av.s * 0.5);
      items.push({ text: initial, font: "bold", cx: av.x + av.s / 2, cy: av.y + av.s / 2, width: av.s, max: size, min: size, color: "white", bias: 0.38 });
    }
    for (const { text, av } of extraInitials) items.push({ text, font: "bold", cx: av.x + av.s / 2, cy: av.y + av.s / 2, width: av.s, max: 52, min: 52, color: "white", bias: 0.38 });
    // kotak berwarna (bar HP/XP, penanda rarity): { x, y, w, h, color: "0xRRGGBB", alpha }
    const boxes = (layout.boxes?.(data) ?? [])
      .filter((b) => b.w >= 1)
      .map((b) => `drawbox=x=${Math.round(b.x)}:y=${Math.round(b.y)}:w=${Math.round(b.w)}:h=${Math.round(b.h)}:color=${b.color}@${b.alpha ?? 0.95}:t=fill`);
    const draws = items.flatMap((item, idx) => {
      const clean = sanitize(item.text, item.font);
      if (!clean) return [];
      const { text, size } = fit(clean, item.font, item.width, item.max, item.min);
      const file = write(`${base}-t${idx}.txt`, text);
      const color = item.color ?? "white";
      const alpha = item.alpha ? `@${item.alpha}` : "";
      return `drawtext=fontfile='${esc(path.join(FONTS, FONT_FILE[item.font]))}':textfile='${esc(file)}':expansion=none:fontsize=${size}:fontcolor=${color}${alpha}:borderw=${item.border ?? 0}:bordercolor=${item.borderColor ?? "black@0.4"}:x=${item.left !== undefined ? item.left : `${item.cx}-text_w/2`}:y=${item.top !== undefined ? item.top + TOP_FIX : `${item.cy}-${Math.round(size * (item.bias ?? 0.62))}`}`;
    });
    draws.unshift(...boxes);
    chain.push(`[${last}]${draws.join(",")}${draws.length ? "," : ""}scale=${OUT_W}:${member ? 670 : OUT_H}:flags=lanczos[out]`);

    const output = `${base}.jpg`;
    temp.push(output);
    const args = ["-y", "-loglevel", "error", ...inputs.flatMap((input) => (typeof input === "string" ? ["-i", input] : ["-f", "lavfi", "-i", input.lavfi])), "-filter_complex", chain.join(";"), "-map", "[out]", "-frames:v", "1", "-q:v", member ? "2" : "4", "-pix_fmt", "yuvj420p", "-strict", "unofficial", output];
    await run(args);
    return fs.readFileSync(output);
  } finally {
    for (const file of temp) fs.rmSync(file, { force: true });
  }
};

// Gagal render karena foto profil aneh (format/rentang warna tak terduga)? Coba lagi tanpa foto (lingkaran berwarna + huruf awal).
export const renderCard = async (kind, input) => {
  try {
    return await renderOnce(kind, input);
  } catch (err) {
    const hasPhoto = input?.avatar?.length || input?.items?.some((it) => it?.avatar?.length);
    if (!hasPhoto) throw err;
    logger.warn(`Card "${kind}" failed with profile photos (${String(err.message).split("\n")[0].slice(0, 120)}) — retrying without photos`);
    return renderOnce(kind, { ...input, avatar: null, items: input.items?.map((it) => ({ ...it, avatar: it.avatar === undefined ? undefined : null })) });
  }
};

// Foto profil (JPEG) atau null — batas waktu pendek supaya notifikasi tidak tertahan.
export const fetchAvatar = async (sock, jid) => {
  try {
    const url = await Promise.race([sock.profilePictureUrl(jid, "image").catch(() => null), new Promise((r) => setTimeout(() => r(null), 5000))]);
    return url ? await getBuffer(url, { timeout: 8000 }) : null;
  } catch {
    return null;
  }
};

/*
 * Payload pesan untuk sebuah kartu.
 *   image   → gambar biasa + caption (bawaan, selalu dicoba duluan)
 *   preview → teks + kartu link-preview besar (richLink), CADANGAN kalau gambar gagal dikirim
 * db.settings.cardStyle (.set owner cardstyle) sengaja diabaikan untuk kartu.
 */
/*
 * WhatsApp menyimpan thumbnail link preview berdasarkan URL-nya. Kalau semua kartu memakai URL yang sama, kartu pertama
 * muncul terus (goodbye tampil sebagai gambar welcome). Maka tiap kartu diberi URL unik lewat query ?card=…
 */
export const cardUrl = () => {
  // Cache-buster: WhatsApp (dan sebagian client) menyimpan gambar link preview per URL. Dua parameter
  // acak — ?card=… dan &v=… — supaya URL benar-benar baru tiap kirim, jadi kartu tidak saling menimpa.
  // URL ini cuma target tap (matched-text), TIDAK ikut tampil di bawah pesan.
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const token = crypto.randomBytes(4).toString("hex");
  const base = config.social?.website ?? config.social?.github ?? "https://zavedya.id";
  return `${base}?card=${stamp}&v=${token}`;
};

// Sidik jari gambar kartu — buat memastikan tiap jenis kartu mengirim bytes yang berbeda.
export const cardFingerprint = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 12);

// Gambar kartu TANPA label "diteruskan dari channel" (label itu membuat gambar tampil seperti kartu link-preview).
// Mau tetap berlabel? config.json → features.cardChannelLabel = true.
export const imagePayload = (image, caption, mentions = []) => ({
  image,
  caption,
  mentions,
  ...(config.features?.cardChannelLabel ? {} : { contextInfo: { isForwarded: false, forwardingScore: 0, forwardedNewsletterMessageInfo: undefined } }),
});

export const cardPayload = (card, { text, mentions = [], title, body, url = cardUrl(), style = cardStyle() }) =>
  style === "preview"
    // richLink: kartu link-preview besar, satu-satunya yang tampil di WA biasa. Library mengunggah thumbnail
    // (thumbnail-link) dan menambahkan URL ke teks kalau belum ada — itu sumber URL yang nempel di bawah chat.
    ? { richLink: { text, url, title, description: body ?? "", image: card, large: true }, contextInfo: { mentionedJid: mentions } }
    : imagePayload(card, text, mentions);

/*
 * Kartu bergambar / link preview.
 *   "preview" (bawaan) → richLink: kartu link-preview BESAR (thumbnail diunggah sebagai thumbnail-link,
 *                        penerima mengunduh sampul penuh) — jalur resmi library, satu pesan. Ini yang tampil di WA biasa.
 *   "image"            → gambar biasa + caption (caption dikirim terpisah oleh wrapper).
 * `.set owner cardstyle preview|image` mengubahnya.
 */
export const cardStyle = () => (db.settings?.cardStyle === "image" ? "image" : "preview");

export const cardStyleAttempts = () => (cardStyle() === "image" ? ["image", "preview"] : ["preview", "image"]);

// Cek lingkungan: ffmpeg + filter drawtext (libfreetype) + berkas aset. Mengembalikan { ok, reason }.
export const checkCards = async () => {
  if (!fs.existsSync(path.join(CARDS, "metrics.json"))) return { ok: false, reason: "aset config/cards/metrics.json tidak ada" };
  for (const file of Object.values(FONT_FILE)) {
    if (!fs.existsSync(path.join(FONTS, file))) return { ok: false, reason: `font config/fonts/${file} tidak ada` };
  }
  try {
    for (const kind of Object.keys(LAYOUT)) if (!POSTER[kind]) cardBackground(kind); // latar digambar kode; pastikan semuanya bisa dibuat
    // Backend SVG merasterisasi sendiri (sharp) — filter drawtext ffmpeg tidak dipakai.
    if (svgRendererEnabled()) return { ok: true };
    const filters = await new Promise((resolve, reject) => {
      const proc = spawn("ffmpeg", ["-hide_banner", "-filters"], { stdio: ["ignore", "pipe", "ignore"] });
      let out = "";
      proc.stdout.on("data", (d) => (out += d));
      proc.on("error", (e) => reject(e.code === "ENOENT" ? new Error(tl("lb.cards.cards.5")) : e));
      proc.on("close", () => resolve(out));
    });
    if (!/\bdrawtext\b/.test(filters)) return { ok: false, reason: "ffmpeg tanpa filter drawtext (libfreetype) — pasang ffmpeg versi lengkap" };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
  return { ok: true };
};
