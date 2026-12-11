import { api, ApiError } from "./api.js";
import { getBuffer, sniff, truncate } from "../core/utils.js";
import { uploadImage } from "../messaging/upload.js";

/*
 * Pembungkus tipis untuk Zavedya API (https://api.zavedya.id) dipakai oleh semua plugin
 * hasil pemetaan endpoint di https://api.zavedya.id/playground.
 *
 * PENTING: API ini MENOLAK parameter di query string ("must be sent in the request
 * body") dan endpoint GET pun menerima POST dengan JSON body. Karena itu SEMUA
 * panggilan di sini memakai POST + JSON body — `zapi`/`zget`/`zpost` identik.
 *
 *   const data = await zapi("/anime/anilist/search", { query: "naruto", perpage: 5 });
 *   const data = await zapi("/tools/weather", { city: "Jakarta" }, "custom"); // API bernama
 */

export const zapi = (path, data, name, timeout) => api.post(`/${String(path).replace(/^\/+/, "")}`, data ?? {}, undefined, name, timeout);
export const zget = zapi;
export const zpost = zapi;

// Endpoint yang memproses media di server (unduh + mux ffmpeg) bisa makan > 60 dtk:
// batas bawaan API_TIMEOUT memutusnya di tengah jalan → "The API took too long to respond".
// Pakai batas panjang untuk jalur downloader; endpoint ringan tetap 60 dtk.
export const HEAVY_TIMEOUT = 180_000;
export const zheavy = (path, data, name) => zapi(path, data, name, HEAVY_TIMEOUT);

// Angka gaya Indonesia (1.234.567).
export const nf = (n) => Number(n ?? 0).toLocaleString("id-ID");

// Potong teks satu-baris supaya muat di daftar WhatsApp.
export const clip = (value, max = 90) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

// Detik → "1:02:03" / "4:33".
export const clock = (total) => {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

// Baris "• label : nilai", membuang nilai kosong.
export const rows = (pairs) => pairs.filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `• ${k}: ${v}`).join("\n");

// Daftar bernomor "1. teks".
export const numbered = (list) => list.map((line, i) => `${i + 1}. ${line}`).join("\n");

export { ApiError };

/*
 * Kirim media dari URL: diunduh dulu ke buffer lalu dikirim (sniff di lib menebak
 * jenisnya: gambar / video / audio / dokumen). Gagal unduh → kirim link teks.
 *
 * Catatan audio: pesan audio WhatsApp TIDAK mendukung caption, dan Baileys galak
 * kalau audio disertai caption → makanya caption dikirim sebagai teks terpisah
 * lebih dulu, lalu audionya tanpa caption (pola yang sama seperti .tomp3).
 */
export const sendMedia = async (ctx, url, { caption = "", fileName, ptt, linkFallback = true, channel = true } = {}) => {
  if (!url) {
    await ctx.reply(caption || "❌ Media tidak tersedia.");
    return false;
  }
  let buffer;
  try {
    buffer = await getBuffer(url, { timeout: 120_000 });
  } catch {
    // Gagal unduh → kirim link sebagai jalan terakhir (matikan dengan { linkFallback: false }).
    if (linkFallback) await ctx.reply([caption, url].filter(Boolean).join("\n"));
    return false;
  }

  const { type, mime } = sniff(buffer);
  if (type === "audio") {
    if (caption) await ctx.reply(caption, { preview: {} }).catch(() => {});
    await ctx.reply({ audio: buffer, mimetype: mime, ...(ptt !== undefined ? { ptt } : {}), ...(channel === false ? { channel: false } : {}) });
    return true;
  }
  await ctx.reply(buffer, { caption, ...(fileName ? { fileName } : {}), ...(channel === false ? { channel: false } : {}) });
  return true;
};

/*
 * Beberapa gambar sekaligus (galeri). Caption hanya di gambar pertama; maks 10
 * supaya tidak dianggap spam. Gagal satu → dilewati.
 *
 * opts.album = true → kirim sebagai SATU album (grid) alih-alih satu-satu.
 * Album butuh buffer (bukan URL), jadi semuanya diunduh dulu; kalau tersisa
 * kurang dari 2 gambar yang berhasil, jatuh balik ke kirim satu-satu.
 *
 * Fork repo ini = @rexxhayanasi/elaina-baileys (satu pintu: lib/core/baileys.js) dan
 * mendukung sugar `sendMessage(jid, { album: [...], delayMs })`. (Fork @kelvdra/baileys
 * TIDAK — di sana album lewat `sock.sendAlbumMessage`.) `album` tidak ada di
 * LABEL_KINDS withChannelLabel, jadi tidak bawa label "diteruskan dari channel".
 * Caption ditempel di item pertama; caption level-album SENGAJA tidak dipakai (itu fingerprint wire).
 */
export const sendImages = async (ctx, urls, caption = "", max = 10, opts = {}) => {
  const list = (urls ?? []).filter(Boolean).slice(0, max);
  if (!list.length) return ctx.reply(caption || "❌ Tidak ada gambar.");
  const { album = false, channel = true } = opts;
  const sock = ctx.sock;

  if (album && list.length > 1 && typeof sock?.sendMessage === "function") {
    const buffers = [];
    for (const url of list) {
      const buf = await getBuffer(url, { timeout: 120_000 }).catch(() => null);
      if (buf) buffers.push(buf);
    }
    if (buffers.length > 1) {
      // elaina membaca `delayMs` dari argumen KETIGA (options), bukan dari content.
      await sock.sendMessage(
        ctx.chatId,
        {
          album: buffers.map((image, i) => ({ image, ...(i === 0 && caption ? { caption } : {}) })),
          ...(channel === false ? { channel: false } : {}),
        },
        { delayMs: 500 },
      );
      return;
    }
  }

  let first = true;
  for (const url of list) {
    await sendMedia(ctx, url, { caption: first ? caption : "", channel }).catch(() => {});
    first = false;
  }
};

/*
 * Ambil URL gambar publik untuk endpoint AI Vision (to-ghibli, to-figure, image-edit, img-to-video):
 *   - argumen berupa link (https://…) → dikembalikan apa adanya
 *   - gambar yang di-reply / dikirim bersama command → diunggah ke cdn
 * Mengembalikan null bila tidak ada gambar.
 */
export const imageUrlOf = async (ctx) => {
  const link = (ctx.argsStr?.match(/https?:\/\/\S+/i) ?? ctx.quotedText?.match(/https?:\/\/\S+/i))?.[0];
  if (link) return link;
  const media = ctx.hasMedia ? await ctx.fetchMedia().catch(() => null) : null;
  if (media?.kind === "image") return uploadImage(media.buffer, { mimetype: media.mimetype });
  return null;
};

export { truncate };
