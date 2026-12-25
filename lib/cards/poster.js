/*
 * lib/cards/poster.js — tema "majalah anime" untuk register, profile, hero, result, inventory, leaderboard, ATM.
 * Kanvas 1920×1005. Daftar bank: lib/rpg/bank.js (nama dipakai dalam game; desain kartu buatan sendiri, tanpa logo, bertanda SIMULASI).
 */
import { t } from "../i18n/i18n.js";
import fs from "node:fs";
import path from "node:path";
import { config } from "../core/config.js";
import { encodePng } from "./png.js";
import { BANKS } from "../rpg/bank.js";
import { Canvas, clamp01, disc, ensure, fillRR, paint, petal, rect, ring, rrSdf, speedLines, sparkle, strokeRR, MEMBER_H } from "./cardbg.js";

const W = 1920;
const PAPER = [243, 238, 228], INK = [18, 18, 22], WHITE = [255, 255, 255], SAKURA = [255, 158, 190], GOLD = [255, 200, 80];
const ink = "0x121216", grey = "0x6a6a76", soft = "0xaaaab4";
const hex = (c) => `0x${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

export { BANKS };
export const bankKey = (v) => (BANKS[String(v ?? "").toLowerCase()] ? String(v).toLowerCase() : "bri");

const DATA_ART = { x: 1110, y: 0, w: 810, h: 456 };
export const POSTER = {
  register: { accent: [0, 164, 140], jp: "とうろく", art: DATA_ART, title: "REGISTERED" },
  profile: { accent: [36, 86, 255], jp: "プロフィール", art: DATA_ART, title: "PROFILE" },
  hero: { accent: [255, 138, 0], jp: "ぼうけんしゃ", art: DATA_ART, title: "HERO STATUS" },
  result: { accent: [120, 80, 230], jp: "けっか", art: DATA_ART },
  grid: { accent: [36, 86, 255], jp: "リスト" },
  leaderboard: { accent: [240, 160, 0], jp: "ランキング" },
  atm: { accent: [0, 128, 140], jp: "ぎんこう" },
  ktp: { accent: [206, 62, 128], jp: "とうろく", title: "KARTU TANDA PEMAIN" },
  kk: { accent: [112, 78, 200], jp: "リスト", title: "KARTU KELUARGA · GAME" },
};

/* ── hiasan ─────────────────────────────────────────────────────────────── */
const box = (c, x0, y0, x1, y1, color) => paint(c, [x0, y0, x1, y1], () => 1, color);
const panel = (c, b, ac, fill = WHITE, r = 22) => {
  fillRR(c, [b[0] + 10, b[1] + 10, b[2] + 10, b[3] + 10], r, [...ac, 1]);
  fillRR(c, b, r, INK);
  fillRR(c, [b[0] + 4, b[1] + 4, b[2] - 4, b[3] - 4], r - 4, fill);
};
const track = (c, x, y, w) => fillRR(c, [x, y, x + w, y + 22], 11, [128, 128, 140, 0.35]);

const base = (c, ac, hole) => {
  const keep = hole ? (x, y) => !(x > hole.x && x < hole.x + hole.w && y < hole.y + hole.h) : () => true;
  paint(c, [0, 0, W, MEMBER_H], (x, y) => (keep(x, y) ? 1 : 0), PAPER);
  speedLines(c, 1500, 250, 520, [...ac, 0.22], keep);
  box(c, 24, 0, 116, MEMBER_H, ac);
  box(c, 122, 0, 130, MEMBER_H, INK);
};

const draw = {
  data: (c, kind, s) => {
    const A = s.art, ac = s.accent;
    base(c, ac, A);
    box(c, A.x - 12, 0, A.x, A.h, INK);
    box(c, A.x - 12, A.h, W, MEMBER_H, INK);
    box(c, A.x - 12, A.h, W, A.h + 14, ac);
    ring(c, 270, 340, 118, 10, [...ac, 1]);
    if (kind === "register") for (const y of [590, 730, 870]) box(c, 160, y, 1040, y + 3, [...INK, 0.18]);
    if (kind === "hero") for (const y of [530, 630, 730]) track(c, 160, y, 880);
    if (kind === "result") { track(c, 1140, 710, 730); track(c, 1140, 830, 730); }
  },
  profile: (c, kind, s) => {
    const A = s.art, ac = s.accent;
    base(c, ac, A);
    box(c, A.x - 12, 0, A.x, A.h, INK);
    box(c, A.x - 12, A.h, W, MEMBER_H, INK);
    box(c, A.x - 12, A.h, W, A.h + 14, ac);
    disc(c, 305, 355, 154, [...INK, 1]);
    ring(c, 305, 355, 143, 12, [...ac, 1]);
    fillRR(c, [490, 385, 860, 449], 32, [...ac, 1]);
    panel(c, [160, 538, 1062, 706], ac);
    for (const x of [380, 620]) box(c, x, 566, x + 2, 678, [...INK, 0.14]);
    panel(c, [160, 738, 1062, 950], ac);
    track(c, 195, 880, 832);
    for (const [x0, x1] of [[1140, 1490], [1520, 1870]]) fillRR(c, [x0, 745, x1, 885], 20, [...WHITE, 0.08]);
    box(c, 1140, 920, 1870, 922, [...WHITE, 0.16]);
  },
  grid: (c, kind, s) => {
    base(c, s.accent);
    for (let i = 0; i < 4; i++) fillRR(c, [160 + i * 438, 214, 580 + i * 438, 280], 33, INK);
    for (let i = 0; i < 12; i++) {
      const x = 160 + (i % 3) * 584, y = 308 + Math.floor(i / 3) * 170;
      panel(c, [x, y, x + 560, y + 150], s.accent);
    }
  },
  atm: (c, kind, s, bank) => {
    const ac = bank.accent;
    base(c, ac);
    box(c, 1140, 0, W, MEMBER_H, INK);
    box(c, 1140, 0, 1156, MEMBER_H, ac);
    for (const y of [200, 350, 500, 650]) box(c, 1200, y + 140, 1870, y + 142, [...WHITE, 0.14]);
    track(c, 1200, 940, 670);
    const X = 170, Y = 250, CW = 930, CH = 586, b = [X, Y, X + CW, Y + CH], sdf = rrSdf(...b, 40);
    const inside = (x, y) => clamp01(0.5 - sdf(x, y));
    fillRR(c, [X + 16, Y + 20, X + CW + 16, Y + CH + 20], 40, [0, 0, 0, 0.3]);
    paint(c, b, inside, (x, y, o) => {
      const k = clamp01((x - X) / CW * 0.65 + (y - Y) / CH * 0.35);
      for (let i = 0; i < 3; i++) o[i] = bank.c1[i] + (bank.c2[i] - bank.c1[i]) * k;
    });
    const motif = {
      kawung: (x, y) => (Math.abs(Math.hypot((x % 110) - 55, (y % 110) - 55) - 52) < 3 ? 1 : 0),
      ombak: (x, y) => ((y + Math.sin(x / 55) * 22) % 46 < 5 ? 1 : 0),
      gunung: (x, y) => (y > Y + 330 + Math.abs(((x - X) % 420) - 210) * 0.9 ? 1 : 0),
      sinar: (x, y) => (Math.floor(Math.atan2(y - Y - CH, x - X - CW) * 22) % 2 ? 1 : 0),
      sisik: (x, y) => { const r = Math.floor(y / 34); return Math.abs(Math.hypot(((x + (r % 2) * 34) % 68) - 34, y % 34) - 32) < 2.5 ? 1 : 0; },
      garis: (x, y) => ((x + y) % 74 < 14 ? 1 : 0),
      lengkung: (x, y) => (Math.hypot(x - X - CW, y - Y + 120) % 64 < 9 ? 1 : 0),
      titik: (x, y) => (Math.hypot((x % 34) - 17, (y % 34) - 17) < 4.5 ? 1 : 0),
      permata: (x, y) => (Math.abs(Math.abs((x % 120) - 60) + Math.abs((y % 120) - 60) - 58) < 3 ? 1 : 0),
    }[bank.motif];
    paint(c, b, (x, y) => inside(x, y) * motif(x, y) * clamp01((x - X - 200) / 500), [...WHITE, 0.16]);
    // emblem, chip, contactless
    paint(c, b, (x, y) => inside(x, y) * clamp01(1 - Math.abs((x - X) - (y - Y) * 0.8 - 380) / 170), [...WHITE, 0.1]);
    disc(c, X + 98, Y + 80, 30, [...WHITE, 0.92]);
    ring(c, X + 98, Y + 80, 18, 7, [...bank.accent, 1]);
    fillRR(c, [X + 690, Y + 150, X + 890, Y + 196], 23, [0, 0, 0, 0.35]);
    fillRR(c, [X + 70, Y + 170, X + 200, Y + 266], 16, [232, 196, 104, 1]);
    for (const yy of [202, 234]) box(c, X + 70, Y + yy, X + 200, Y + yy + 3, [150, 110, 40, 1]);
    for (const xx of [112, 156]) box(c, X + xx, Y + 170, X + xx + 3, Y + 266, [150, 110, 40, 1]);
    for (const R of [18, 34, 50]) ring(c, X + 232, Y + 218, R, 5, [...WHITE, 0.85], -48, 48);
  },
  ktp: (c, kind, s) => {
    base(c, s.accent);
    const b = [180, 210, 1800, 930];
    fillRR(c, [b[0] + 18, b[1] + 22, b[2] + 18, b[3] + 22], 46, [0, 0, 0, 0.25]);
    panel(c, b, s.accent, [255, 244, 249], 46);
    box(c, 210, 236, 1770, 336, s.accent);
    fillRR(c, [232, 376, 612, 836], 28, INK);
    fillRR(c, [242, 386, 602, 826], 22, [...s.accent, 0.3]);
    for (let y = 468; y <= 828; y += 60) box(c, 660, y, 1750, y + 2, [...s.accent, 0.3]);
    ring(c, 1630, 790, 82, 8, [...s.accent, 0.35]);
    ring(c, 1630, 790, 60, 3, [...s.accent, 0.35]);
  },
  kk: (c, kind, s) => {
    base(c, s.accent);
    const b = [170, 205, 1860, 975];
    panel(c, b, s.accent, [248, 245, 255], 30);
    box(c, 200, 385, 1830, 452, INK);
    for (let i = 0; i < 8; i++) box(c, 200, 452 + i * 60, 1830, 452 + i * 60 + 58, [...s.accent, i % 2 ? 0.05 : 0.13]);
  },
};

export const posterOverlay = (kind, variant) => {
  const s = POSTER[kind], bank = kind === "atm" ? BANKS[bankKey(variant)] : null, ac = bank?.accent ?? s.accent;
  if (kind === "leaderboard") return { file: path.join(config.paths.assets, "cards", "leaderboard-3d.png"), texts: [] };
  return ensure(`${kind}-${bank ? bankKey(variant) : "poster"}-v${kind === "profile" ? 12 : 11}.png`, () => {
    const c = new Canvas(W, MEMBER_H, false);
    (draw[kind] ?? draw.data)(c, kind, s, bank);
    for (const [x, y, r, col] of s.art ? [[1040, 60, 36, ac], [1000, 122, 18, INK], [150, 975, 20, ac]] : [[150, 975, 20, ac]]) sparkle(c, x, y, r, [...col, 1]);
    for (const [x, y, r, a] of [[900, 40, 24, 30], [1085, 190, 20, 130], [140, 200, 18, 280]]) petal(c, x, y, r, a, [...SAKURA, 1]);
    const chars = [...s.jp], step = Math.min(120, 900 / chars.length);
    const texts = chars.map((ch, i) => ({ text: ch, font: "jp", cx: 70, cy: 90 + i * step, width: 90, max: 68, min: 68, color: "white" }));
    const head = bank?.name ?? s.title;
    if (head) texts.push(
      { text: head, font: "display", left: 167, top: 45, width: 900, max: 136, min: 60, color: hex(ac) },
      { text: head, font: "display", left: 160, top: 38, width: 900, max: 136, min: 60, color: ink },
    );
    if (bank) {
      const on = { color: "white" };
      texts.push(
        { text: bank.name, font: "display", left: 330, top: 300, width: 500, max: 62, min: 36, ...on },
        { text: "DEBIT", font: "bold", cx: 1000, cy: 322, width: 160, max: 38, min: 24, ...on },
        { text: "VALID THRU", font: "medium", left: 800, top: 690, width: 180, max: 24, min: 18, ...on },
        { text: "RPG PAY", font: "display", cx: 1000, cy: 800, width: 170, max: 54, min: 30, ...on },
        { text: "SIMULASI GAME", font: "bold", cx: 960, cy: 423, width: 180, max: 22, min: 14, ...on },
        { text: "KARTU GAME · BUKAN KARTU BANK ASLI", font: "medium", left: 240, top: 796, width: 620, max: 22, min: 16, color: "white", alpha: 0.85 },
      );
    }
    return { png: encodePng(W, MEMBER_H, Buffer.from(c.d.buffer)), texts };
  });
};

/* ── tata letak teks ────────────────────────────────────────────────────── */
const T = (text, left, cy, width, max, color = ink, font = "bold") => ({ text, font, left, cy, width, max, min: Math.round(max * 0.5), color });
const C = (text, cx, cy, width, max, color = ink, font = "bold") => ({ text, font, cx, cy, width, max, min: Math.round(max * 0.5), color });
const F = (label, value, x, y, w, color = ink, size = 52) => [T(label, x, y, w, 26, color === "white" ? soft : grey, "medium"), T(value, x, y + Math.max(54, Math.round(size * 0.8)), w, size, color)];
const bar = (x, y, w, r, color) => ({ x, y, w: w * Math.min(1, r ?? 0), h: 22, color });
const who = (d, sub, accent) => [T(d.name, 420, 300, 620, 88), T(sub, 422, 395, 620, 42, accent)];
const AV = { x: 160, y: 230, s: 220, mask: true };
const lbl = (k) => t(`card.lbl.${k}`);
const slot = (i) => ({ x: 160 + (i % 3) * 584, y: 308 + Math.floor(i / 3) * 170 });
// [x tengah, tepi atas podium, lebar teks, diameter foto] — samakan dengan BLOCKS di build-3d.py
const POD = [[960, 440, 420, 220], [450, 500, 390, 190], [1470, 530, 390, 180]];
const FLOOR = 672;
const row = (i) => ({ x: i < 4 ? 80 : 990, y: 696 + (i % 4) * 76 });

export const POSTER_LAYOUT = {
  register: {
    avatar: AV,
    texts: (d) => [
      ...who(d, d.status, "0x00806c"),
      ...F(lbl("age"), t("card.years", { n: d.age }), 160, 500, 300), ...F("GENDER", d.gender, 560, 500, 450),
      ...F(lbl("whatsapp"), `+${d.number}`, 160, 640, 800),
      ...F("LEVEL", `${d.level}${d.rank ? `  ·  ${d.rank}` : ""}`, 160, 780, 850),
      ...F("SERIAL NUMBER", d.sn, 1150, 520, 700, "white", 60),
      ...F(lbl("cardNo"), `No. ${d.no}`, 1150, 670, 700, "white", 80),
      ...F(lbl("registered"), d.date, 1150, 840, 700, "white", 48),
    ],
  },
  profile: {
    avatar: { x: 175, y: 225, s: 260, mask: true },
    texts: (d) => [
      T(d.name, 490, 312, 575, 92),
      C(d.status, 675, 420, 330, 36, "white"),
      ...F(lbl("age"), t("card.years", { n: d.age }), 195, 590, 165, ink, 40),
      ...F("GENDER", d.gender, 410, 590, 190, ink, 40),
      ...F(lbl("whatsapp"), `+${d.number}`, 650, 590, 385, ink, 40),
      T("EXP", 195, 788, 200, 30, grey, "medium"),
      T(`${d.exp} / ${d.need}`, 195, 838, 600, 52),
      C(`${Math.floor(clamp01(d.ratio || 0) * 100)}%`, 945, 828, 170, 66, "0x2456ff", "display"),
      C("LEVEL", 1505, 500, 300, 30, soft),
      C(String(d.level), 1505, 622, 700, 150, "white", "display"),
      C(d.rank || " ", 1505, 715, 700, 40, "0x7da0ff"),
      ...F("LIMIT", String(d.limit), 1165, 782, 300, "white", 48),
      ...F("RP", `Rp${Number(d.rp).toLocaleString("id-ID")}`, 1545, 782, 300, "0xffd566", 48),
      T(`SN ${String(d.sn).replace(/^SN[- ]?/i, "")}`, 1140, 960, 470, 32, "white", "medium"),
      T(`No. ${d.no}`, 1640, 960, 230, 32, soft, "medium"),
    ],
    boxes: (d) => [bar(195, 880, 832, Math.max(0, d.ratio || 0), "0x2456ff")],
  },
  hero: {
    avatar: AV,
    texts: (d) => [
      ...who(d, `Lv ${d.lvl}  ·  ${d.title}`, "0xd96f00"),
      T(`HP  ${d.hpText}`, 160, 503, 880, 34), T(`STAMINA  ${d.stText}`, 160, 603, 880, 34), T(`XP  ${d.xpText}`, 160, 703, 880, 34),
      ...F("WEAPON", d.weapon, 160, 820, 420, ink, 46), ...F("ARMOR", d.armor, 620, 820, 420, ink, 46),
      ...F("ATK", String(d.atk), 1150, 510, 320, "white", 110), ...F("DEF", String(d.def), 1530, 510, 320, "white", 110),
      ...F("RP", d.rp, 1150, 730, 340, "0xffd566", 66), ...F("DIAMOND", String(d.diamond), 1530, 730, 320, "0x7fe6ff", 66),
      T(d.footer, 1150, 955, 730, 30, soft, "medium"),
    ],
    boxes: (d) => [bar(160, 530, 880, d.hpR, "0xff4668"), bar(160, 630, 880, d.stR, "0x2eb86a"), bar(160, 730, 880, d.xpR, "0xff8a00")],
  },
  result: {
    avatar: { x: 160, y: 230, s: 220, mask: true },
    texts: (d) => [
      { text: d.title, font: "display", left: 160, top: 38, width: 890, max: 136, min: 60, color: ink },
      T(d.name, 420, 300, 620, 66), T(d.subtitle, 422, 382, 620, 34, grey, "medium"),
      ...d.rows.slice(0, 6).flatMap((r, i) => [T(r.text, 262, 498 + i * 86 - (r.sub ? 0 : -14), 780, 40), ...(r.sub ? [T(r.sub, 262, 538 + i * 86, 780, 27, grey, "medium")] : [])]),
      C(d.badge, 1505, 566, 720, 120, "white", "display"), C(d.pill, 1505, 652, 500, 38, "0xbfaaff"),
      T(`HP  ${d.hpText}`, 1140, 686, 730, 32, "white"), T(`XP  ${d.xpText}`, 1140, 806, 730, 32, "white"),
      T(d.footer, 1140, 940, 730, 32, soft, "medium"),
    ],
    icons: (d) => d.rows.slice(0, 6).map((r, i) => ({ name: r.icon, x: 162, y: 478 + i * 86, s: 74 })),
    boxes: (d) => [bar(1140, 710, 730, d.hpR, "0xff4668"), bar(1140, 830, 730, d.xpR, "0xffc94d")],
  },
  grid: {
    texts: (d) => [
      { text: d.title, font: "display", left: 160, top: 28, width: 1300, max: 120, min: 56, color: ink },
      T(d.subtitle, 162, 186, 1300, 30, grey, "medium"), C(d.badge, 1760, 100, 240, 60, ink, "display"),
      ...d.chips.map((s, i) => C(s, 370 + i * 438, 247, 380, 34, "white")),
      ...d.items.flatMap((it, i) => { const { x, y } = slot(i); return [T(it.name, x + 145, y + 42, 395, 38), T(it.l2, x + 145, y + 85, 395, 27, grey, "medium"), T(it.l3, x + 145, y + 120, 395, 32, "0x2456ff")]; }),
      ...(d.items.length ? [] : [C(d.empty ?? t("card.empty"), 1020, 640, 1000, 60, grey)]),
    ],
    icons: (d) => d.items.flatMap((it, i) => (it.avatar !== undefined ? [] : [{ name: it.icon, x: slot(i).x + 24, y: slot(i).y + 25, s: 100 }])),
    boxes: (d) => d.items.map((it, i) => ({ x: slot(i).x + 6, y: slot(i).y + 22, w: 10, h: 106, color: it.color })),
  },
  // Panggung 3D: assets/cards/leaderboard-3d.png (scripts/assets/build-3d.py) — koordinat POD mengikuti gambar itu.
  leaderboard: {
    texts: (d) => [
      { text: d.title, font: "display", left: 70, top: 34, width: 1000, max: 112, min: 52, color: "white", border: 3 },
      C(d.chips?.[2] ?? "", 1650, 78, 440, 44, "0xffd566"), C(d.chips?.[1] ?? "", 1650, 134, 440, 30, soft, "medium"),
      ...d.items.slice(0, 3).flatMap((it, i) => { const [cx, top, w] = POD[i]; return [
        C(it.rawName ?? it.name, cx, top + 72, w, 44, "white"), C(it.l3, cx, top + 111, w, 32, "0xffd566"), ...(FLOOR - top > 150 ? [C(it.l2, cx, top + 143, w, 22, soft, "medium")] : [])]; }),
      ...d.items.slice(3, 10).flatMap((it, i) => { const { x, y } = row(i); return [C(String(i + 4), x + 40, y + 34, 60, 44, "0xffc857", "display"), T(it.rawName ?? it.name, x + 160, y + 34, 320, 34, "white"), T(it.l3, x + 555, y + 34, 280, 30, "0xffd566")]; }),
    ],
    boxes: (d) => d.items.slice(3, 10).map((_, i) => ({ ...row(i), w: 850, h: 68, color: "0xffffff", alpha: 0.09 })),
    avatars: (d) => d.items.slice(0, 10).map((it, i) => {
      const pos = i < 3 ? { x: POD[i][0] - POD[i][3] / 2, y: POD[i][1] - POD[i][3] - 14, s: POD[i][3] } : { x: row(i - 3).x + 82, y: row(i - 3).y + 4, s: 60 };
      return { buf: it.avatar, name: it.rawName ?? it.name, ...pos, mask: true };
    }),
    // medali 3D di samping foto juara + ikon 3D kategori (koin, permata, pedang, …)
    icons: (d) => [
      ...d.items.slice(0, 3).map((_, i) => { const [cx, top, , a] = POD[i], size = Math.round(a / 0.8); return { name: `ring${i + 1}`, x: Math.round(cx - size / 2), y: Math.round(top - a / 2 - 14 - size / 2), s: size }; }),
      ...d.items.slice(0, 3).map((_, i) => ({ name: `medal${i + 1}`, x: POD[i][0] + POD[i][3] / 2 - 46, y: POD[i][1] - 138, s: 124 })),
      { name: d.items[0]?.icon ?? "star", x: 1150, y: 14, s: 170 },
      ...d.items.slice(3, 10).map((it, i) => ({ name: it.icon ?? "star", x: row(i).x + 488, y: row(i).y + 4, s: 60 })),
    ],
  },
  ktp: {
    avatar: { x: 252, y: 436, s: 340, mask: true },
    texts: (d) => [
      T("RIKKA CITY · DOKUMEN DALAM GAME", 240, 287, 1000, 40, "white"), C("BUKAN KTP ASLI", 1570, 287, 360, 36, "white"),
      T("NOMOR PEMAIN", 660, 376, 300, 24, grey, "medium"), T(d.no, 900, 376, 700, 46, "0xb02a68"),
      ...[["Nama", d.name], ["Tempat/Tgl Lahir", d.ttl], ["Jenis Kelamin", d.gender], ["Golongan Darah", d.goldar], ["Alamat (game)", d.alamat], ["Status", d.status], ["Pekerjaan", d.kerja]]
        .flatMap(([l, v], i) => [T(l, 660, 442 + i * 60, 300, 28, grey, "medium"), T(String(v), 990, 442 + i * 60, i > 4 ? 530 : 750, 36)]),
      C(`Terbit ${d.terbit}`, 422, 870, 360, 28, grey, "medium"),
      C("SIMULASI", 1630, 790, 120, 26, "0xb02a68"),
      T("Kartu permainan bot — tidak berlaku sebagai identitas.", 660, 880, 800, 26, grey, "medium"),
    ],
  },
  kk: {
    texts: (d) => [
      T("Kepala Keluarga", 220, 250, 300, 26, grey, "medium"), T(d.name, 220, 292, 660, 48),
      T("Nomor KK (game)", 960, 250, 300, 26, grey, "medium"), T(d.no, 960, 292, 700, 48, "0x704ec8"),
      T(`Alamat: ${d.alamat}  ·  Terbit ${d.terbit}`, 220, 352, 1580, 28, grey, "medium"),
      T("No", 225, 419, 60, 28, "white"), T("Nama Lengkap", 310, 419, 500, 28, "white"), T("Hubungan", 860, 419, 320, 28, "white"), T("Nomor Pemain", 1260, 419, 500, 28, "white"),
      ...d.members.slice(0, 8).flatMap((m, i) => { const y = 481 + i * 60; return [T(String(i + 1), 230, y, 60, 30), T(m.nama, 310, y, 520, 32), T(m.hub, 860, y, 360, 30, grey, "medium"), T(m.no, 1260, y, 520, 30)]; }),
      C("SIMULASI GAME · BUKAN DOKUMEN KEPENDUDUKAN ASLI", 1015, 952, 1500, 24, "0x704ec8"),
    ],
  },
  atm: {
    texts: (d) => [
      { text: d.number, font: "bold", left: 240, cy: 600, width: 800, max: 70, min: 40, border: 2 },
      T(d.name, 240, 714, 500, 44, "white"), T(d.since, 800, 744, 200, 42, "white"),
      T(d.rek ? `No. Rek ${d.rek}` : " ", 240, 766, 500, 28, "white", "medium"),
      ...F(lbl("bankBalance"), d.balance, 1200, 60, 670, "0xffd566", 72),
      ...F(lbl("wallet"), d.wallet, 1200, 230, 670, "white"), ...F(lbl("totalAssets"), d.total, 1200, 380, 670, "white"),
      ...F(lbl("dailyInterest"), d.interest, 1200, 530, 670, "0x9be7a8", 44), ...F(lbl("bankLimit"), d.limit, 1200, 840, 670, "white", 40),
      T(d.note, 170, 920, 930, 30, grey, "medium"),
    ],
    boxes: (d) => [bar(1200, 940, 670, d.ratio, "0xffc94d")],
  },
};
