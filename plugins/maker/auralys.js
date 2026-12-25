/*
 * auralys — poster lagu gaya Auralys: 4 kartu pemutar musik 3D di sekeliling
 * fotomu, judul + artis di tiap kartu, cover otomatis dari Deezer/iTunes.
 * Opsional: karakter di foto menimpa kartu (butuh @gradio/client + BRIA RMBG).
 *
 * Pakai:
 *   kirim / reply FOTO dengan caption:
 *     .auralys blank space taylor swift | about you the 1975 | good life g-eazy
 *   maksimal 4 lagu, tulis bebas "judul artis"; cover dicari otomatis.
 *
 *   .auralys cut <lagu...>   → coba efek karakter menimpa kartu (lebih lambat)
 *   .auralys                 → contoh cara pakai
 *
 * Renderer: lib/poster/auralys.cjs (CommonJS, butuh @napi-rs/canvas).
 */
import { createRequire } from "node:module";
import { definePlugin } from "../../lib/core/plugins.js";

const require = createRequire(import.meta.url);
const poster = require("../../lib/poster/auralys.cjs");

const MAX_SONGS = 4;

function usage(pfx) {
  return [
    "🎧 *AURALYS POSTER*",
    `› Kirim atau reply foto dengan caption *${pfx}auralys <lagu>*`,
    "› Sampai 4 lagu, pisahkan dengan *|*",
    `› Contoh: ${pfx}auralys blank space taylor swift | about you the 1975`,
    "› Cover + artis dicari otomatis (Deezer/iTunes)",
    `› Tambah *cut* di depan lagu buat efek karakter menimpa kartu:`,
    `   ${pfx}auralys cut <lagu 1> | <lagu 2>`,
  ].join("\n");
}

export default definePlugin({
  name: "auralys",
  aliases: ["posterlagu", "musicposter"],
  category: "maker",
  description: "Poster lagu Auralys: 4 kartu musik 3D di sekeliling fotomu",
  usage: "auralys (kirim/reply foto) <lagu 1> | <lagu 2> …  ·  +cut",
  limit: 1,

  async run({ ctx }) {
    let args = (ctx.argsStr || "").trim();
    if (!args) return ctx.reply(usage(ctx.pfx), { preview: {} });

    // `cut` = minta efek karakter menimpa kartu (BRIA RMBG, lebih lambat).
    let cut = false;
    if (/^cut\b/i.test(args)) {
      cut = true;
      args = args.replace(/^cut\b/i, "").trim();
    }

    const songs = poster
      .parseSongs(args)
      .songs.slice(0, MAX_SONGS)
      .filter(Boolean);
    if (!songs.length) return ctx.reply(usage(ctx.pfx), { preview: {} });

    const hasPhoto =
      (ctx.hasMedia && ctx.mediaType === "image") ||
      (ctx.quotedMediaType === "image" && ctx.quoted);
    if (!hasPhoto) {
      return ctx.reply(
        `❌ Kirim atau reply *foto* dengan caption *${ctx.pfx}auralys <lagu>*.\n\n` +
          usage(ctx.pfx),
        { preview: {} },
      );
    }

    await ctx.react?.("🎧");
    const media = await ctx.fetchMedia().catch(() => null);
    if (!media?.buffer?.length) {
      await ctx.react?.("❌");
      return ctx.reply("❌ Gagal mengambil fotonya. Coba kirim ulang.", { preview: {} });
    }
    if (media.buffer.length > 10 * 1024 * 1024) {
      await ctx.react?.("❌");
      return ctx.reply("❌ Foto terlalu besar (maks 10 MB).", { preview: {} });
    }

    let png;
    try {
      png = await poster.makePoster({
        photo: media.buffer,
        songs,
        cut,
        format: "png",
      });
    } catch (e) {
      await ctx.react?.("❌");
      return ctx.reply(`❌ Render gagal: ${String(e?.message || e).slice(0, 200)}`, {
        preview: {},
      });
    }

    await ctx.reply(
      { image: png, mimetype: "image/png" },
      {
        caption:
          `🎧 *AURALYS · ${songs.length} LAGU*\n` +
          songs.map((s, i) => `${i + 1}. ${s}`).join("\n") +
          (cut ? "\n\n_Efek karakter: dicoba lewat BRIA RMBG._" : ""),
      },
    );
    return ctx.react?.("✅");
  },
});
