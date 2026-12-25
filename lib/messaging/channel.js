/*
 * lib/channel.js — pembungkus sock.sendMessage (dipasang sekali saat boot lewat patchChannel).
 *
 * Mengatur tiga hal, masing-masing di bagian sendiri:
 *   A. Label "diteruskan dari channel"            (config.newsletterJid / ChannelName)
 *   B. Kartu pratinjau (externalAdReply → link)   (config.features.previewCard)
 *   C. Tanda "AI" di bawah pesan                   (config.features.aiBadge)
 *
 * previewCard:
 *   "link" / tidak diisi → kirim sebagai link preview kecil (lib/linkpreview.js)
 *   "off" / false        → tanpa kartu; kartu besar jadi gambar + caption
 *   "ad" / true          → externalAdReply seperti dulu (bisa dibuang WA konsumer)
 *
 * aiBadge: "private" | "all" | "off" (bawaan OFF) · per pesan: { ai: false }
 * PENTING: node <bot biz_bot="1"/> hanya untuk akun WhatsApp Business. Dari nomor pribadi,
 * WhatsApp membuang pesan biasa (teks/gambar/video) yang membawanya tanpa error sama sekali
 * — sendMessage tetap resolve tapi pesan tak pernah sampai. Jadi bawaannya off.
 */
import { config } from "../core/config.js";
import { bufferFit, bufferThumbnail } from "../core/utils.js";
import { prepareWAMessageMedia } from "../core/baileys.js";

const isStatus = (jid) => typeof jid === "string" && jid.endsWith("@broadcast");

/* ── A. Label channel ─────────────────────────────────────────────────────────────────── */
const channelName = () => config.ChannelName ?? config.name;
const channelUrl = () => (/^https?:\/\//i.test(config.channel ?? "") ? config.channel : null);

const channelContext = () =>
  config.newsletterJid
    ? {
        isForwarded: true,
        forwardingScore: 1,
        forwardedNewsletterMessageInfo: {
          newsletterJid: config.newsletterJid,
          newsletterName: channelName(),
          serverMessageId: -1,
        },
      }
    : {};

const LABEL_KINDS = ["text", "image", "video", "audio", "document", "sticker", "contacts", "location"];
const LABEL_SKIP = ["react", "delete", "edit", "forward", "poll", "groupInvite", "pin", "disappearingMessagesInChat"];

const withChannelLabel = (content) => {
  if (!content || typeof content !== "object") return content;
  if (LABEL_SKIP.some((k) => k in content)) return content;
  if (!LABEL_KINDS.some((k) => k in content)) return content;
  return { ...content, contextInfo: { ...channelContext(), ...content.contextInfo } };
};

/* ── B. Kartu pratinjau ───────────────────────────────────────────────────────────────── */
export const previewMode = () => {
  const v = config.features?.previewCard;
  if (v === true || v === "ad") return "ad";
  if (v === false || v === "off") return "off";
  return "link";
};

const cardOf = (content) => content?.externalAdReply ?? content?.contextInfo?.externalAdReply ?? null;

const isPlainText = (content) =>
  typeof content?.text === "string" && !content.edit && !("image" in content) && !("video" in content);

// Hapus kartu externalAdReply dari isi pesan (apa pun modenya selain "ad").
const withoutCard = (content) => {
  const { externalAdReply, ...rest } = content;
  if (!rest.contextInfo?.externalAdReply) return rest;
  const { externalAdReply: _dropped, ...contextInfo } = rest.contextInfo;
  return { ...rest, contextInfo };
};

// Kartu besar → gambar + caption (mode "off").
const cardAsImage = (content, card) => ({
  image: card.thumbnail,
  caption: content.text,
  ...(content.mentions && { mentions: content.mentions }),
  contextInfo: { ...content.contextInfo, isForwarded: false, forwardingScore: 0, forwardedNewsletterMessageInfo: undefined },
});

// URL bawaan balasan (GitHub) diberi penanda waktu supaya preview-nya tidak dipakai ulang.
const freshUrl = (url) =>
  url && (url === config.social?.github || url === config.social?.website)
    ? `${url}?c=${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    : url;

const linkOptionsFromCard = (card) => ({
  url: freshUrl(card.url ?? card.sourceUrl ?? channelUrl() ?? config.social?.github),
  title: card.title,
  description: card.body ?? card.description,
  image: Buffer.isBuffer(card.thumbnail) ? card.thumbnail : undefined,
  // Kartu = gambar 1280×720; kalau dipaksa 200px hasilnya tidak terbaca. Thumbnail kartu 640px.
  thumbSize: card.largeThumbnail ? 640 : undefined,
  // URL WAJIB ada di dalam teks, kalau tidak WhatsApp tidak menggambar kartunya sama sekali.
  appendUrl: true,
});

/*
 * Thumbnail pratinjau: jpegThumbnail kecil + highQualityThumbnail hasil unggah ke media WA.
 * Tanpa highQualityThumbnail (directPath + width/height), klien hanya punya thumbnail kecil
 * dan menggambarnya seperti lampiran doc image. Dengan itu, kartu digambar besar mengikuti
 * rasio gambar yang diunggah. Rasio ASLI dipertahankan (bufferFit): kartu 16:9 tetap 16:9,
 * soal tebak gambar 1:1 tetap 1:1 — dulu dipotong paksa 16:9 sehingga gambar terpotong.
 */
export const previewThumbnail = async (sock, image, width = 640) => {
  if (!Buffer.isBuffer(image)) return {};
  const cover = bufferFit(image, width, width);
  const small = bufferThumbnail(cover, 192);
  if (!sock.waUploadToServer || !prepareWAMessageMedia) return { jpegThumbnail: small };
  try {
    const { imageMessage } = await prepareWAMessageMedia(
      { image: cover },
      { upload: sock.waUploadToServer, mediaTypeOverride: "thumbnail-link" },
    );
    return {
      // 192px (bukan 32px bawaan imageMessage) supaya kalau klien gagal memuat highQualityThumbnail
      // yang tampil tetap sampul lagu yang jelas, bukan kotak blur.
      jpegThumbnail: small,
      highQualityThumbnail: imageMessage,
    };
  } catch (err) {
    console.warn("[card] unggah thumbnail preview gagal:", err.message);
    return { jpegThumbnail: small };
  }
};

const previewOf = async (sock, { url, title, description, image }) => {
  // Kartu tanpa gambar: jangan tempel URL ke teks. URL yang ada di badan teks memicu preview
  // otomatis di klien, dan preview itu mengambil og:image halaman (logo situs), bukan sampul kita.
  if (!Buffer.isBuffer(image)) return { title, description };
  return { "matched-text": url, title, description, ...(await previewThumbnail(sock, image)) };
};

/* ── C. Tanda AI ──────────────────────────────────────────────────────────────────────── */
const AI_NODE = { tag: "bot", attrs: { biz_bot: "1" } };
const BADGE_KINDS = ["text", "image", "video", "document"];
const BADGE_SKIP = ["react", "delete", "edit", "forward", "poll", "pin", "groupInvite", "disappearingMessagesInChat"];
// Pesan dengan tombol / daftar tidak boleh membawa node tambahan, karena bisa membuatnya gagal dikirim.
const INTERACTIVE = ["nativeFlow", "buttons", "templateButtons", "interactiveButtons", "interactiveMessage", "listMessage", "sections", "footer", "optionText", "carousel"];

const wantsBadge = (jid, content, options, aiOff) => {
  const mode = config.features?.aiBadge ?? "off";
  if (mode === "off" || mode === false || aiOff) return false;
  if (typeof jid !== "string" || isStatus(jid) || jid.endsWith("@newsletter")) return false;
  if (jid.endsWith("@g.us") && mode !== "all") return false;
  if (!content || typeof content !== "object") return false;
  if (BADGE_SKIP.some((k) => k in content) || INTERACTIVE.some((k) => k in content)) return false;
  if (!BADGE_KINDS.some((k) => k in content)) return false;
  return !(options.additionalNodes ?? []).some((n) => n?.tag === "bot");
};

// Kartu bergambar (imagePayload) — ditandai contextInfo isForwarded:false tanpa label channel.
const isCardImage = (content) =>
  Boolean(content?.image && content?.caption && content?.contextInfo?.isForwarded === false && !content.contextInfo.forwardedNewsletterMessageInfo);

/* ── Pembungkus utama ─────────────────────────────────────────────────────────────────── */
export const patchChannel = (sock) => {
  const originalSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options = {}) => {
    // 1. ai: false / channel: false dibuang dari isi pesan dan dicatat sebagai flag
    const aiOff = content?.ai === false;
    const channelOff = content?.channel === false;
    let body = content;
    if (body && typeof body === "object" && ("ai" in body || "channel" in body)) {
      const { ai: _ai, channel: _channel, ...clean } = body;
      body = clean;
    }

    // 1b. Kartu bergambar: WhatsApp membuang pesan image + caption diam-diam (sendMessage sukses,
    // pesan tak pernah sampai). Gambar dikirim TANPA caption, teksnya dikirim terpisah setelahnya.
    if (!isStatus(jid) && isCardImage(body)) {
      const { caption, ...image } = body;
      try {
        const sent = await originalSend(jid, channelOff ? image : withChannelLabel(image), options);
        if (caption) await originalSend(jid, channelOff ? { text: caption, mentions: body.mentions } : withChannelLabel({ text: caption, mentions: body.mentions }), { quoted: options.quoted });
        return sent;
      } catch (err) {
        console.warn("[card] kirim gambar gagal:", err.message);
      }
    }

    // 2. tanda AI
    const badge = wantsBadge(jid, body, options, aiOff);
    const opts = badge
      ? { ...options, additionalNodes: [...(options.additionalNodes ?? []), AI_NODE] }
      : options;

    // 3. kartu pratinjau
    // richLink (lib/cards/cards.js gaya "preview", .menu, .ytplay) BUKAN key yang
    // dikenal fork Baileys ini: prepareWAMessageMedia tidak menemukan media type
    // dan melempar "Invalid media type". Terjemahkan ke bentuk resmi library:
    // teks + linkPreview (thumbnail 16:9 diunggah → kartu besar).
    const rich = body?.richLink;
    if (rich && typeof body === "object") {
      const preview = await previewOf(sock, { url: rich.url, title: rich.title, description: rich.description, image: rich.image });
      // URL hanya ditempel ke teks kalau kartu benar-benar punya thumbnail. URL di badan teks
      // memicu preview otomatis dari og:image halaman (logo bot di zavedya.id) saat thumbnail
      // kita tidak ada — itu yang bikin kartu lagu tampil sebagai gambar bot.
      const hasThumb = Boolean(preview.jpegThumbnail);
      const text = hasThumb && rich.url ? [rich.text, rich.url].filter(Boolean).join("\n") : rich.text;
      // Kartu tanpa URL (hanya gambar): matched-text diisi supaya klien tetap menggambar kartunya.
      if (hasThumb && !preview["matched-text"]) preview["matched-text"] = rich.text?.slice(0, 80) || rich.title;
      const payload = {
        text,
        ...(hasThumb && (rich.url || rich.title) ? { linkPreview: preview } : {}),
      };
      return originalSend(jid, channelOff || isStatus(jid) ? payload : withChannelLabel(payload), opts);
    }

    const card = cardOf(body);
    const mode = previewMode();

    if (card && mode === "link" && isPlainText(body) && !isStatus(jid)) {
      const link = linkOptionsFromCard(card);
      const payload = {
        text: body.text,
        linkPreview: await previewOf(sock, link),
        ...(body.mentions && { mentions: body.mentions }),
      };
      // { channel: false } harus bebas label di jalur kartu juga (bukan cuma teks polos).
      return originalSend(jid, channelOff ? payload : withChannelLabel(payload), opts);
    }

    if (card && mode === "off") {
      if (isPlainText(body) && card.largeThumbnail && Buffer.isBuffer(card.thumbnail)) {
        return originalSend(jid, cardAsImage(body, card), opts);
      }
      body = withoutCard(body);
    }

    if (card && mode === "link") {
      body = withoutCard(body); // pesan non-teks (gambar, video, dll) tidak punya link preview
    }

    // 4. label channel, lalu kirim (channel: false → tanpa label)
    return originalSend(jid, isStatus(jid) || channelOff ? body : withChannelLabel(body), opts);
  };

  return sock;
};
