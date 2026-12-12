import { zapi, zheavy, sendMedia, truncate } from "../../lib/net/zapi.js";
import { bufferCover, getBuffer } from "../../lib/core/utils.js";
import { logger } from "../../lib/core/logger.js";
import { cardPayload } from "../../lib/cards/cards.js";
import { getUrlInfo } from "../../lib/core/baileys.js";
import { videoIdOf } from "../../lib/net/yt.js";
import yts from "yt-search";

/*
 * Helper bersama plugin YouTube (ytmp4/ytmp3api/ytplay) — https://api.zavedya.id/playground.
 *   GET /downloader/ytmp4   (v1) | /downloader/ytmp4v2  (v2)  → .ytmp4 <link> [360|480|720|1080] [v1]
 *   GET /downloader/ytmp3   (v1) | /downloader/ytmp3v2  (v2)  → .ytmp3api <link> [v1]   (audio via API)
 *   GET /downloader/ytplay  (v1) | /downloader/ytplayv2 (v2)  → .ytplay <judul> | .ytplay <link> (auto MP3 + lirik)
 */
export const LINK = /https?:\/\/\S+/i;
export const AUDIO_MAX_MIN = 25; // batas durasi biar tidak kepanjangan

// Bersihkan embel-embel judul YouTube: "(Official Music Video)", "[Lyrics]", "4K", dll.
export const cleanTitle = (text) =>
  String(text ?? "")
    .replace(/[(\[]\s*(official|music|lyric|lirik|audio|mv|m\/v|video|clip|hd|4k|8k|full|live|karaoke|remaster(ed)?|color coded|topic)[^)\]]*[)\]]/gi, " ")
    .replace(/\b(official\s*(music\s*)?(video|audio)|lyrics?\s*video|video\s*lirik|lirik|lyrics?)\b/gi, " ")
    .replace(/\s*[-–—]\s*topic\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

// Beberapa tebakan pasangan (artis, judul) dari judul video + channel.
export const lyricCandidates = (author, title) => {
  const cleaned = cleanTitle(title);
  const out = [];
  const parts = cleaned.split(/\s+[-–—]\s+/);
  if (author) {
    out.push([author, cleaned.replace(new RegExp(`^${author.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[-–—]?\\s*`, "i"), "").trim()]);
    out.push([author, cleaned]);
  }
  if (parts.length >= 2) {
    out.push([cleanTitle(parts[0]), cleanTitle(parts.slice(1).join(" "))]);
    out.push([cleanTitle(parts.slice(1).join(" ")), cleanTitle(parts[0])]);
  }
  return out.filter(([a, t]) => a && t && t.length > 1);
};

export const findLyrics = async (author, title) => {
  for (const [artist, song] of lyricCandidates(author, title).slice(0, 4)) {
    try {
      const d = await zapi("/search/lyric", { artist, title: song }, undefined, 120_000);
      if (d?.lyrics && String(d.lyrics).trim().length > 30) return d;
    } catch {
      /* coba tebakan berikutnya */
    }
  }
  return null;
};

// CDN thumbnail YouTube sesekali menolak burst dari IP server (429/403 sesaat) atau menjawab
// maxresdefault dengan placeholder 120×90 yang tetap berstatus 200. UA browser + jeda antar
// percobaan + tolak buffer terlalu kecil membuat unduhan sampul jauh lebih tahan banting.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const MIN_COVER_BYTES = 5000;

const fetchCover = async (url) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((ok) => setTimeout(ok, attempt * 1200));
    let buf = null;
    try {
      buf = await getBuffer(url, { headers: { "user-agent": UA }, timeout: 20_000 });
    } catch (err) {
      // 404 = thumbnail ini memang tidak ada untuk video tsb; percuma diulang.
      if (/HTTP 404/.test(String(err?.message))) return null;
    }
    if (buf && buf.length > MIN_COVER_BYTES) {
      const cover = bufferCover(buf, 1280);
      if (cover?.length > MIN_COVER_BYTES) return cover;
    }
  }
  return null;
};

// Sampul dari semua sumber YouTube yang mungkin, berurutan sampai ada yang berhasil.
export const ytCover = async (id, extra = []) => {
  const urls = [...new Set([
    id && `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    ...extra,
    id && `https://i.ytimg.com/vi/${id}/hq720.jpg`,
    id && `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
    id && `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    id && `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    id && `https://i.ytimg.com/vi/${id}/0.jpg`,
    id && `https://i.ytimg.com/vi_webp/${id}/hqdefault.webp`,
    id && `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  ].filter(Boolean))];
  for (const u of urls) {
    const cover = await fetchCover(u);
    if (cover) return { cover, url: u };
  }
  return { cover: null, url: null, tried: urls };
};

// Ambil satu lagu lengkap: 1 kartu link-preview (link web + gambar lagu + lirik) lalu audionya.
export const autoPlay = async (ctx, sock, url) => {
  ctx.react("🎧");
  const id = videoIdOf(url);
  const meta = (id ? await yts({ videoId: id }).catch(() => null) : null) ?? {};
  const author = meta.author?.name ?? null;

  // Batas durasi dicek SEBELUM produksi audio: server API mengunduh + mux file penuh,
  // jadi menolak lebih awal menghemat > 1 menit kerja sia-sia.
  const seconds = Number(meta.seconds) || 0;
  if (seconds > AUDIO_MAX_MIN * 60) {
    ctx.react("⚠️");
    return ctx.reply(`⚠️ Durasi ${meta.timestamp ?? "-"} terlalu panjang (maks ${AUDIO_MAX_MIN} menit).`);
  }

  // v1 (ytdl-core) mengunduh langsung dari googlevideo: cepat untuk lagu panjang.
  // v2 (Invidious) mem-proxy lewat instance publik yang lambat/flaky, jadi hanya
  // dipakai kalau v1 gagal.
  let audio;
  try {
    audio = await zheavy("/downloader/ytmp3", { url });
  } catch {
    audio = await zheavy("/downloader/ytmp3v2", { url });
  }
  const title = audio.title ?? meta.title ?? "YouTube";
  const name = cleanTitle(title);

  const lyrics = await findLyrics(author, title);
  const head = [`🎧 *${name}*`, author ? `👤 ${author}` : null, meta.timestamp ? `⏱️ ${meta.timestamp}` : null].filter(Boolean).join("\n");
  const body = lyrics ? `\n\n📜 *Lirik — ${cleanTitle(lyrics.title) || name}*\n${truncate(String(lyrics.lyrics), 3500)}` : "\n\n📜 Liriknya tidak ketemu.";

  // Kartu = richLink ("link preview" asli). Gambar = sampul video, link = website bot.
  // URL wajib unik per pesan (?card=&v=) — WhatsApp menyimpan thumbnail preview per-URL, jadi
  // tanpa itu semua lagu menampilkan gambar yang sama. WA juga menyisipkan URL ini ke badan teks.
  const thumbUrl = audio.thumbnail ?? meta.image ?? meta.thumbnail;
  // 16:9 + high quality: sampul di-crop 16:9, diunggah lewat highQualityThumbnail supaya
  // WhatsApp menggambar kartu pratinjau besar (bukan bubble lampiran gambar).
  // Sampul: semua sumber YouTube dicoba berurutan; kalau semuanya gagal kartu tetap dikirim
  // memakai URL video (klien mengambil og:image = thumbnail YouTube), jangan pernah pakai
  // aset bot untuk kartu lagu.
  const { cover, tried } = await ytCover(id, [thumbUrl, meta.image, meta.thumbnail]);
  if (!cover) logger.warn(`[ytplay] sampul gagal diunduh: ${tried.join(", ") || "(tidak ada url)"}`);
  // Kartu gagal dikirim (mis. tipe media ditolak WA) tidak boleh membatalkan audionya.
  if (cover) {
    // Kartu memakai URL YouTube ASLI sebagai matched-text: klien YouTube memang punya
    // og:image = thumbnail video, jadi kartunya tidak bergantung pada halaman zavedya.id.
    const ytUrl = id ? `https://www.youtube.com/watch?v=${id}` : url;
    await sock
      .sendMessage(ctx.chatId, cardPayload(cover, { text: head + body, title: name, body: author ?? "YouTube", url: ytUrl, style: "preview", large: true }))
      .catch((err) => logger.warn(`[ytplay] kartu gagal dikirim: ${err.message}`));
  } else {
    // Tanpa sampul lokal: ambil metadata halaman video (judul + og:image = thumbnail)
    // lewat library, lalu kirim link preview kecil. Tidak pakai aset bot untuk kartu lagu.
    const ytUrl = id ? `https://www.youtube.com/watch?v=${id}` : url;
    const info = await getUrlInfo?.(ytUrl, { thumbnailWidth: 192, fetchOpts: { timeout: 15_000 } }).catch(() => undefined);
    await sock
      .sendMessage(ctx.chatId, {
        text: `${head + body}\n${ytUrl}`,
        linkPreview: {
          "matched-text": ytUrl,
          title: info?.title ?? name,
          description: info?.description ?? author ?? "YouTube",
          jpegThumbnail: info?.jpegThumbnail,
        },
      })
      .catch((err) => logger.warn(`[ytplay] kartu cadangan gagal dikirim: ${err.message}`));
  }

  // Audio tanpa caption (WhatsApp tidak mendukung caption di pesan audio).
  // /api/dl bisa 502 sebentar (retry-after 60 dari sumber) → coba ulang sebelum jatuh ke link teks.
  let sent = false;
  for (let attempt = 0; attempt < 3 && !sent; attempt++) {
    if (attempt) await new Promise((ok) => setTimeout(ok, 15_000));
    sent = await sendMedia(ctx, audio.downloadUrl, { linkFallback: attempt === 2 });
  }
  if (!sent) ctx.react("⚠️");
  else ctx.react("✅");
  return;
};
