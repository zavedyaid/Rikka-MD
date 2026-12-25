import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, clip, nf, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Anime (AniList) — https://api.zavedya.id/playground
 *   GET /anime/anilist/search     → .anime <judul>
 *   GET /anime/anilist/detail     → .anime detail <id>
 *   GET /anime/anilist/characters → .anime char <nama>
 *   GET /anime/anilist/genres     → .anime genres
 *   GET /anime/anilist/top        → .anime top
 *   GET /anime/anilist/popular    → .anime popular
 *   GET /anime/anilist/trending   → .anime trending
 *   GET /anime/anilist/schedule   → .anime schedule [hari]
 */

const HELP = (pfx) =>
  [
    "📺 *Anime (AniList)*",
    `• *${pfx}anime* <judul> — cari anime/manga`,
    `• *${pfx}anime detail* <id> — detail satu judul`,
    `• *${pfx}anime char* <nama> — cari karakter`,
    `• *${pfx}anime genres* — daftar genre`,
    `• *${pfx}anime top | popular | trending* — daftar teratas`,
    `• *${pfx}anime schedule* [hari] — jadwal rilis`,
  ].join("\n");

const label = (m) => `*${m.title ?? "-"}*${m.seasonYear ? ` (${m.seasonYear})` : ""}`;
const meta = (m) => [m.format, m.airingStatus, m.score ? `⭐${m.score}` : null, (m.genres ?? []).slice(0, 3).join("/")].filter(Boolean).join(" • ");

const listing = async (ctx, title, results, { perPage = 5 } = {}) => {
  const list = (results ?? []).slice(0, perPage);
  if (!list.length) return ctx.reply(`❌ Tidak ada hasil untuk ${title}.`, { preview: {} });
  const text = [`📺 *${title}*`, "", ...list.map((m, i) => `${i + 1}. ${label(m)}\n   _${meta(m)}_ · id \`${m.id}\``)].join("\n");
  await sendMedia(ctx, list[0].cover, { caption: text });
};

export default definePlugin({
  name: "anime",
  aliases: ["anilist", "anl"],
  category: "anime",
  description: "Cari anime/manga via AniList (search, detail, karakter, jadwal)",
  usage: "anime <judul|detail|char|genres|top|popular|trending|schedule>",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    const query = rest.join(" ").trim();

    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "search": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}anime* <judul>`, { preview: {} });
          const data = await zapi("/anime/anilist/search", { query });
          return listing(ctx, `Hasil: ${data.query} (${nf(data.total)} judul)`, data.results);
        }
        case "detail": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}anime detail* <id>`, { preview: {} });
          const m = await zapi("/anime/anilist/detail", { id: query });
          const text = [
            `📺 *${m.title}*${m.romaji ? `\n_${m.romaji}_` : ""}`,
            meta(m),
            rows([
              ["Episode", m.episodes],
              ["Durasi", m.duration ? `${m.duration}m` : null],
              ["Skor", m.score],
              ["Genre", (m.genres ?? []).join(", ")],
            ]),
            m.url ? `🔗 ${m.url}` : null,
            "",
            clip(m.description, 700),
          ].filter((x) => x !== null && x !== undefined).join("\n");
          return sendMedia(ctx, m.cover, { caption: text });
        }
        case "char": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}anime char* <nama>`, { preview: {} });
          const data = await zapi("/anime/anilist/characters", { query });
          const list = (data.results ?? []).slice(0, 3);
          if (!list.length) return ctx.reply("❌ Karakter tidak ditemukan.", { preview: {} });
          const text = [`🎭 *Karakter: ${data.query}*`, "", ...list.map((c) => `• *${c.name}*${c.native ? ` (${c.native})` : ""} — ❤️ ${nf(c.favourites)}`)].join("\n");
          return sendMedia(ctx, list[0].image, { caption: text });
        }
        case "genres": {
          const data = await zapi("/anime/anilist/genres", {});
          return ctx.reply([`🎭 *Genre AniList*`, (data.genres ?? []).join(", "), "", `📼 Format: ${(data.formats ?? []).join(", ")}`].join("\n"), { preview: {} });
        }
        case "top":
        case "popular":
        case "trending": {
          const data = await zapi(`/anime/anilist/${key}`, {});
          return listing(ctx, { top: "⭐ Top Rated", popular: "🔥 Terpopuler", trending: "📈 Trending" }[key], data.results);
        }
        case "schedule": {
          const days = Number(rest[0]) || 3;
          const data = await zapi("/anime/anilist/schedule", { days, perpage: 8 });
          const list = data.results ?? [];
          if (!list.length) return ctx.reply("📅 Tidak ada jadwal.", { preview: {} });
          const text = [`📅 *Jadwal Anime* (${days} hari)`, "", ...list.map((a) => `• *${a.title}* — Eps ${a.episode}\n   ${new Date(a.airingDate).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`)].join("\n");
          return sendMedia(ctx, list[0].cover, { caption: text });
        }
        default:
          // .anime <judul> = pencarian
          return listing(ctx, `Hasil: ${[sub, ...rest].join(" ")}`, (await zapi("/anime/anilist/search", { query: [sub, ...rest].join(" ") })).results);
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
