import { definePlugin } from "../../lib/core/plugins.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";


/* ── helper bersama konverter media (ffmpeg) ──────────────────────────────── */
const run = promisify(execFile);
const tmp = (ext) => path.join(os.tmpdir(), `conv-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);

const ff = async (args) => {
  try {
    return await run("ffmpeg", ["-y", "-loglevel", "error", ...args], { maxBuffer: 128 * 1024 * 1024 });
  } finally {
    for (const a of args) if (a.startsWith(os.tmpdir())) fs.promises.unlink(a).catch(() => {});
  }
};

const source = async (ctx, hint) => {
  const media = await ctx.fetchMedia();
  if (!media?.buffer?.length) {
    await ctx.reply(`🖼️ *${hint}*\nKirim media dengan caption \`${ctx.pfx}${ctx.command}\`, atau reply media lalu ketik \`${ctx.pfx}${ctx.command}\`.`);
    return null;
  }
  return media;
};

const togif_ = definePlugin({
  name: "togif",
  aliases: ["togif2", "stiker2gif"],
  category: "tools",
  description: "Video/stiker animasi jadi GIF",
  usage: "togif (kirim/reply video atau stiker animasi)",
  limit: 0,
  async run({ ctx }) {
    const media = await source(ctx, "Video → GIF");
    if (!media) return;
    const input = tmp("bin");
    const palette = tmp("png");
    const output = tmp("gif");
    await fs.promises.writeFile(input, media.buffer);
    // 2 pass: palette dulu biar warnanya gak pecah, fps 12, max 480px
    await ff(["-i", input, "-vf", "fps=12,scale=480:-1:flags=lanczos,palettegen", palette]);
    await ff(["-i", input, "-i", palette, "-lavfi", "fps=12,scale=480:-1:flags=lanczos[x];[x][1:v]paletteuse", output]);
    const gif = await fs.promises.readFile(output);
    await fs.promises.unlink(output).catch(() => {});
    return ctx.reply({ video: gif, mimetype: "video/mp4", gifPlayback: true }, { caption: "✅ GIF" });
  },
});

export default togif_;
