import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, sendImages, clip, nf, rows } from "../../lib/net/zapi.js";

/*
 * Pembangun plugin MangaDex — dipakai plugins/manga/mangadex.js (.mangadex) dan
 * plugins/manhwa/mangadex.js (.manhwa). Subcommand = satu endpoint:
 *   search | detail | chapters | pages | latest | trending | random | genres | tags
 * Semua lewat lib/net/zapi.js (POST + JSON body).
 */

const sumLine = (m) => `*${clip(m.title, 70)}*\n   _${[m.status, m.year, (m.tags ?? []).slice(0, 3).join("/")].filter(Boolean).join(" • ")}_ · id \`${m.id}\``;

export const buildMangadex = ({ name, aliases, base, label, emoji, subs }) => {
  const HELP = (pfx) =>
    [
      `${emoji} *${label} (MangaDex)*`,
      `• *${pfx}${name}* <judul> — cari`,
      `• *${pfx}${name} detail* <id> — detail`,
      `• *${pfx}${name} chapters* <id> — daftar chapter`,
      `• *${pfx}${name} pages* <id-chapter> — halaman gambar`,
      `• *${pfx}${name} latest | trending | random*`,
      subs.includes("genres") ? `• *${pfx}${name} genres* [genre]` : null,
      subs.includes("tags") ? `• *${pfx}${name} tags* — daftar tag` : null,
    ].filter(Boolean).join("\n");

  const listCard = (title, results, perPage = 6) => {
    const list = (results ?? []).slice(0, perPage);
    if (!list.length) return null;
    return [`${emoji} *${title}*`, "", ...list.map((m, i) => `${i + 1}. ${sumLine(m)}`)].join("\n");
  };

  return definePlugin({
    name,
    aliases,
    category: name === "manhwa" ? "manhwa" : "manga",
    description: subs.includes("tags") ? `Baca manga dari MangaDex (cari, detail, chapter, halaman)` : `Baca manhwa (webtoon Korea) dari MangaDex`,
    usage: `${name} <judul|detail|chapters|pages|latest|trending|random${subs.includes("genres") ? "|genres" : ""}${subs.includes("tags") ? "|tags" : ""}>`,
    async run({ ctx }) {
      const [sub = "", ...rest] = ctx.args;
      const key = sub.toLowerCase();
      const query = rest.join(" ").trim();
      const api = (path, body) => zapi(`${base}/${path}`, body);

      if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

      try {
        switch (key) {
          case "search": {
            if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}${name}* <judul>`, { preview: {} });
            const d = await api("search", { query });
            const text = listCard(`Hasil: ${d.query}`, d.results);
            if (!text) return ctx.reply(`❌ "${query}" tidak ditemukan.`, { preview: {} });
            return sendMedia(ctx, (d.results ?? [])[0]?.cover, { caption: text });
          }
          case "detail": {
            if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}${name} detail* <id>`, { preview: {} });
            const m = await api("detail", { id: query });
            const text = [
              `${emoji} *${m.title}*`,
              m.altTitles?.length ? `_${clip(m.altTitles[0], 60)}_` : null,
              rows([
                ["Status", m.publicationStatus],
                ["Tahun", m.year],
                ["Rating", m.contentRating],
                ["Chapter terakhir", m.lastChapter],
                ["Follower", nf(m.follows)],
                ["Tag", (m.tags ?? []).slice(0, 8).join(", ")],
                ["Author", (m.authors ?? []).filter((a) => a.role === "author").map((a) => a.name).join(", ")],
                ["Bahasa", (m.availableLanguages ?? []).join(", ")],
              ]),
              "",
              clip(m.description, 700),
            ].filter(Boolean).join("\n");
            return sendMedia(ctx, m.cover, { caption: text });
          }
          case "chapters": {
            if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}${name} chapters* <id>`, { preview: {} });
            const d = await api("chapters", { id: query });
            const list = (d.results ?? []).slice(0, 20);
            if (!list.length) return ctx.reply("📭 Tidak ada chapter.", { preview: {} });
            const text = [`📖 *Chapter (${d.count})*`, "", ...list.map((c) => `• Ch ${c.chapter ?? "?"}${c.volume ? ` Vol ${c.volume}` : ""} — ${clip(c.title ?? "Tanpa judul", 40)}${c.external ? " _(extern)_" : ""}\n   \`${c.id}\``)].join("\n");
            return ctx.reply(text, { preview: {} });
          }
          case "pages": {
            if (!query) return ctx.reply(`❌ Format: *${ctx.pfx}${name} pages* <id-chapter>`, { preview: {} });
            const d = await api("pages", { id: query });
            const images = d.images ?? [];
            if (!images.length) return ctx.reply("📭 Halaman tidak tersedia.", { preview: {} });
            await sendImages(ctx, images, `📄 *${d.pages} halaman* (menampilkan 10 pertama)`);
            return;
          }
          case "latest":
          case "trending":
          case "random": {
            const d = await api(key, {});
            const result = key === "random" ? d.result : null;
            if (result) {
              const m = result;
              const text = [`${emoji} *${m.title}*`, rows([["Status", m.status], ["Tahun", m.year], ["Tag", (m.tags ?? []).slice(0, 6).join(", ")]]), "", clip(m.description, 600)].filter(Boolean).join("\n");
              return sendMedia(ctx, m.cover, { caption: text });
            }
            const text = listCard(key === "latest" ? "Rilisan terbaru" : "Trending sekarang", d.results);
            if (!text) return ctx.reply("📭 Kosong.", { preview: {} });
            return sendMedia(ctx, (d.results ?? [])[0]?.cover, { caption: text });
          }
          case "genres": {
            if (!subs.includes("genres")) break;
            if (!query) {
              const d = await api("tags", {});
              const genres = (d.tags ?? []).filter((t) => t.group === "genre").map((t) => t.name);
              return ctx.reply(`🎭 *Genre MangaDex*\n${genres.join(", ")}\n\nPakai: *${ctx.pfx}${name} genres* <genre>`, { preview: {} });
            }
            const d = await api("genres", { genre: query });
            const text = listCard(`Genre: ${d.genre}`, d.results);
            if (!text) return ctx.reply(`❌ Genre "${query}" tidak ditemukan.`, { preview: {} });
            return sendMedia(ctx, (d.results ?? [])[0]?.cover, { caption: text });
          }
          case "tags": {
            if (!subs.includes("tags")) break;
            const d = await api("tags", {});
            const groups = {};
            for (const t of d.tags ?? []) (groups[t.group] ??= []).push(t.name);
            const text = [`🏷️ *Tag MangaDex* (${d.count})`, "", ...Object.entries(groups).map(([g, list]) => `*${g}*: ${list.join(", ")}`)].join("\n");
            return ctx.reply(text, { preview: {} });
          }
          default: {
            // .manga <judul> / .manhwa <judul> = pencarian
            const d = await api("search", { query: [sub, ...rest].join(" ") });
            const text = listCard(`Hasil: ${d.query}`, d.results);
            if (!text) return ctx.reply(`❌ "${[sub, ...rest].join(" ")}" tidak ditemukan.`, { preview: {} });
            return sendMedia(ctx, (d.results ?? [])[0]?.cover, { caption: text });
          }
        }
      } catch (err) {
        ctx.react("❌");
        throw err;
      }
    },
  });
};
