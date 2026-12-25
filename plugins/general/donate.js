import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { definePlugin } from "../../lib/core/plugins.js";
import { deliver } from "../../lib/messaging/interactive.js";

/*
 * Donasi = SATU pesan produk katalog WhatsApp (tombol "Lihat katalog" membuka halaman produk).
 * Atur di config.json → "donate":
 *   catalog     : link produk katalog, mis. "https://wa.me/p/<idProduk>/<nomorBisnis>"
 *   title       : judul produk di kartu (default "Donasi - Seikhlasnya")
 *   description : deskripsi produk di kartu
 *   text        : kalimat pembuka di isi pesan
 *   accounts    : [{ "text": "📋 DANA", "code": "0812…" }]   → nomor tampil di isi pesan
 *   links       : [{ "text": "💖 Saweria", "url": "https://…" }] → tampil di isi pesan
 *   price       : (opsional) harga di kartu produk, Rupiah; kosong = 0 (seikhlasnya)
 * Gambar produk = gambar dari link katalog (og:image-nya, biasanya QRIS). Kalau fetch gagal,
 * fallback ke assets/qris.jpg|png → assets/thumbnail.jpg → gambar acak assets/thumbnail/.
 */
import { readFileSync } from "node:fs";
const CATALOG = /wa\.me\/p\/(\d+)\/(\d+)/;

const IMG_RE = /\.(jpe?g|png|webp)$/i;

// Gambar produk = gambar katalog itu sendiri (og:image dari link katalog, biasanya QRIS).
// Di-cache di memori supaya tidak fetch tiap kirim. Gagal fetch → fallback ke file lokal.
const OG_IMAGE = /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i;
const OG_IMAGE_ALT = /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i;
const CACHE_MS = 6 * 60 * 60 * 1000;
let imgCache = { buf: null, at: 0 };
const catalogImage = async (catalog) => {
  if (imgCache.buf && Date.now() - imgCache.at < CACHE_MS) return imgCache.buf;
  try {
    const html = await (await fetch(catalog, { headers: { "user-agent": "WhatsApp/2.23" } })).text();
    const m = html.match(OG_IMAGE) ?? html.match(OG_IMAGE_ALT);
    if (!m) throw new Error("og:image tidak ditemukan");
    const res = await fetch(m[1].replace(/&amp;/g, "&"), { headers: { "user-agent": "WhatsApp/2.23" } });
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw new Error("gambar katalog kosong");
    imgCache = { buf, at: Date.now() };
    return buf;
  } catch {
    return imgCache.buf ?? null;
  }
};

const localImage = (dirs) => {
  for (const dir of dirs) {
    for (const name of ["qris.jpg", "qris.jpeg", "qris.png", "thumbnail.jpg"]) {
      const file = path.join(dir, name);
      if (existsSync(file)) return file;
    }
  }
  for (const dir of dirs) {
    const pool = path.join(dir, "thumbnail");
    try {
      const files = readdirSync(pool).filter((f) => IMG_RE.test(f));
      if (files.length) return path.join(pool, files[Math.floor(Math.random() * files.length)]);
    } catch {
      /* folder tidak ada → lanjut */
    }
  }
  return undefined;
};

const bare = (label) => label.replace(/^[^\p{L}\p{N}]+/u, "");

export default definePlugin({
  name: "donate",
  aliases: ["donasi"],
  category: "general",
  description: "Dukung pengembangan bot (katalog donasi)",
  async run({ ctx, sock, config }) {
    const donate = config.donate ?? {};
    const title = donate.title ?? "Donasi - Seikhlasnya";
    const accounts = donate.accounts ?? [];
    const links = donate.links ?? [];

    const body = [
      `*${title}*`,
      donate.text ?? "Terima kasih sudah mendukung bot ini ❤️",
      ...(accounts.length ? ["", ...accounts.map((a) => `• ${bare(a.text)}: ${a.code}`)] : []),
      ...(links.length ? ["", ...links.map((l) => `• ${bare(l.text)}: ${l.url}`)] : []),
    ].join("\n");

    const match = String(donate.catalog ?? "").match(CATALOG);
    if (!match) return ctx.reply(body); // katalog belum diatur → teks biasa
    const [, productId, ownerNumber] = match;

    // Gambar produk = gambar dari link katalog (og:image, biasanya QRIS). Gagal → fallback file lokal
    // (assets/qris.* → assets/thumbnail.jpg → acak dari assets/thumbnail/). WAJIB ada gambar: kalau
    // productImage kosong, library crash "Cannot use 'in' operator to search for 'stream' in undefined".
    const dirs = [config.paths.assets, config.paths.config].filter(Boolean);
    let imageBuffer = await catalogImage(donate.catalog);
    if (!imageBuffer) {
      const local = localImage(dirs);
      imageBuffer = local ? readFileSync(local) : undefined;
    }

    // Kalau kartu katalog gagal dikirim (WA kadang nolak product message), jangan crash — kirim teks donasi biasa.
    try {
      await deliver(
        sock,
        ctx.chatId,
        {
          ...(imageBuffer && { image: imageBuffer }),
          body,
          footer: config.name,
          product: {
            currencyCode: "IDR",
            title,
            description: donate.description ?? "Berapapun donasinya",
            priceAmount1000: Math.round((donate.price ?? 0) * 1000),
            productId,
            productImageCount: imageBuffer ? 1 : 0,
            signedUrl: donate.catalog,
            url: donate.catalog,
          },
          businessOwnerJid: `${ownerNumber}@s.whatsapp.net`,
        },
        { quoted: await ctx.quote() },
        "Katalog donasi",
      );
    } catch (err) {
      await ctx.reply(`${body}\n\n_(${err.message} — katalog belum aktif, tampil teks biasa)_`);
    }
  },
});
