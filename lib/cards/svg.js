/*
 * lib/cards/svg.js — backend render SVG untuk SEMUA kartu (welcome, goodbye, levelup, profile, hero,
 * atm, result, grid/inventory/toko/leaderboard, register).
 *
 * Cara kerja:
 *   1. Latar tetap dari lib/cardbg.js (PNG 1920×1080) — atau foto acak assets/thumbnail + panel overlay.
 *   2. Semua isi (teks, avatar, ikon, bar, kotak warna) digambar sebagai elemen SVG.
 *   3. SVG dirasterisasi pakai sharp (librsvg), ditumpuk di atas latar, keluar JPEG 1280×720.
 *
 * Kenapa SVG: ubah tampilan = ubah satu elemen/atribut di sini (atau ganti latar), tanpa filter
 * ffmpeg drawtext yang kaku. Font: Poppins harus terdaftar di fontconfig
 * (`cp assets/fonts/*.ttf ~/.fonts && fc-cache -f`) — kalau tidak ada, librsvg jatuh ke font sistem.
 *
 * Aktifkan dengan config.features.cardRenderer = "svg" (atau env CARD_RENDERER=svg).
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "../core/config.js";
import { randomCardArt, sniff } from "../core/utils.js";
import { cardBackground, cardOverlay } from "./cardbg.js";
import { fit, placeholderColor, sanitize } from "./cards.js";

const W = 1920; // kanvas (sama dengan lib/cardbg.js dan LAYOUT di cards.js)
const H = 1080;
const OUT_W = 1280;
const OUT_H = 720;
const FONT = "Poppins";
const WEIGHT = { bold: 700, medium: 500 };

let sharpPromise;
const loadSharp = () => (sharpPromise ??= import("sharp").then((m) => m.default ?? m).catch(() => null));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// "0xRRGGBB" (format LAYOUT) atau "#rrggbb" / nama warna CSS.
const color = (c, fallback = "#ffffff") => {
  if (!c) return fallback;
  return typeof c === "string" && /^0x[0-9a-f]{6}$/i.test(c) ? `#${c.slice(2)}` : c;
};

const dataUri = (buf) => `data:${sniff(buf).mime};base64,${buf.toString("base64")}`;

const readImage = (file) => {
  try {
    return fs.readFileSync(file);
  } catch {
    return null;
  }
};

// Baseline teks SVG: untuk item `cy` (tengah vertikal) ≈ cy + 0.34em, untuk item `top` (atas) ≈ top + 0.78em.
const baseline = (item, size) => (item.top !== undefined ? item.top + size * 0.78 : item.cy + size * 0.34);

const textEl = (item) => {
  const clean = sanitize(item.text, item.font);
  if (!clean) return "";
  const { text, size } = fit(clean, item.font, item.width ?? 700, item.max ?? 32, item.min ?? 14);
  const x = item.left ?? item.cx;
  const y = baseline(item, size);
  const anchor = item.left !== undefined ? "start" : "middle";
  const weight = WEIGHT[item.font] ?? 500;
  const fill = color(item.color);
  const opacity = item.alpha ? ` fill-opacity="${item.alpha}"` : "";
  const stroke = item.border ? ` stroke="rgba(0,0,0,0.4)" stroke-width="${item.border * 2}" paint-order="stroke"` : "";
  return `<text x="${x}" y="${y.toFixed(1)}" font-family="${FONT}" font-weight="${weight}" font-size="${size}" text-anchor="${anchor}" fill="${fill}"${opacity}${stroke}>${esc(text)}</text>`;
};

// Foto profil bulat; tanpa foto → lingkaran warna + huruf awal (sama seperti jalur ffmpeg).
const avatarEl = (av, index, name, label = "") => {
  const cx = av.x + av.s / 2;
  const cy = av.y + av.s / 2;
  const clip = `<clipPath id="av${index}"><circle cx="${cx}" cy="${cy}" r="${av.s / 2}"/></clipPath>`;
  const img = av.buf?.length
    ? `<image href="${dataUri(av.buf)}" x="${av.x}" y="${av.y}" width="${av.s}" height="${av.s}" preserveAspectRatio="xMidYMid slice" clip-path="url(#av${index})"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${av.s / 2}" fill="${color(placeholderColor(name))}"/>`;
  const initial = av.buf?.length
    ? ""
    : textEl({ text: ([...name].find((ch) => /[\p{L}\p{N}]/u.test(ch)) ?? "?").toUpperCase(), font: "bold", cx, cy, width: av.s, max: Math.round(av.s * 0.5), min: Math.round(av.s * 0.5), color: "white" });
  return { clip, body: img + initial + label };
};

const buildSvg = ({ layout, data, bgTexts }) => {
  const defs = [];
  const body = [];

  // avatar utama
  if (layout.avatar) {
    const av = { ...layout.avatar, buf: data.avatar };
    const { clip, body: el } = avatarEl(av, 0, data.name);
    defs.push(clip);
    body.push(el);
  }

  // avatar per item (leaderboard)
  for (const [i, av] of (layout.avatars?.(data) ?? []).entries()) {
    const { clip, body: el } = avatarEl(av, i + 1, av.name);
    defs.push(clip);
    body.push(el);
  }

  // ikon (assets/cards/rpg/<nama>.png)
  for (const ic of layout.icons?.(data) ?? []) {
    let file = path.join(config.paths.assets, "cards", "rpg", `${ic.name}.png`);
    if (!fs.existsSync(file)) file = path.join(config.paths.assets, "cards", "rpg", "star.png");
    const buf = readImage(file);
    if (buf) body.push(`<image href="${dataUri(buf)}" x="${ic.x}" y="${ic.y}" width="${ic.s}" height="${ic.s}"/>`);
  }

  // bar progres level-up
  if (layout.bar && Number.isFinite(data.ratio) && data.ratio > 0.01) {
    const { x, y, h, max } = layout.bar;
    const w = Math.max(h + 2, Math.round(Math.min(1, data.ratio) * max));
    defs.push(`<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe280"/><stop offset="1" stop-color="#b04020"/></linearGradient>`);
    body.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="url(#bar)"/>`);
  }

  // kotak warna (bar HP/XP, penanda rarity)
  for (const b of layout.boxes?.(data) ?? []) {
    if (b.w < 1) continue;
    body.push(`<rect x="${Math.round(b.x)}" y="${Math.round(b.y)}" width="${Math.round(b.w)}" height="${Math.round(b.h)}" rx="3" fill="${color(b.color)}" fill-opacity="${b.alpha ?? 0.95}"/>`);
  }

  // teks: nilai per kartu + label bahasa + judul tetap dari latar
  const items = [...layout.texts(data), ...(layout.labels?.(data) ?? []), ...bgTexts];
  for (const item of items) body.push(textEl(item));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT_W}" height="${OUT_H}" viewBox="0 0 ${W} ${H}">
<defs>${defs.join("")}</defs>
${body.join("\n")}
</svg>`;
};

// Latar 1280×720: gradien cardbg + karakter HD di sisi bebas + panel overlay.
// Sama dengan jalur ffmpeg: karakter tidak di-blur dan tidak tertutup panel.
const background = async (sharp, kind, hasAvatar = true) => {
  const base = await sharp(cardBackground(kind).file).resize(OUT_W, OUT_H).toBuffer();
  const overlay = await sharp(cardOverlay(kind).file).resize(OUT_W, OUT_H).toBuffer();
  const layers = [];
  const art = hasAvatar ? randomCardArt() : undefined;
  if (art) {
    const left = kind === "goodbye";
    const w = 480, h = 573; // 720×860 pada kanvas 1920×1080 → skala 2/3
    const x = left ? 0 : OUT_W - w;
    const y = OUT_H - h;
    // Fade tepi yang menempel panel (150px pada kanvas 1920 → 100px di sini):
    // transparan di sisi panel, opak di sisi luar.
    const edge = (100 / w).toFixed(3);
    // welcome: panel di kiri, karakter di kanan → tepi KIRI karakter (x=0) yang transparan.
    // goodbye: panel di kanan, karakter di kiri → tepi KANAN karakter (x=1) yang transparan.
    const stops = left
      ? `<stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="${(1 - 100 / w).toFixed(3)}" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>`
      : `<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${edge}" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="1"/>`;
    const fade = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient><mask id="m"><rect width="${w}" height="${h}" fill="url(#g)"/></mask></defs><rect width="${w}" height="${h}" fill="#fff" mask="url(#m)"/></svg>`,
    );
    const artBuf = await sharp(art).resize(w, h, { fit: "cover" }).ensureAlpha().composite([{ input: fade, blend: "dest-in" }]).png().toBuffer();
    layers.push({ input: artBuf, left: x, top: y });
  }
  layers.push({ input: overlay, left: 0, top: 0 });
  return sharp(base).composite(layers).toBuffer();
};

export const svgRendererEnabled = () => config.features?.cardRenderer === "svg" || process.env.CARD_RENDERER === "svg";

export const renderSvgCard = async ({ kind, layout, data, bgTexts = [] }) => {
  const sharp = await loadSharp();
  if (!sharp) throw new Error("sharp tidak terpasang (npm i sharp)");

  const svg = buildSvg({ layout, data, bgTexts });
  const [bg, layer] = await Promise.all([background(sharp, kind, Boolean(layout.avatar)), sharp(Buffer.from(svg), { density: 72 }).png().toBuffer()]);
  return sharp(bg).composite([{ input: layer }]).jpeg({ quality: 90, chromaSubsampling: "4:2:0" }).toBuffer();
};
