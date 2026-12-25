import fs from "node:fs";
import path from "node:path";
import { config } from "../core/config.js";
import { encodePng } from "./png.js";

/*
 * Latar kartu digambar lewat kode — TIDAK ada berkas gambar (dulu config/cards/*-bg.png ±1 MB per kartu).
 * Rasterizer kecil (anti-alias, tanpa dependensi) → PNG 1920×1080 → disimpan di tmp/cardbg/ dan dipakai ffmpeg
 * di lib/cards.js. Dibuat sekali per kartu per proses; kalau tmp dibersihkan, otomatis dibuat ulang.
 *
 *   const { file, texts } = cardBackground("welcome");   // file = path PNG, texts = teks tetap (judul, label)
 *   circleMask()                                          // path mask lingkaran untuk foto profil
 *   progressBar(w, h)                                     // Buffer PNG bar progres (level-up)
 *
 * Mau ubah tampilan? Edit LOOK (warna, cahaya) dan CARDS (panel, judul, kolom) di bawah — koordinat sama dengan LAYOUT di cards.js.
 */
const W = 1920;
const H = 1080;

/* ── kanvas & primitif ─────────────────────────────────────────────────── */
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;

export class Canvas {
  constructor(w, h, opaque = true) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
    if (opaque) for (let i = 3; i < this.d.length; i += 4) this.d[i] = 255;
  }

  // alpha-over (non-premultiplied); untuk dasar opak sama dengan lerp biasa.
  over(x, y, r, g, b, a) {
    if (a <= 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const d = this.d, i = (y * this.w + x) * 4, da = d[i + 3] / 255, oa = a + da * (1 - a);
    if (oa <= 0) return;
    const k = da * (1 - a);
    d[i] = (r * a + d[i] * k) / oa;
    d[i + 1] = (g * a + d[i + 1] * k) / oa;
    d[i + 2] = (b * a + d[i + 2] * k) / oa;
    d[i + 3] = oa * 255;
  }
}

// cover(x, y) → 0..1 ; color = [r, g, b, a?] atau fungsi (x, y, out) yang mengisi out[0..3].
export const paint = (c, [x0, y0, x1, y1], cover, color) => {
  const out = [0, 0, 0, 1];
  const fn = typeof color === "function";
  const base = fn ? null : color;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(c.h, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(c.w, Math.ceil(x1)); x++) {
      const cv = cover(x + 0.5, y + 0.5);
      if (cv <= 0) continue;
      if (fn) {
        out[3] = 1;
        color(x, y, out);
        c.over(x, y, out[0], out[1], out[2], cv * out[3]);
      } else c.over(x, y, base[0], base[1], base[2], cv * (base[3] ?? 1));
    }
  }
};

export const rrSdf = (x0, y0, x1, y1, r) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
  return (x, y) => {
    const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
    const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
    return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r;
  };
};
const pad = (b, p) => [b[0] - p, b[1] - p, b[2] + p, b[3] + p];

export const fillRR = (c, box, r, color) => {
  const sdf = rrSdf(...box, r);
  paint(c, pad(box, 1), (x, y) => clamp01(0.5 - sdf(x, y)), color);
};
// garis tepi di DALAM kotak (seperti outline PIL)
export const strokeRR = (c, box, r, sw, color) => {
  const sdf = rrSdf(...box, r);
  paint(c, pad(box, 1), (x, y) => {
    const d = sdf(x, y);
    return clamp01(0.5 - d) * clamp01(d + sw + 0.5);
  }, color);
};
export const disc = (c, cx, cy, R, color) => paint(c, [cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1], (x, y) => clamp01(R + 0.5 - Math.hypot(x - cx, y - cy)), color);
// cincin berpusat di R (lebar sw); a0..a1 (derajat) membatasi busur
export const ring = (c, cx, cy, R, sw, color, a0 = null, a1 = null) => {
  const e = R + sw;
  paint(c, [cx - e, cy - e, cx + e, cy + e], (x, y) => {
    const dx = x - cx, dy = y - cy;
    if (a0 !== null) {
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (ang < a0 || ang > a1) return 0;
    }
    return clamp01(sw / 2 + 0.5 - Math.abs(Math.hypot(dx, dy) - R));
  }, color);
};
const glowRing = (c, cx, cy, R, sigma, color) => {
  const e = R + sigma * 3;
  paint(c, [cx - e, cy - e, cx + e, cy + e], (x, y) => Math.exp(-((Math.hypot(x - cx, y - cy) - R) ** 2) / (2 * sigma * sigma)), color);
};
export const rect = (c, x0, y0, x1, y1, color) => paint(c, [x0, y0, x1 + 1, y1 + 1], () => 1, color);

const divider = (c, x0, x1, y) => {
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0), a = Math.max(150 * (1 - Math.abs(t - 0.5) * 1.5), 20);
    c.over(x, y, 170, 210, 255, a / 255);
    c.over(x, y + 1, 170, 210, 255, Math.max(a / 2, 10) / 255);
  }
};

// PRNG kecil (hasil tetap per seed) untuk barcode hias
const prng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const barcode = (c, x0, x1, seed) => {
  const rnd = prng(seed), pick = (list) => list[Math.floor(rnd() * list.length)];
  for (let x = x0; x < x1; ) {
    const w = pick([2, 2, 3, 4, 6]);
    rect(c, x, 944, x + w - 1, 984, [215, 232, 255, 0.82]);
    x += w + pick([3, 4, 5]);
  }
};

/* ── efek anime: garis fokus manga, kilau ✦, kelopak sakura ─────────────── */
// keep(x, y) = false → area itu tidak disentuh (mis. jendela gambar).
export const speedLines = (c, fx, fy, r0, color, keep = () => true) => {
  paint(c, [0, 0, c.w, c.h], (x, y) => {
    if (!keep(x, y)) return 0;
    const d = Math.hypot(x - fx, y - fy);
    if (d < r0) return 0;
    const a = (Math.atan2(y - fy, x - fx) + Math.PI) * 38, n = Math.floor(a);
    const h = (Math.imul(n + 7, 2654435761) >>> 0) / 4294967296;
    const half = 0.34 * h * clamp01((d - r0) / 500);
    return clamp01((half - Math.abs(a - n - 0.5)) * d / 38);
  }, color);
};
export const sparkle = (c, cx, cy, R, color) => {
  disc(c, cx, cy, R * 0.16, color);
  paint(c, [cx - R, cy - R, cx + R, cy + R], (x, y) => clamp01(R - (Math.sqrt(Math.abs(x - cx)) + Math.sqrt(Math.abs(y - cy))) ** 2 + 0.5), color);
};
export const petal = (c, cx, cy, R, deg, color) => {
  const k = (deg * Math.PI) / 180, cos = Math.cos(k), sin = Math.sin(k);
  paint(c, [cx - R, cy - R, cx + R, cy + R], (x, y) => {
    const u = (x - cx) * cos + (y - cy) * sin, v = (y - cy) * cos - (x - cx) * sin;
    const notch = u > R * 0.65 && Math.abs(v) < (u - R * 0.65) * 0.7;
    return notch ? 0 : clamp01((1 - Math.hypot(u / R, v / (R * 0.56))) * R * 0.6);
  }, color);
};
const SAKURA = [255, 158, 190];

/* ── latar: gradien + cahaya lembut + vinyet + cincin hias di sisi bebas ── */
const backdrop = (c, look) => {
  const [c1, c2] = look.grad;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = clamp01((x / W) * 0.6 + (y / H) * 0.4);
      let r = mix(c1[0], c2[0], t), g = mix(c1[1], c2[1], t), b = mix(c1[2], c2[2], t);
      for (const [gx, gy, gr, col, ga] of look.glows) {
        const d = Math.sqrt((x - gx) * (x - gx) + (y - gy) * (y - gy)) / gr;
        if (d >= 1) continue;
        const w = (1 - d) * (1 - d) * ga;
        r = mix(r, col[0], w); g = mix(g, col[1], w); b = mix(b, col[2], w);
      }
      const ux = (x - W / 2) / (W / 2), uy = (y - H / 2) / (H / 2), v = clamp01((Math.sqrt(ux * ux + uy * uy) - 0.55) / 0.6);
      const dark = 1 - 0.5 * v * v;
      const n = (((x * 73856093) ^ (y * 19349663)) & 255) / 255 - 0.5; // dither tipis, cegah banding
      const i = (y * W + x) * 4;
      c.d[i] = r * dark + n * 2;
      c.d[i + 1] = g * dark + n * 2;
      c.d[i + 2] = b * dark + n * 2;
    }
  }
  speedLines(c, 1560, 540, 300, [255, 255, 255, 0.11]);
  for (const [x, y, r] of [[1290, 130, 42], [1830, 250, 26], [1250, 890, 30], [1780, 940, 48], [1520, 70, 18]]) sparkle(c, x, y, r, [255, 255, 255, 0.95]);
  for (const [x, y, r, a] of [[1400, 90, 26, 30], [1700, 150, 18, 110], [1885, 620, 24, 200], [1360, 980, 30, 320], [1620, 1010, 20, 70], [40, 1030, 24, 15], [1890, 60, 30, 250]]) petal(c, x, y, r, a, [...SAKURA, 0.9]);
  if (look.deco) {
    const [dx, dy, tone] = look.deco;
    for (const [i, R] of [140, 230, 320, 410].entries()) ring(c, dx, dy, R, 2, [...tone, 0.16 - i * 0.025]);
    ring(c, dx, dy, 70, 10, [...tone, 0.2]);
    disc(c, dx, dy, 34, [...tone, 0.35]);
    for (const [ox, oy, r] of [[-300, -210, 9], [260, -250, 6], [330, 180, 11], [-230, 270, 7], [40, 340, 5]]) disc(c, dx + ox, dy + oy, r, [...tone, 0.4]);
  }
};

/* ── tampilan tiap kartu ───────────────────────────────────────────────── */
const BLUE = [110, 215, 255];
const GOLD = [255, 205, 90];
const ROSE = [255, 150, 160];
const MINT = [110, 240, 210];

const LOOK = {
  blue: { grad: [[12, 20, 52], [38, 64, 128]], glows: [[1560, 500, 640, [90, 170, 255], 0.55], [300, 980, 520, [110, 215, 255], 0.16], [1720, 110, 420, [150, 120, 255], 0.28]], deco: [1560, 540, [170, 215, 255]] },
  rose: { grad: [[40, 14, 34], [118, 40, 72]], glows: [[360, 520, 640, [255, 130, 150], 0.5], [1620, 980, 520, [255, 150, 160], 0.16], [200, 110, 420, [200, 110, 255], 0.2]], deco: [360, 540, [255, 200, 210]] },
  rp: { grad: [[22, 16, 40], [112, 74, 18]], glows: [[1560, 500, 640, [255, 200, 90], 0.5], [300, 980, 520, [255, 150, 90], 0.14], [1720, 110, 420, [255, 120, 160], 0.2]], deco: [1560, 540, [255, 225, 170]] },
  teal: { grad: [[8, 24, 44], [22, 88, 110]], glows: [[1560, 500, 640, [60, 220, 200], 0.45], [300, 980, 520, [90, 170, 255], 0.16], [1720, 110, 420, [110, 200, 255], 0.25]], deco: [1560, 540, [170, 240, 230]] },
  wideBlue: { grad: [[12, 20, 52], [34, 58, 120]], glows: [[1840, 520, 520, [90, 170, 255], 0.5], [120, 980, 480, [110, 215, 255], 0.16]], deco: null },
  wideRp: { grad: [[14, 20, 44], [90, 66, 20]], glows: [[1840, 520, 520, [255, 200, 90], 0.45], [120, 980, 480, [255, 150, 90], 0.14]], deco: null },
};

const P_LEFT = [70, 80, 1200, 1000];
export const SIDE_ART = { x: 1228, y: 360, w: 656, h: 369 };
const JP = { register: "とうろく", profile: "プロフィール", hero: "ぼうけんしゃ", result: "けっか", grid: "リスト", atm: "ぎんこう" };
const P_RIGHT = [720, 80, 1850, 1000];

// t(text, x, top, size, font?, color?) — teks tetap yang digambar ffmpeg (item sama dengan LAYOUT di cards.js)
const T = (text, left, top, max, o = {}) => ({ text, font: "bold", left, top, width: 700, max, min: max, color: "white", ...o });
const LAB = (text, left, top) => T(text, left, top, 25, { font: "medium", color: "0x8cb2e8" });

/*
 * panel: kotak kaca · glass: warna kaca · accent: warna aksen · title/badge: teks tetap
 * lines: garis bawah kolom [x, y, x2, labelTetap?] (garis di y+96) · extra: gambar tambahan khusus kartu
 */
const CARDS = {
  welcome: {
    look: "blue", panel: P_LEFT, glass: [10, 18, 48], accent: BLUE, title: "WELCOME", badge: ["NEW MEMBER", 250], seed: 11, avatar: [130, 280], box: 708,
    fields: [[490, 268, 1140], [490, 398, 1140], [490, 528, 700, "TOTAL MEMBER"], [730, 528, 1140]],
  },
  goodbye: {
    look: "rose", panel: P_RIGHT, glass: [40, 14, 34], accent: ROSE, title: "GOODBYE", badge: ["LEFT", 170], seed: 22, avatar: [780, 280], box: 708, dx: 650,
    fields: [[490, 268, 1140], [490, 398, 1140], [490, 528, 700], [730, 528, 1140]],
  },
  levelup: {
    look: "rp", panel: P_LEFT, glass: [24, 18, 40], accent: GOLD, title: "LEVEL UP!", badge: ["NEW LEVEL", 250], seed: 33, avatar: [130, 280], box: 708,
    fields: [[490, 268, 1140], [490, 398, 700], [730, 398, 1140], [490, 528, 1140, "PROGRESS"]], track: [490, 600, 650, 28],
  },
  register: {
    look: "teal", panel: P_LEFT, glass: [10, 18, 48], accent: BLUE, title: "REGISTRATION CARD", sub: "RIKKA-MD   ·   OFFICIAL MEMBER", subColor: "0x96c3ff", seed: 20260418, avatar: [130, 280],
    badge: ["VERIFIED", 220, MINT, true],
    fields: [[490, 268, 1140], [490, 398, 700], [730, 398, 1140, "GENDER"], [490, 528, 1140], [130, 708, 560, "SERIAL NUMBER"], [620, 708, 1140], [130, 828, 560], [620, 828, 1140, "LEVEL"]],
  },
  profile: {
    look: "blue", panel: P_LEFT, glass: [10, 18, 48], accent: BLUE, title: "PLAYER PROFILE", seed: 5, avatar: [130, 280], badge: ["", 200],
    fields: [[490, 268, 1140], [490, 398, 700], [730, 398, 1140, "GENDER"], [490, 528, 1140], [130, 828, 560, "LIMIT"], [620, 828, 1140, "RP"]],
    labels: [["LEVEL", 130, 708]], track: [130, 772, 1010, 26], trackKind: "plain",
  },
  hero: {
    look: "rp", panel: P_LEFT, glass: [24, 18, 40], accent: GOLD, title: "HERO STATUS", seed: 6, avatar: [130, 280], badge: ["RPG", 200],
    fields: [[490, 268, 1140], [490, 388, 640, "LEVEL"], [670, 388, 1140], [490, 770, 800, "WEAPON"], [830, 770, 1140, "ARMOR"], [130, 708, 270, "ATK"], [290, 708, 430, "DEF"], [130, 828, 270, "RP"], [290, 828, 430, "DIAMOND"]],
    labels: [["HP", 490, 508], ["STAMINA", 490, 598], ["XP", 490, 688]], tracks: [[490, 546, 650, 22], [490, 636, 650, 22], [490, 726, 650, 22]],
  },
  grid: { look: "wideBlue", panel: [70, 80, 1520, 1000], glass: [10, 18, 48], accent: BLUE, seed: 7, badge: ["", 220, null, false, 1250], barcode: [1225, 1458], divY: 220, divX: [130, 1460] },
  result: {
    look: "blue", panel: P_LEFT, glass: [10, 18, 48], accent: BLUE, seed: 8, avatar: [130, 280], plainBadge: true,
    fields: [], lines: [[490, 292, 1140]], labels: [["HP", 130, 708], ["XP", 130, 808]], tracks: [[130, 744, 300, 22], [130, 844, 300, 22]],
  },
  atm: { look: "wideRp", panel: [70, 80, 1850, 1000], glass: [14, 20, 44], accent: GOLD, title: "RIKKA ATM", seed: 9, badge: ["SECURE", 220, null, false, 1580], barcode: [1555, 1788], divX: [130, 1790], tracks: [[1130, 900, 660, 22]] },
};

// overlay = true → hanya panel/hiasan di atas kanvas TRANSPARAN (latar diganti foto acak oleh lib/cards.js).
const buildCard = (kind, overlay = false) => {
  const s = CARDS[kind], look = LOOK[s.look], dx = s.dx ?? 0, ac = s.accent, out = [];
  const c = new Canvas(W, H, !overlay);
  if (!overlay) backdrop(c, look);

  // panel kaca
  const [px0, py0, px1, py1] = s.panel;
  fillRR(c, s.panel, 56, [...s.glass, 0.7]);
  paint(c, s.panel, (() => { const sdf = rrSdf(...s.panel, 56); return (x, y) => clamp01(0.5 - sdf(x, y)) * (1 - (y - py0) / (py1 - py0)); })(), [255, 255, 255, 0.07]);
  strokeRR(c, s.panel, 56, 2, [190, 220, 255, 0.35]);
  strokeRR(c, [px0 + 8, py0 + 8, px1 - 8, py1 - 8], 48, 1, [255, 255, 255, 0.09]);
  for (let i = 0; i < 72; i++) rect(c, px0 + 34, 126 + i, px0 + 39, 126 + i, [...ac, Math.max(255 - i * 2, 60) / 255]);

  // judul + subjudul tetap
  if (s.title) {
    const o = { font: "display", width: s.badge ? 760 : 1000, min: 48 };
    out.push(T(s.title, px0 + 67, 105, 82, { ...o, color: `0x${ac.map((v) => v.toString(16).padStart(2, "0")).join("")}` }), T(s.title, px0 + 62, 100, 82, o));
  }
  // jendela gambar 16:9 di sisi bebas + teks Jepang di atasnya
  if (s.panel === P_LEFT) {
    const { x, y, w, h } = SIDE_ART;
    rect(c, x + w + 8, y + 24, x + w + 23, y + h + 23, [...ac, 1]);
    rect(c, x + 24, y + h + 8, x + w + 23, y + h + 23, [...ac, 1]);
    for (const [a0, b0, a1, b1] of [[-8, -8, w + 7, -1], [-8, h, w + 7, h + 7], [-8, 0, -1, h - 1], [w, 0, w + 7, h - 1]]) rect(c, x + a0, y + b0, x + a1, y + b1, [255, 255, 255, 1]);
    sparkle(c, x - 34, y - 34, 26, [255, 255, 255, 1]);
    out.push({ text: JP[kind], font: "jp", cx: x + w / 2, cy: 270, width: 640, max: 96, min: 48, color: "white", border: 5, borderColor: `0x${ac.map((v) => v.toString(16).padStart(2, "0")).join("")}` });
  }
  if (kind === "grid") [...JP.grid].forEach((ch, i) => out.push({ text: ch, font: "jp", cx: 1720, cy: 390 + i * 150, width: 150, max: 130, min: 130, color: "white", bias: 0.62 }));
  if (kind === "atm") [...JP.atm].forEach((ch, i) => out.push({ text: ch, font: "jp", cx: 1886, cy: 380 + i * 66, width: 60, max: 46, min: 46, color: "white" }));
  if (s.sub) out.push(T(s.sub, px0 + 64, 186, 27, { font: "medium", color: s.subColor }));

  // lencana kanan atas
  if (s.plainBadge) fillRR(c, [930, 124, 1150, 184], 30, [255, 255, 255, 0.1]), strokeRR(c, [930, 124, 1150, 184], 30, 2, [190, 220, 255, 0.59]);
  else if (s.badge) {
    const [text, bw, tone, check, right] = s.badge, col = tone ?? ac;
    const x1 = right ? right + 220 : 930 + dx + 220, box = [x1 - bw, 124, x1, 184];
    fillRR(c, box, 30, [...col, 0.22]);
    strokeRR(c, box, 30, 2, [...col, 0.82]);
    if (check) {
      const cx = box[0] + 38, cy = 154;
      disc(c, cx, cy, 14, [...col, 1]);
      for (const [x0, y0, x1b, y1b] of [[cx - 7, cy + 1, cx - 2, cy + 7], [cx - 2, cy + 7, cx + 8, cy - 6]]) {
        for (let k = 0; k <= 20; k++) disc(c, mix(x0, x1b, k / 20), mix(y0, y1b, k / 20), 2.2, [8, 40, 60, 1]);
      }
      out.push(T(text, box[0] + 62, 138, 27, { color: "0x96f5de" }));
    } else if (text) out.push({ text, font: "bold", cx: (box[0] + box[2]) / 2, cy: 154, width: bw - 24, max: 27, min: 27, color: `0x${col.map((v) => v.toString(16).padStart(2, "0")).join("")}` });
  }

  // pembatas atas
  divider(c, s.divX?.[0] ?? 130 + dx, s.divX?.[1] ?? 1140 + dx, s.divY ?? 236);

  // bingkai foto + pil status
  if (s.avatar) {
    const [ax, ay] = s.avatar, as = 300;
    glowRing(c, ax + as / 2, ay + as / 2, as / 2 + 14, 6, [...ac, 0.8]);
    ring(c, ax + as / 2, ay + as / 2, as / 2 + 9.5, 5, [...ac, 1]);
    ring(c, ax + as / 2, ay + as / 2, as / 2 + 3, 2, [255, 255, 255, 0.47]);
    fillRR(c, [ax, 618, ax + as, 674], 28, [255, 255, 255, 0.1]);
    strokeRR(c, [ax, 618, ax + as, 674], 28, 2, [190, 220, 255, 0.47]);
  }

  // kolom: garis bawah (+ label tetap bila ada)
  for (const [x, y, x2, label] of [...(s.fields ?? []).map((f) => [f[0] + dx, f[1], f[2] + dx, f[3]]), ...(s.lines ?? []).map((l) => [l[0] + dx, l[1] - 96, l[2] + dx])]) {
    rect(c, x, y + 96, x2, y + 97, [170, 205, 255, 0.27]);
    if (label) out.push(LAB(label, x, y));
  }
  for (const [label, x, y] of s.labels ?? []) out.push(LAB(label, x + dx, y));

  // jalur bar progres
  const trk = (x, y, w, h) => (fillRR(c, [x + dx, y, x + dx + w, y + h], h / 2, [255, 255, 255, 0.15]), strokeRR(c, [x + dx, y, x + dx + w, y + h], h / 2, 2, [190, 220, 255, 0.43]));
  if (s.track) trk(...s.track);
  for (const t of s.tracks ?? []) trk(...t);

  // kotak pesan bawah (welcome / goodbye / levelup)
  if (s.box) {
    fillRR(c, [130 + dx, s.box, 1140 + dx, 900], 30, [255, 255, 255, 0.08]);
    strokeRR(c, [130 + dx, s.box, 1140 + dx, 900], 30, 2, [190, 220, 255, 0.27]);
  }

  // inventory / toko: 4 chip + 12 slot
  if (kind === "grid") {
    for (let i = 0; i < 4; i++) {
      const b = [130 + i * 330, 236, 430 + i * 330, 298];
      fillRR(c, b, 28, [255, 255, 255, 0.1]);
      strokeRR(c, b, 28, 2, [190, 220, 255, 0.43]);
    }
    for (let i = 0; i < 12; i++) {
      const sx = 110 + (i % 3) * 450, sy = 330 + Math.floor(i / 3) * 150, b = [sx, sy, sx + 410, sy + 130];
      fillRR(c, b, 24, [255, 255, 255, 0.08]);
      strokeRR(c, b, 24, 2, [190, 220, 255, 0.31]);
    }
  }

  // kartu bank
  if (kind === "atm") drawBankCard(c, out);

  barcode(c, s.barcode?.[0] ?? 905 + dx, s.barcode?.[1] ?? 1138 + dx, s.seed);
  return { png: encodePng(W, H, Buffer.from(c.d.buffer)), texts: out };
};

const drawBankCard = (c, out) => {
  const CX = 130, CY = 290, CW = 900, CH = 510, box = [CX, CY, CX + CW, CY + CH], sdf = rrSdf(...box, 44);
  paint(c, box, (x, y) => clamp01(0.5 - sdf(x, y)), (x, y, o) => {
    const t = (x - CX + (y - CY)) / (CW + CH);
    o[0] = 54 + 110 * t; o[1] = 110 - 30 * t; o[2] = 236 - 20 * t;
    const e = ((x - (CX + 740)) / 360) ** 2 + ((y - (CY + 35)) / 295) ** 2; // kilau elips
    if (e < 1) { const w = 0.18 * clamp01((1 - e) * 6); o[0] = mix(o[0], 255, w); o[1] = mix(o[1], 255, w); o[2] = mix(o[2], 255, w); }
  });
  strokeRR(c, box, 44, 3, [255, 255, 255, 0.47]);
  // chip + garis chip
  fillRR(c, [CX + 60, CY + 130, CX + 170, CY + 210], 14, [255, 214, 120, 1]);
  strokeRR(c, [CX + 60, CY + 130, CX + 170, CY + 210], 14, 3, [190, 140, 40, 1]);
  for (const yy of [150, 170, 190]) rect(c, CX + 60, CY + yy, CX + 170, CY + yy + 1, [190, 140, 40, 1]);
  rect(c, CX + 115, CY + 130, CX + 116, CY + 210, [190, 140, 40, 1]);
  // contactless
  for (const R of [18, 32, 46]) ring(c, CX + 200, CY + 170, R, 4, [255, 255, 255, 0.82], -50, 50);
  // logo dua lingkaran
  disc(c, CX + CW - 140, CY + CH - 70, 50, [255, 120, 150, 0.82]);
  disc(c, CX + CW - 90, CY + CH - 70, 50, [255, 205, 90, 0.82]);
  out.push(T("RIKKA BANK", CX + 60, CY + 44, 40));
  out.push(T("CARD HOLDER", CX + 60, CY + 350, 24, { font: "medium", color: "0xe1ebff" }));
  out.push(T("MEMBER SINCE", CX + 590, CY + 350, 24, { font: "medium", color: "0xe1ebff" }));
};

/* ── welcome / goodbye / level-up ─────────────────────────────────────────
 * Karakter tampil PENUH di satu sisi (904×1080) tanpa panel di atasnya; teks di sisi lain.
 * flip = true → karakter di kiri, teks di kanan (goodbye). Koordinat sama dengan LAYOUT di cards.js. */
export const MEMBER = {
  welcome: { accent: [36, 86, 255], lines: ["WEL", "COME"], badge: "NEW MEMBER", jp: "ようこそ" },
  goodbye: { accent: [255, 52, 100], lines: ["GOOD", "BYE"], badge: "SEE YOU", jp: "さようなら" },
  levelup: { accent: [255, 138, 0], lines: ["LEVEL", "UP!"], badge: "NEW LEVEL", jp: "レベルアップ" },
};

// Kanvas 1.91:1 (pas dengan link preview besar WhatsApp).
export const MEMBER_H = 1005;
// Jendela gambar 16:9: ilustrasi utuh, tidak ada apa pun di atasnya.
export const ART = { x: 620, y: 0, w: 1300, h: 731 };

const PAPER = [243, 238, 228];
const INK = [18, 18, 22];
const hex = (rgb) => `0x${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

const buildMember = (kind) => {
  const s = MEMBER[kind], ac = s.accent;
  const c = new Canvas(W, MEMBER_H, false);
  const box = (x0, y0, x1, y1, color) => paint(c, [x0, y0, x1, y1], () => 1, color);
  box(0, 0, ART.x, ART.h, PAPER);
  box(0, ART.h, W, MEMBER_H, INK);
  box(0, ART.h, W, ART.h + 16, ac);
  box(24, 0, 116, ART.h, ac); // pita teks Jepang
  box(ART.x - 12, 0, ART.x, ART.h, INK);
  const free = (x, y) => x < ART.x - 12 || y > ART.h + 16;
  speedLines(c, ART.x + ART.w / 2, ART.h / 2, 760, [...ac, 0.3], free);
  // balon komik untuk ucapan
  fillRR(c, [134, 594, 604, 718], 34, INK);
  fillRR(c, [139, 599, 599, 713], 29, [255, 255, 255]);
  paint(c, [590, 640, 608, 690], (x, y) => clamp01(20 * (1 - (x - 596) / 12) - Math.abs(y - 664) + 0.5), INK);
  // halftone: titik makin kecil ke arah bawah
  // barcode hias
  const rnd = prng(kind.length * 97);
  for (let y = 778; y < 975; ) {
    const h = 2 + Math.floor(rnd() * 6);
    box(30, y, 108, y + h, PAPER);
    y += h + 3 + Math.floor(rnd() * 4);
  }
  ring(c, 250, 877, 106, 10, [...ac, 1]);
  for (const [x, y, r, col] of [[578, 52, 38, ac], [556, 112, 18, INK], [590, 330, 26, ac], [356, 782, 30, [255, 255, 255]], [1318, 790, 24, [255, 255, 255]], [1892, 968, 30, ac]]) sparkle(c, x, y, r, [...col, 1]);
  for (const [x, y, r, a] of [[545, 215, 24, 25], [160, 752, 20, 140], [1280, 955, 28, 300], [1395, 765, 17, 60], [1870, 778, 26, 200]]) petal(c, x, y, r, a, [...SAKURA, 1]);
  box(1360, 778, 1366, 976, ac);

  const big = (text, top, o) => ({ text, font: "display", left: 144, top, width: 450, max: 290, min: 120, ...o });
  const jpStep = Math.min(104, 620 / [...s.jp].length);
  return {
    png: encodePng(W, MEMBER_H, Buffer.from(c.d.buffer)),
    texts: [
      big(s.lines[0], 38, { color: hex(INK) }),
      // baris kedua: huruf outline
      big(s.lines[1], 318, { color: hex(PAPER), border: 7, borderColor: hex(ac) }),
      { text: s.badge, font: "bold", left: 162, top: 612, width: 230, max: 36, min: 24, color: hex(INK) },
      ...[...s.jp].map((ch, i) => ({ text: ch, font: "jp", cx: 70, cy: 80 + i * jpStep, width: 90, max: 68, min: 68, color: "white", bias: 0.62 })),
    ],
  };
};

export const memberOverlay = (kind) => ensure(`${kind}-member-v8.png`, () => buildMember(kind));

/* ── cache & API ───────────────────────────────────────────────────────── */
const DIR = path.join(config.paths.tmp, "cardbg");
const cache = new Map();

export const ensure = (name, make) => {
  fs.mkdirSync(DIR, { recursive: true });
  const file = path.join(DIR, name);
  let entry = cache.get(name);
  if (!entry) cache.set(name, (entry = make()));
  if (!fs.existsSync(file)) fs.writeFileSync(file, entry.png);
  return { file, ...entry };
};

export const cardBackground = (kind) => {
  if (!CARDS[kind]) throw new Error(`Unknown card background: ${kind}`);
  const { file, texts: items } = ensure(`${kind}-v8.png`, () => buildCard(kind));
  return { file, texts: items };
};

// Panel kartu saja (PNG transparan) — ditumpuk di atas gambar acak assets/thumbnail.
export const cardOverlay = (kind) => {
  if (!CARDS[kind]) throw new Error(`Unknown card background: ${kind}`);
  const { file, texts: items } = ensure(`${kind}-overlay-v8.png`, () => buildCard(kind, true));
  return { file, texts: items };
};

// Mask lingkaran (putih = tampil) untuk foto profil; di-scale ffmpeg ke ukuran foto.
export const circleMask = () =>
  ensure("mask-circle.png", () => {
    const S = 300, c = new Canvas(S, S);
    disc(c, S / 2, S / 2, S / 2, [255, 255, 255, 1]);
    return { png: encodePng(S, S, Buffer.from(c.d.buffer)) };
  }).file;

// Bar progres level-up: pil emas berwarna gradien, lebar w × tinggi h.
export const progressBar = (w, h) => {
  const c = new Canvas(w, h, false), box = [0, 0, w, h];
  fillRR(c, box, h / 2, (x, y, o) => {
    const t = y / h;
    o[0] = 255; o[1] = mix(226, 176, t); o[2] = mix(128, 64, t);
  });
  return encodePng(w, h, Buffer.from(c.d.buffer));
};
