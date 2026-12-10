import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, sendImages, clip, nf, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Hentai (hanime.tv) — https://api.zavedya.id/playground
 *   GET /hentai/hanime/search → .hanime <judul>
 *   GET /hentai/hanime/list   → .hanime list [order] [brand] [tag]
 *   GET /hentai/hanime/random → .hanime random [judul]
 *   GET /hentai/hanime/detail → .hanime detail <slug|id>
 * 18+.
 */
const ORDER = ["latest", "oldest", "views", "likes", "downloads", "rating"];

const help = (pfx) =>
  [
    "🔞 *hanime.tv* (18+)",
    `• *${pfx}hanime* <judul> — cari`,
    `• *${pfx}hanime list* [order] [brand] [tag] — jelajahi katalog`,
    `   order: ${ORDER.join(" | ")}`,
    `• *${pfx}hanime random* [judul]`,
    `• *${pfx}hanime detail* <slug|id>`,
  ].join("\n");

const card = (r, i) => `${i + 1}. *${clip(r.title, 70)}*\n   _${[r.brand, r.rating != null ? `⭐${r.rating}` : null, r.views ? `${nf(r.views)} views` : null].filter(Boolean).join(" • ")}_ · \`${r.slug}\``;

export default definePlugin({
  name: "hanime",
  aliases: ["hanimetv"],
  category: "nsfw",
  description: "Jelajahi katalog hanime.tv (18+)",
  usage: "hanime <judul|list|random|detail>",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    if (!key) return ctx.reply(help(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "list": {
          const order = rest.find((r) => ORDER.includes(r.toLowerCase()));
          const filters = rest.filter((r) => !ORDER.includes(r.toLowerCase()));
          const data = await zapi("/hentai/hanime/list", { ...(order && { order: order.toLowerCase() }), ...(filters[0] && { brand: filters[0] }), ...(filters[1] && { tag: filters[1] }) });
          return render(ctx, `Katalog (${data.order})`, data);
        }
        case "random": {
          const data = await zapi("/hentai/hanime/random", rest.length ? { q: rest.join(" ") } : {});
          const r = data.result ?? data;
          return sendMedia(ctx, r.cover ?? r.poster, { caption: [`🔞 *${r.title}* (acak)`, rows([["Studio", r.brand], ["Rating", r.rating], ["Views", r.views ? nf(r.views) : null]]), `\`${r.slug}\``].join("\n") });
        }
        case "detail":
          return detail(ctx, rest[0]);
        case "search":
          return render(ctx, `Hasil: ${rest.join(" ")}`, await zapi("/hentai/hanime/search", { q: rest.join(" ") }));
        default: {
          // .hanime <judul> = pencarian
          const data = await zapi("/hentai/hanime/search", { q: [sub, ...rest].join(" ") });
          return render(ctx, `Hasil: ${data.query}`, data);
        }
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});

const render = (ctx, title, data) => {
  const list = (data.results ?? []).slice(0, 8);
  if (!list.length) return ctx.reply("📭 Kosong.", { preview: {} });
  const text = [`🔞 *${title}* (${data.total ?? list.length})`, "", ...list.map(card)].join("\n");
  return sendImages(ctx, list.slice(0, 3).map((r) => r.cover ?? r.poster), text);
};

const detail = async (ctx, ref) => {
  if (!ref) return ctx.reply(`❌ Format: *${ctx.pfx}hanime detail* <slug|id>`, { preview: {} });
  const data = await zapi("/hentai/hanime/detail", /^\d+$/.test(ref) ? { id: ref } : { slug: ref });
  const r = data.result ?? {};
  const streams = (data.streams ?? []).slice(0, 5).map((s) => `• ${s.quality ?? s.resolution ?? "?"} — ${s.url ?? ""}`).join("\n");
  const text = [
    `🔞 *${r.title}*`,
    rows([["Studio", r.brand], ["Rating", r.rating], ["Views", r.views ? nf(r.views) : null], ["Likes", r.likes ? nf(r.likes) : null], ["Rilis", r.releasedAt ? new Date(r.releasedAt).toLocaleDateString("id-ID") : null], ["Tag", (r.tags ?? []).slice(0, 10).join(", ")]]),
    r.synopsis ? `\n${clip(r.synopsis, 500)}` : null,
    r.url ? `\n🔗 ${r.url}` : null,
    streams ? `\n▶️ *Stream:*\n${streams}` : null,
  ].filter(Boolean).join("\n");
  return sendMedia(ctx, r.cover ?? r.poster, { caption: text });
};
