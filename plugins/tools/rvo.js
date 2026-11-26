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

const rvo_ = definePlugin({
  name: "rvo",
  aliases: ["readviewonce", "buka", "openvo"],
  category: "tools",
  description: "Buka foto/video sekali lihat (view once)",
  usage: "rvo (reply pesan sekali lihat)",
  limit: 0,
  async run({ ctx }) {
    const media = await ctx.fetchMedia();
    if (!media?.buffer?.length) {
      return ctx.reply(`👁️ *Buka Sekali Lihat*\nReply pesan foto/video *sekali lihat* (view once), lalu ketik \`${ctx.pfx}rvo\`.`);
    }
    const kind = media.kind === "video" ? "video" : media.kind === "audio" ? "audio" : "image";
    return ctx.reply({ [kind]: media.buffer, mimetype: media.mimetype ?? undefined }, { caption: "✅ Pesan sekali lihat dibuka" });
  },
});

export default rvo_;
