/*
 * tools/dev/card-preview.mjs — render SEMUA jenis kartu ke berkas JPEG tanpa mengirim WhatsApp.
 *   node tools/dev/card-preview.mjs                 # backend SVG (bawaan skrip ini)
 *   OUT=/tmp/cards node tools/dev/card-preview.mjs  # ganti folder keluaran
 *   CARD_RENDERER=ffmpeg node tools/dev/card-preview.mjs   # bandingkan dengan jalur ffmpeg
 */
import fs from "node:fs";
import path from "node:path";
import { CARD_KINDS, renderCard } from "../../lib/cards/cards.js";
import { sampleData } from "../../lib/cards/sample.js";
import { config } from "../../lib/core/config.js";

process.env.CARD_RENDERER ??= "svg";

const outDir = process.env.OUT ?? path.join(config.paths.tmp, "card-preview");
fs.mkdirSync(outDir, { recursive: true });

const kinds = process.argv.slice(2).length ? process.argv.slice(2) : CARD_KINDS;
let failed = 0;
for (const kind of kinds) {
  const started = Date.now();
  try {
    const image = await renderCard(kind, sampleData(kind));
    const file = path.join(outDir, `${kind}.jpg`);
    fs.writeFileSync(file, image);
    console.log(`✔ ${kind.padEnd(9)} ${String(image.length).padStart(7)} B  ${Date.now() - started} ms  ${file}`);
  } catch (err) {
    failed++;
    console.log(`✖ ${kind.padEnd(9)} ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
