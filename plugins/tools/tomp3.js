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

const tomp3_ = definePlugin({
  name: "tomp3",
  aliases: ["tomp3audio", "toaudio"],
  category: "tools",
  description: "Video/audio jadi MP3",
  usage: "tomp3 (kirim/reply video atau voice note)",
  limit: 0,
  async run({ ctx }) {
    const media = await source(ctx, "Video → MP3");
    if (!media) return;
    const input = tmp("bin");
    const output = tmp("mp3");
    await fs.promises.writeFile(input, media.buffer);
    await ff(["-i", input, "-vn", "-acodec", "libmp3lame", "-b:a", "128k", output]);
    const mp3 = await fs.promises.readFile(output);
    await fs.promises.unlink(output).catch(() => {});
    return ctx.reply({ audio: mp3, mimetype: "audio/mpeg" }, { ptt: false });
  },
});

export default tomp3_;
