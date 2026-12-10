import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, clip, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Anime (OtakuDesu) — https://api.zavedya.id/playground
 *   GET /anime/otakudesu/search   → .otakudesu <judul>
 *   GET /anime/otakudesu/detail   → .otakudesu detail <slug>
 *   GET /anime/otakudesu/episode  → .otakudesu episode <slug> [quality] [server]
 *   GET /anime/otakudesu/genres   → .otakudesu genres [genre]
 *   GET /anime/otakudesu/list     → .otakudesu list [huruf|all]
 *   GET /anime/otakudesu/complete → .otakudesu complete [page]
 *   GET /anime/otakudesu/ongoing  → .otakudesu ongoing [page]
 *   GET /anime/otakudesu/schedule → .otakudesu schedule
 */

const HELP = (pfx) =>
  [
    "🎌 *OtakuDesu (sub Indo)*",
    `• *${pfx}otakudesu* <judul> — cari anime`,
    `• *${pfx}otakudesu detail* <slug> — detail + daftar episode`,
    `• *${pfx}otakudesu episode* <slug> [quality] [server] — link tonton/unduh`,
    `• *${pfx}otakudesu genres* [genre] — daftar genre / anime per genre`,
    `• *${pfx}otakudesu list* [huruf] — katalog A–Z`,
    `• *${pfx}otakudesu complete | ongoing* [page]`,
    `• *${pfx}otakudesu schedule* — jadwal mingguan`,
  ].join("\n");

const card = (a) => `*${clip(a.title, 70)}*\n   _${[a.episode, a.info, a.date].filter(Boolean).join(" • ")}_\n   slug: \`${a.slug}\``;

export default definePlugin({
  name: "otakudesu",
  aliases: ["otaku", "od"],
  category: "anime",
  description: "Streaming anime subtitle Indonesia dari OtakuDesu",
  usage: "otakudesu <judul|detail|episode|genres|list|complete|ongoing|schedule>",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    const query = rest.join(" ").trim();

    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "search": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}otakudesu* <judul>`, { preview: {} });
          const data = await zapi("/anime/otakudesu/search", { q: query });
          const list = data.anime ?? [];
          if (!list.length) return ctx.reply(`❌ "${query}" tidak ditemukan.`, { preview: {} });
          const text = [`🎌 *Hasil: ${query}*`, "", ...list.slice(0, 6).map((a, i) => `${i + 1}. ${card(a)}`)].join("\n");
          return sendMedia(ctx, list[0].thumbnail, { caption: text });
        }
        case "detail": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}otakudesu detail* <slug>`, { preview: {} });
          const d = await zapi("/anime/otakudesu/detail", { slug: query });
          const eps = (d.episodes ?? []).slice(0, 10).map((e) => `• Eps ${e.episode} — \`${e.slug}\``).join("\n");
          const text = [
            `🎌 *${d.title}*`,
            d.japanese_title ? `_${d.japanese_title}_` : null,
            rows([
              ["Skor", d.score],
              ["Tipe", d.type],
              ["Status", d.anime_status],
              ["Total Eps", d.total_episodes],
              ["Durasi", d.duration],
              ["Studio", d.studio],
              ["Rilis", d.release_date],
              ["Genre", (d.genres ?? []).join(", ")],
            ]),
            eps ? `\n📼 *Episode terbaru:*\n${eps}` : null,
            `\nTonton: ${ctx.pfx}otakudesu episode <slug>`,
          ].filter(Boolean).join("\n");
          return sendMedia(ctx, d.poster, { caption: text });
        }
        case "episode": {
          if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}otakudesu episode* <slug> [quality] [server]`, { preview: {} });
          const [slug, ...filters] = rest;
          const quality = filters.find((f) => /^\d{3,4}p$/i.test(f));
          const server = filters.find((f) => !/^\d{3,4}p$/i.test(f));
          const e = await zapi("/anime/otakudesu/episode", { slug, ...(quality && { quality }), ...(server && { server }) });
          const dl = (e.downloads ?? []).slice(0, 12).map((x) => `• ${x.quality} — ${x.host}: ${x.url}`).join("\n");
          const text = [
            `🎬 *${e.title}*`,
            `📺 Kualitas: ${(e.qualities ?? []).join(", ") || "-"}`,
            `🖥️ Server: ${e.selected?.server ?? "-"} (${e.selected?.quality ?? "-"})`,
            e.embed ? `▶️ Embed: ${e.embed}` : null,
            dl ? `\n⬇️ *Download:*\n${dl}` : null,
          ].filter(Boolean).join("\n");
          return ctx.reply(text, { preview: {} });
        }
        case "genres": {
          if (!query) {
            const d = await zapi("/anime/otakudesu/genres", {});
            const names = (d.genres ?? []).map((g) => g.name).join(", ");
            return ctx.reply(`🎭 *Genre OtakuDesu*\n${names}\n\nPakai: *${ctx.pfx}otakudesu genres* <genre>`, { preview: {} });
          }
          const n = Number(rest[1]) || 1;
          const d = await zapi("/anime/otakudesu/genres", { genre: query.toLowerCase(), page: n });
          const list = d.anime ?? [];
          if (!list.length) return ctx.reply(`❌ Tidak ada anime genre "${query}".`, { preview: {} });
          const text = [`🎭 *${query}* (hal ${d.page}/${d.lastPage})`, "", ...list.slice(0, 8).map(card)].join("\n");
          return sendMedia(ctx, list[0].thumbnail, { caption: text });
        }
        case "list": {
          const letter = (query || "all").toUpperCase();
          const d = await zapi("/anime/otakudesu/list", letter === "ALL" ? {} : { letter });
          const sections = d.sections ?? [];
          if (letter === "ALL") {
            return ctx.reply([`📚 *Katalog OtakuDesu* (${d.total} judul)`, `Abjad: ${sections.map((s) => s.initial).join(" ")}`, `\nPakai: *${ctx.pfx}otakudesu list* <huruf>`].join("\n"), { preview: {} });
          }
          const items = sections.flatMap((s) => s.anime ?? []);
          if (!items.length) return ctx.reply(`❌ Tidak ada judul huruf "${letter}".`, { preview: {} });
          return ctx.reply([`📚 *OtakuDesu "${letter}"* (${d.total})`, "", ...items.slice(0, 15).map((a, i) => `${i + 1}. ${clip(a.title, 70)}\n   \`${a.slug}\``)].join("\n"), { preview: {} });
        }
        case "complete":
        case "ongoing": {
          const page = Number(query) || 1;
          const d = await zapi(`/anime/otakudesu/${key}`, { page });
          const list = d.anime ?? [];
          if (!list.length) return ctx.reply("📭 Kosong.", { preview: {} });
          const text = [`📺 *${key === "complete" ? "Anime Tamat" : "Anime Ongoing"}* (hal ${d.page}/${d.lastPage})`, "", ...list.slice(0, 8).map(card)].join("\n");
          return sendMedia(ctx, list[0].thumbnail, { caption: text });
        }
        case "schedule": {
          const d = await zapi("/anime/otakudesu/schedule", {});
          const days = (d.days ?? []).slice(0, 7);
          const text = [`🗓️ *Jadwal OtakuDesu*`, "", ...days.map((day) => `*${day.day}* (${day.total})\n${(day.anime ?? []).slice(0, 5).map((a) => `  • ${clip(a.title, 60)} — \`${a.slug}\``).join("\n")}`)].join("\n");
          return ctx.reply(text, { preview: {} });
        }
        default:
          return ctx.reply(HELP(ctx.pfx), { preview: {} });
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
