import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, sendImages, clip, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Hentai (NekoPoi) — https://api.zavedya.id/playground
 *   GET /hentai/nekopoi/search → .nekopoi <judul>
 *   GET /hentai/nekopoi/latest → .nekopoi latest [section]
 *   GET /hentai/nekopoi/detail → .nekopoi detail <url>
 *   GET /nsfw/nekopoi          → .nekopoi legacy [section|judul]   (path lama)
 * 18+.
 */
const SECTIONS = ["recent", "hentai", "3d-hentai", "2d-animation", "jav", "jav-cosplay"];

const help = (pfx) =>
  [
    "🔞 *NekoPoi* (18+)",
    `• *${pfx}nekopoi* <judul> — cari`,
    `• *${pfx}nekopoi latest* [section] — rilis terbaru`,
    `   section: ${SECTIONS.join(" | ")}`,
    `• *${pfx}nekopoi detail* <url-rilis>`,
    `• *${pfx}nekopoi legacy* [section|judul] — lewat path lama /nsfw/nekopoi`,
  ].join("\n");

export default definePlugin({
  name: "nekopoi",
  aliases: ["nekopois"],
  category: "nsfw",
  description: "Jelajahi NekoPoi (18+)",
  usage: "nekopoi <judul|latest|detail|legacy>",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    if (!key) return ctx.reply(help(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "latest": {
          const data = await zapi("/hentai/nekopoi/latest", { section: (rest[0] ?? "recent").toLowerCase() });
          return render(ctx, `Terbaru (${data.section})`, data);
        }
        case "detail": {
          const url = rest.join(" ");
          if (!/^https?:/i.test(url)) return ctx.reply(`❌ Format: *${ctx.pfx}nekopoi detail* <url-rilis>`, { preview: {} });
          const d = await zapi("/hentai/nekopoi/detail", { url });
          const info = d.info ?? {};
          const sizes = (d.sizes ?? []).map((s) => `• ${s.quality ?? s.label ?? "?"} — ${s.size ?? s.url ?? ""}`).join("\n");
          const dl = (d.downloads ?? []).slice(0, 8).map((x) => `• ${x.quality ?? "-"} — ${x.host ?? ""}: ${x.url ?? ""}`).join("\n");
          const text = [
            `🔞 *${d.title}*`,
            rows([
              ["Parodi", info.parody],
              ["Produser", info.producers],
              ["Durasi", info.duration],
              ["Genre", info.genre],
            ]),
            sizes ? `\n📦 *Ukuran:*\n${sizes}` : null,
            dl ? `\n⬇️ *Download:*\n${dl}` : null,
          ].filter(Boolean).join("\n");
          return sendMedia(ctx, d.poster, { caption: text });
        }
        case "legacy": {
          const q = rest.join(" ").trim();
          const section = SECTIONS.includes(q.toLowerCase()) ? q.toLowerCase() : undefined;
          const data = await zapi("/nsfw/nekopoi", { ...(section ? { section } : q ? { q } : { section: "recent" }) });
          return render(ctx, `Legacy (/nsfw/nekopoi)`, data);
        }
        case "search":
          return render(ctx, `Hasil: ${rest.join(" ")}`, await zapi("/hentai/nekopoi/search", { query: rest.join(" ") }));
        default:
          return render(ctx, `Hasil: ${[sub, ...rest].join(" ")}`, await zapi("/hentai/nekopoi/search", { query: [sub, ...rest].join(" ") }));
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
  const text = [`🔞 *${title}* (${data.count ?? list.length})`, "", ...list.map((r, i) => `${i + 1}. ${clip(r.title, 80)}\n   ${r.url ?? ""}`)].join("\n");
  return sendImages(ctx, list.slice(0, 3).map((r) => r.thumbnail), text);
};
