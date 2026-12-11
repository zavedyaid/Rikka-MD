/*
 * scripts/dev/card-fit.mjs — cek tumpang-tindih teks kartu TANPA render.
 * Setiap item teks dihitung kotaknya (font metrics + fit() yang sama dengan renderer),
 * lalu dipasangkan; pasangan yang beririsan dilaporkan berurut luas irisan.
 *
 *   node scripts/dev/card-fit.mjs            # semua jenis
 *   node scripts/dev/card-fit.mjs profile    # satu jenis
 */
import fs from "node:fs";
import path from "node:path";
import { CARD_KINDS, CARD_LAYOUT, fit } from "../../lib/cards/cards.js";
import { sampleData } from "../../lib/cards/sample.js";
import { config } from "../../lib/core/config.js";

const METRICS = JSON.parse(fs.readFileSync(path.join(config.paths.assets, "cards", "metrics.json"), "utf8"));
const measure = (text, font, size) => [...text].reduce((sum, ch) => sum + (METRICS[font]?.[ch] ?? 0.6) * size, 0);

const kinds = process.argv.slice(2).length ? process.argv.slice(2) : CARD_KINDS;
let bad = 0;

for (const kind of kinds) {
  const layout = CARD_LAYOUT[kind];
  const data = { ...sampleData(kind), date: "11 Desember 2026, 13:00 WIB", group: "Rikka-MD Official" };
  const items = [...layout.texts(data), ...(layout.labels?.(data) ?? [])];
  const boxes = items
    .map((it) => {
      const { text, size } = fit(it.text, it.font, it.width ?? 700, it.max ?? 32, it.min ?? 14);
      if (!text) return null;
      const w = measure(text, it.font, size);
      const top = it.top !== undefined ? it.top : it.cy - size * (it.bias ?? 0.62);
      const x0 = it.left !== undefined ? it.left : it.cx - w / 2;
      return { text: text.slice(0, 24), size, x0, y0: top, x1: x0 + w, y1: top + size * 1.18 };
    })
    .filter(Boolean);

  const hits = [];
  for (let a = 0; a < boxes.length; a++) {
    for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a], B = boxes[b];
      const ix = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
      const iy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
      if (ix > 2 && iy > 2) hits.push({ A: A.text, B: B.text, area: Math.round(ix * iy) });
    }
  }
  hits.sort((p, q) => q.area - p.area);
  bad += hits.length;
  console.log(`${kind.padEnd(9)} items=${String(boxes.length).padStart(2)} overlaps=${hits.length}`);
  for (const h of hits.slice(0, 8)) console.log(`   ${String(h.area).padStart(6)}  "${h.A}" x "${h.B}"`);
}
process.exit(bad ? 1 : 0);
