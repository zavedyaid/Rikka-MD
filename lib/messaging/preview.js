import { channelContext, channelName } from "./channel.js";
import { config } from "../core/config.js";
import { randomReplyThumbnail } from "../core/utils.js";

/*
 * Kartu pratinjau (gaya link preview) lewat externalAdReply bawaan hyrox.
 * Kecil: gambar di kiri = gambar ACAK dari config/reply (berubah tiap kirim). Penuh: large = true (gambar besar).
 * Judul = nama bot, isi = nama channel. Dipakai balasan teks biasa (usage, error, dll).
 */
/*
 * LINK PREVIEW asli: kalau teks mengandung URL, ambil metadata halaman (og:title / og:description / og:image)
 * dan pakai sebagai kartu pratinjau — bukan sekadar nama bot. Hasil di-cache 10 menit per URL supaya
 * balasan beruntun tidak menembus halaman yang sama berulang. Gagal apa pun → null (pemanggil pakai kartu biasa).
 */
const linkCache = new Map();
const LINK_TTL = 10 * 60 * 1000;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;

const fetchBuf = async (url, ms = 6000, max = 2_000_000) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; WhatsAppBotLinkPreview/1.0)" } });
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.length <= max ? buf : buf.subarray(0, max);
};

const firstMatch = (html, ...names) => {
  for (const name of names) {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)["']`, "i"))
      ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`, "i"));
    if (m?.[1]) return m[1];
  }
  return undefined;
};

export const realLinkPreview = async (text) => {
  const url = text?.match(URL_RE)?.[0];
  if (!url) return null;
  const cached = linkCache.get(url);
  if (cached && Date.now() - cached.at < LINK_TTL) return cached.v;
  try {
    const html = (await fetchBuf(url)).toString("utf8");
    const title = firstMatch(html, "og:title", "twitter:title") ?? html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
    const description = firstMatch(html, "og:description", "twitter:description", "description");
    const imageUrl = firstMatch(html, "og:image", "og:image:secure_url", "twitter:image");
    const site = url.match(/https?:\/\/([^/]+)/)?.[1];
    if (!title && !description) return null;
    const thumbnail = imageUrl ? await fetchBuf(new URL(imageUrl, url).href, 6000, 1_500_000).catch(() => undefined) : undefined;
    const preview = {
      title: truncateText(title ?? site, 120),
      body: description ?? site,
      thumbnail,
      large: Boolean(thumbnail),
      url,
    };
    linkCache.set(url, { at: Date.now(), v: preview });
    if (linkCache.size > 64) for (const [k, v] of linkCache) if (Date.now() - v.at >= LINK_TTL) linkCache.delete(k);
    return preview;
  } catch {
    return null;
  }
};

const truncateText = (s, n) => {
  s = String(s).replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

export const previewCard = ({ large = false, url, sourceUrl, ...extra } = {}) => ({
  title: config.name,
  body: channelName(),
  thumbnail: randomReplyThumbnail(large ? 640 : 300),
  largeThumbnail: large,
  url: url ?? sourceUrl ?? config.social?.website ?? config.social?.github,
  ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined)),
});

/*
 * Payload untuk MENGEDIT pesan teks tanpa kehilangan label "diteruskan dari channel" + kartu pratinjau
 * (WhatsApp membuang keduanya kalau pesan hasil edit tidak membawanya lagi).
 */
export const editPayload = (key, text, extra = {}) => ({
  text,
  edit: key,
  contextInfo: channelContext(),
  externalAdReply: previewCard(),
  ...extra,
});
