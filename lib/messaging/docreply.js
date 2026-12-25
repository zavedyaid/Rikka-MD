/*
 * docreply.js — balasan teks dikirim sebagai "doc image": satu pesan DOKUMEN yang
 * membawa thumbnail gambar + caption berisi teks aslinya.
 *
 * Kenapa: bubble teks biasa tidak punya gambar; pesan gambar + caption justru sering
 * dibuang WhatsApp (lihat catatan di lib/messaging/channel.js). Dokumen dengan
 * mimetype gambar + jpegThumbnail tampil sebagai bubble bergambar dan caption-nya
 * tetap utuh sampai batas panjang pesan.
 *
 * Matikan lewat config.json → features.docImageReply = false.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "../core/config.js";
import { randomReplyThumbnail } from "../core/utils.js";

// Batas aman panjang teks WhatsApp; di atas ini balasan jatuh ke teks biasa.
export const DOC_TEXT_MAX = 60_000;

let docBuffer;
const documentOf = () => (docBuffer ??= fs.readFileSync(path.join(config.paths.root, "package.json")));

export const docImageEnabled = () => config.features?.docImageReply !== false;

/**
 * Teks → payload doc image, atau null kalau mode mati / teks kelamaan.
 * @param {string} text
 * @param {{ mentions?: string[] }} [opts]
 */
export const docImagePayload = (text, { mentions } = {}) => {
  if (!docImageEnabled() || typeof text !== "string" || text.length > DOC_TEXT_MAX) return null;
  return {
    document: documentOf(),
    fileName: config.name,
    mimetype: "image/png",
    fileLength: 9999999999,
    caption: text,
    jpegThumbnail: randomReplyThumbnail(300),
    ...(mentions?.length ? { mentions } : {}),
  };
};
