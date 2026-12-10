import { randomBytes } from "node:crypto";
import { generateMessageIDV2, prepareWAMessageMedia, proto } from "../core/baileys.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Status grup (groupStatusMessageV2) untuk media: gambar, video, voice note.
 *
 * Kenapa tidak lewat sendMessage({ …, groupStatus: true })? Pesan media yang dibungkus groupStatusMessageV2 membuat
 * relayMessage Baileys gagal mengenali jenis medianya: atribut stanza `type` jadi "text" dan atribut `mediatype`
 * tidak dipasang, sehingga penerima melihat "You received a status update but your version of WhatsApp doesn't
 * support it" (gejala yang sama diperbaiki di fork Baileys lain). Di sini pesan dibangun sendiri lalu di-relay.
 *
 * Supaya server WhatsApp MAU menerima (bukan stub 420 "ditolak"), amplop status grup harus lengkap — ini yang
 * sebelumnya kurang:
 *   1. `messageContextInfo.messageSecret` (32 byte acak) di pesan terluar.
 *   2. `contextInfo.isGroupStatus = true` + `contextInfo.statusAttributions` bertipe GROUP_STATUS di pesan dalam.
 *   3. Node `<meta is_group_status="true" origin="group_status"/>` pada stanza — ditempel otomatis oleh relayMessage,
 *      dan `origin` ditambahkan lewat patch library (scripts/apply-baileys-patches.mjs).
 * Media hanya diletakkan di dalam groupStatusMessageV2 (tidak di level atas) supaya tidak ter-encode dua kali.
 */
const BACKGROUND_ARGB = 0xff1f2c34; // latar voice status

const attribution = (authorJid) =>
  proto.StatusAttribution.create({
    type: proto.StatusAttribution.Type.GROUP_STATUS,
    groupStatus: { authorJid },
  });

export const buildGroupStatus = async (sock, { kind, buffer, mimetype, caption, seconds, ptt = false }) => {
  if (!["image", "video", "audio"].includes(kind)) throw new Error(tl("lb.groupstatus.groupstatus.1", { kind }));
  const field = `${kind}Message`;

  const prepared = await prepareWAMessageMedia(
    { [kind]: buffer, ...(mimetype && { mimetype }), ...(kind === "audio" && ptt && { ptt: true }), ...(seconds && { seconds }) },
    { upload: sock.waUploadToServer },
  );
  const inner = prepared?.[field];
  if (!inner) throw new Error(tl("lb.groupstatus.groupstatus.2"));

  if (mimetype) inner.mimetype = mimetype;
  if (kind === "audio") {
    inner.ptt = Boolean(ptt);
    inner.backgroundArgb = BACKGROUND_ARGB;
  } else if (caption) {
    inner.caption = caption;
  }
  if (seconds && kind !== "image") inner.seconds = seconds;

  const authorJid = sock.user?.lid || sock.user?.id;
  inner.contextInfo = {
    ...(inner.contextInfo || {}),
    isGroupStatus: true,
    ...(authorJid ? { statusAttributions: [attribution(authorJid)] } : {}),
  };

  return {
    groupStatusMessageV2: { message: { [field]: inner } },
    messageContextInfo: { messageSecret: randomBytes(32) },
  };
};

export const sendGroupStatusMedia = async (sock, chatId, options) => {
  const message = await buildGroupStatus(sock, options);
  const messageId = generateMessageIDV2(sock.user?.id);
  await sock.relayMessage(chatId, message, { messageId });
  return messageId;
};
