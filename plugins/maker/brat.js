import { definePlugin } from "../../lib/core/plugins.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeSticker } from "../../lib/messaging/sticker.js";
import { config } from "../../lib/core/config.js";

/*
 * Brat — stiker teks gaya brat (karakter hitam di atas putih), dibuat lokal via ffmpeg.
 * Tanpa API eksternal.
 */
const run = promisify(execFile);

export default definePlugin({
  name: "brat",
  aliases: [],
  category: "maker",
  description: "Brat Sticker — teks jadi stiker langsung (lokal)",
  usage: "brat <teks> — contoh: .brat hai dunia",
  limit: 0,
  async run({ ctx }) {
    const text = (ctx.argsStr || ctx.args?.join(" ") || "").trim();
    if (!text) return ctx.reply(`❓ Contoh pakai: ${ctx.pfx}brat hai dunia`);
    ctx.react?.("⏳");

    const lines = text.split(/\s+/).reduce((acc, w) => {
      const last = acc[acc.length - 1] ?? "";
      if ((last + " " + w).trim().length <= 15 && acc.length && last) acc[acc.length - 1] = `${last} ${w}`;
      else acc.push(w);
      return acc;
    }, []).slice(0, 7);

    const n = lines.length;
    const fontSize = n <= 1 ? 200 : n <= 2 ? 150 : n <= 4 ? 110 : 84;
    const out = path.join(os.tmpdir(), `brat-${Date.now()}.png`);
    const font = path.resolve(config.paths.assets ?? "assets", "fonts", "Poppins-Bold.ttf");

    const args = [
      "-y", "-loglevel", "error",
      "-f", "lavfi", "-i", "color=white:s=512x512",
      "-vf", lines
        .map((l, i) => {
          const y = `(h-text_h)/2 + ${i - (n - 1) / 2}*${Math.round(fontSize * 1.1)}`;
          return `drawtext=fontfile='${font.replace(/'/g, "\\'")}':text='${l.replace(/[':\\\\]/g, "\\$&")}':fontcolor=black:fontsize=${fontSize}:x=(w-text_w)/2:y=${y}`;
        })
        .join(","),
      "-frames:v", "1", out,
    ];
    try {
      await run("ffmpeg", args, { maxBuffer: 64 * 1024 * 1024 });
      const png = fs.readFileSync(out);
      const webp = await makeSticker(png, { packname: config.sticker?.packname ?? "Rikka-MD", author: config.sticker?.author ?? "Rikka" });
      ctx.react?.("✅");
      return ctx.reply(webp, { type: "sticker" });
    } finally {
      fs.promises.unlink(out).catch(() => {});
    }
  },
});
