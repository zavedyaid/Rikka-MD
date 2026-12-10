import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, sendImages, clip, rows } from "../../lib/net/zapi.js";
import { getBuffer } from "../../lib/core/utils.js";
import { imagesToPdf } from "../../lib/messaging/pdf.js";

/*
 * Endpoint Manga (Komiku) — https://api.zavedya.id/playground
 *   GET /manga/komiku/search  → .komiku <judul>
 *   GET /manga/komiku/latest  → .komiku latest
 *   GET /manga/komiku/detail  → .komiku detail <slug>
 *   GET /manga/komiku/chapter → .komiku chapter <slug|url> <nomor> [--img]
 * Nama command = nama sumber (seperti .otakudesu / .mangadex).
 *
 * chapter default → SATU PDF semua halaman; `--img` → halaman dikirim sebagai album gambar.
 */

const HELP = (pfx) =>
  [
    "🗾 *Komiku (komiku.org)*",
    `• *${pfx}komiku* <judul> — cari manga/manhwa`,
    `• *${pfx}komiku latest* — chapter paling baru`,
    `• *${pfx}komiku detail* <slug> — detail + daftar chapter`,
    `• *${pfx}komiku chapter* <slug|url> <nomor> — semua halaman jadi PDF`,
    `• *${pfx}komiku chapter* <slug|url> <nomor> --img — halaman jadi gambar (album)`,
  ].join("\n");

// Tabel info Komiku memakai key berakhiran ":" ("status:", "author alternatif:") — samakan dulu.
const info = (table, key) => {
  const found = Object.entries(table ?? {}).find(
    ([k]) => k.replace(/:$/, "").trim().toLowerCase() === key,
  );
  const value = found?.[1] ? String(found[1]).replace(/\s*\n\s*/g, ", ").trim() : "";
  return value || null;
};

const line = (m) =>
  `*${clip(m.title, 60)}*\n   _${[m.type, m.latestChapter].filter(Boolean).join(" • ")}_ · \`${m.slug}\``;

const listMsg = (title, list, perPage = 6) => {
  const items = (list ?? []).slice(0, perPage);
  if (!items.length) return null;
  return [`🗾 *${title}*`, "", ...items.map((m, i) => `${i + 1}. ${line(m)}`)].join("\n");
};

export default definePlugin({
  name: "komiku",
  aliases: ["komik"],
  category: "manga",
  description: "Baca manga & manhwa dari Komiku (cari, detail, chapter, update terbaru)",
  usage: "komiku <judul|latest|detail|chapter>",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    const query = rest.join(" ").trim();
    const label = `${ctx.pfx}komiku`;

    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    const doSearch = async (q) => {
      const d = await zapi("/manga/komiku/search", { query: q });
      const text = listMsg(`Hasil: ${d.query}`, d.results);
      if (!text) return ctx.reply(`❌ "${q}" tidak ditemukan.`, { preview: {} });
      return sendMedia(ctx, (d.results ?? [])[0]?.thumbnail, { caption: text });
    };

    try {
      switch (key) {
        case "search": {
          if (!query) return ctx.reply(`❌ Format: *${label}* <judul>`, { preview: {} });
          return doSearch(query);
        }
        case "latest": {
          const d = await zapi("/manga/komiku/latest", {});
          const text = listMsg("Update terbaru Komiku", d.results, 8);
          if (!text) return ctx.reply("📭 Kosong.", { preview: {} });
          return sendMedia(ctx, (d.results ?? [])[0]?.thumbnail, { caption: text });
        }
        case "detail": {
          if (!query) return ctx.reply(`❌ Format: *${label} detail* <slug>`, { preview: {} });
          const d = await zapi("/manga/komiku/detail", { slug: query });
          const chapters = (d.chapters ?? []).slice(0, 10);
          const text = [
            `🗾 *${d.title}*`,
            rows([
              ["Status", info(d.info, "status")],
              ["Tipe", info(d.info, "tipe")],
              ["Author", info(d.info, "author")],
              ["Genre", (d.genres ?? []).join(", ")],
              ["Total chapter", d.totalChapters],
            ]),
            "",
            clip(d.synopsis, 600),
            chapters.length
              ? `\n📖 *Chapter terbaru:*\n${chapters.map((c) => `• ${clip(c.title, 50)}${c.date ? ` _(${c.date})_` : ""}`).join("\n")}`
              : null,
            `\nBaca: *${label} chapter* ${d.slug} <nomor>`,
          ].filter(Boolean).join("\n");
          return sendMedia(ctx, d.thumbnail, { caption: text });
        }
        case "chapter": {
          const imgFlag = /(?:^|\s)--img(?:\s|$)/i.test(query);
          const spec = query.replace(/(?:^|\s)--img(?:\s|$)/i, " ").replace(/\s+/g, " ").trim();
          if (!spec) return ctx.reply(`❌ Format: *${label} chapter* <slug|url> <nomor> [--img]`, { preview: {} });
          const [first, ...tail] = spec.split(/\s+/);
          const num = tail.join("");

          // URL chapter asli = {slug}-chapter-{nomor}; kalau sukses komposisi ini langsung dipakai (1 request).
          const composed = /^https?:\/\//i.test(first)
            ? first
            : /chapter/i.test(first)
              ? `https://komiku.org/${first.replace(/\/+$/, "")}/`
              : num
                ? `https://komiku.org/${first}-chapter-${num}/`
                : null;

          let url = composed;
          if (!url) {
            // Tanpa nomor: ambil chapter paling baru dari halaman detail.
            const d = await zapi("/manga/komiku/detail", { slug: first });
            url = (d.chapters ?? [])[0]?.url;
            if (!url) return ctx.reply(`📭 Belum ada chapter untuk *${d.title}*.`, { preview: {} });
          }

          let data;
          try {
            data = await zapi("/manga/komiku/chapter", { url });
          } catch (err) {
            // Komposisi slug salah (judul dengan slug ganjil) → cari URL aslinya lewat detail.
            if (!num || !/^\d+(\.\d+)?$/.test(num)) throw err;
            const d = await zapi("/manga/komiku/detail", { slug: first });
            const match = (d.chapters ?? []).find((c) => new RegExp(`chapter\\s*${num}\\b`, "i").test(c.title));
            if (!match) throw err;
            data = await zapi("/manga/komiku/chapter", { url: match.url });
          }

          const images = data.images ?? [];
          if (!images.length) return ctx.reply("📭 Halaman tidak tersedia.", { preview: {} });

          const title = data.title ?? first;
          const total = data.totalImages ?? images.length;
          // Info chapter dikirim sebagai kartu linkPreview (tanpa label channel), lalu halamannya menyusul.
          await ctx.reply(`📄 *${title}* — ${total} halaman`, { preview: {}, channel: false }).catch(() => {});

          // `--img` → SEMUA halaman jadi satu album gambar.
          if (imgFlag) return sendImages(ctx, images, "", images.length, { channel: false, album: true });

          // default → SATU PDF berisi semua halaman (tanpa batas 10).
          const bufs = [];
          for (const u of images) {
            const buf = await getBuffer(u, { timeout: 120_000 }).catch(() => null);
            if (buf) bufs.push(buf);
          }
          if (!bufs.length) return ctx.reply("📭 Halaman tidak bisa diunduh.", { preview: {} });
          const pdf = await imagesToPdf(bufs);
          const base = String(data.slug ?? title).replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "komiku";
          return ctx.reply(pdf, { fileName: `${base}.pdf`, channel: false });
        }
        default: {
          // .komiku <judul> juga langsung mencari.
          return doSearch([sub, ...rest].join(" ").trim());
        }
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
