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
import { bufferThumbnail } from "../core/utils.js";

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
    // teks + linkPreview (thumbnail kecil ikut), yang digambar klien sebagai kartu.
    const rich = body?.richLink;
    if (rich && typeof body === "object") {
      const thumb = Buffer.isBuffer(rich.image) ? bufferThumbnail(rich.image, 320) : null;
      const text = [rich.text, rich.url].filter(Boolean).join("\n");
      const payload = {
        text,
        ...(rich.url
          ? {
              linkPreview: {
                "matched-text": rich.url,
                title: rich.title,
                description: rich.description,
                ...(thumb ? { jpegThumbnail: thumb } : {}),
              },
            }
          : {}),
      };
      return originalSend(jid, channelOff || isStatus(jid) ? payload : withChannelLabel(payload), opts);
    }

    const card = cardOf(body);
    const mode = previewMode();

    if (card && mode === "link" && isPlainText(body) && !isStatus(jid)) {
      // Jalur resmi library: `linkPreview` — thumbnail diunggah (thumbnail-link) + dimensi diukur,
      // jadi kartunya besar dan tidak butuh URL di badan teks (matchedText/title yang dibaca klien).
      const link = linkOptionsFromCard(card);
      const payload = {
        text: body.text,
        linkPreview: {
          "matched-text": link.url,
          title: link.title,
          description: link.description,
          image: link.image,
          large: Boolean(card.largeThumbnail),
        },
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
