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

const toimg_ = definePlugin({
  name: "toimg",
  aliases: ["toimage", "stiker2img"],
  category: "tools",
  description: "Stiker/gambar jadi PNG",
  usage: "toimg (kirim/reply stiker atau gambar)",
  limit: 0,
  async run({ ctx }) {
    const media = await source(ctx, "Stiker → PNG");
    if (!media) return;
    const input = tmp("bin");
    const output = tmp("png");
    await fs.promises.writeFile(input, media.buffer);
    await ff(["-i", input, "-frames:v", "1", output]);
    const png = await fs.promises.readFile(output);
    await fs.promises.unlink(output).catch(() => {});
    return ctx.reply({ image: png, mimetype: "image/png" });
  },
});

export default toimg_;
