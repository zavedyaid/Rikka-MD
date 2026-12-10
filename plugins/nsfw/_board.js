import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendImages, clip } from "../../lib/net/zapi.js";

/*
 * Pembangun plugin per-board NSFW — dipakai plugins/nsfw/{rule34,danbooru,konachan,
 * yandere,xbooru,tbib,e621}.js. Satu board = satu command, bukan lagi `.nsfw <board>`.
 *   GET /nsfw/<board>  → { q, limit }
 * Endpoint lain: /nsfw/random (.nsfwrandom), /nsfw/tags (.nsfwtags).
 * 18+. Hanya post eksplisit dengan karakter perempuan yang dikembalikan API.
 */

export const BOARDS = ["rule34", "danbooru", "konachan", "yandere", "xbooru", "tbib", "e621"];

export const boardHelp = (pfx) =>
  [
    "🔞 *Board NSFW* (18+)",
    ...BOARDS.map((b) => `• *${pfx}${b}* <tag>`),
    `• *${pfx}nsfwrandom* [tag] — satu post acak`,
    `• *${pfx}nsfwtags* <board> <tag> — cek nama tag yang benar`,
  ].join("\n");

export const buildBoard = ({ name, aliases, board, label, emoji = "🔞" }) =>
  definePlugin({
    name,
    aliases,
    category: "nsfw",
    description: `Cari gambar 18+ di ${label}`,
    usage: `${name} <tag>`,
    async run({ ctx }) {
      const q = (ctx.args.join(" ") || ctx.quotedText || "").trim();
      if (!q) return ctx.reply([`${emoji} *${label}* (18+)`, `Format: *${ctx.pfx}${name}* <tag>`, "", boardHelp(ctx.pfx)].join("\n"), { preview: {} });

      ctx.react("⏳");
      try {
        const data = await zapi(`/nsfw/${board}`, { q, limit: 3 });
        const results = data.results ?? [];
        if (!results.length) throw new Error(`Tidak ada hasil untuk "${q}" di ${board}.`);
        const text = [
          `${emoji} *${board}: ${q}*`,
          `🏷️ ${data.tags ?? "-"} · hal ${data.page ?? 1}/${data.pages ?? 1} · ${data.count} hasil`,
          "",
          ...results.map((p, i) => `${i + 1}. ${clip((p.tags ?? []).slice(0, 6).join(", "), 80)}`),
        ].join("\n");
        await sendImages(ctx, results.map((p) => p.image ?? p.preview), text);
        ctx.react("✅");
      } catch (err) {
        ctx.react("❌");
        throw err;
      }
    },
  });
