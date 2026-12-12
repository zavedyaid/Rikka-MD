/*
 * Satu pintu ke library Baileys. Ganti package cukup di sini + package.json.
 * Memakai @zavedyaid/baileys (fork Baileys v2 milik sendiri: audioSticker, album, interactive, raw, dll).
 * Namespace import dipakai supaya aman untuk build ESM maupun CJS.
 */
import * as ns from "@zavedyaid/baileys";

const def = ns.default;
const pool = def && (typeof def === "object" || typeof def === "function") ? def : {};
const get = (name) => ns[name] ?? pool[name];

export const makeWASocket = get("makeWASocket") ?? (typeof def === "function" ? def : undefined);
export const Browsers = get("Browsers");
export const DisconnectReason = get("DisconnectReason");
export const fetchLatestBaileysVersion = get("fetchLatestBaileysVersion");
export const fetchLatestWaWebVersion = get("fetchLatestWaWebVersion");
export const makeCacheableSignalKeyStore = get("makeCacheableSignalKeyStore");
export const useMultiFileAuthState = get("useMultiFileAuthState");
export const downloadContentFromMessage = get("downloadContentFromMessage");
export const extractMessageContent = get("extractMessageContent");
export const getContentType = get("getContentType");
export const generateMessageIDV2 = get("generateMessageIDV2");
export const prepareWAMessageMedia = get("prepareWAMessageMedia");
export const generateWAMessage = get("generateWAMessage");
export const proto = get("proto");
export const generateWAMessageFromContent = get("generateWAMessageFromContent");
export const extractImageThumb = get("extractImageThumb");
export const prepareAudioStickerMessage = get("prepareAudioStickerMessage");
export const extractAudioSticker = get("extractAudioSticker");
// Metadata halaman untuk link preview (og:title / og:description / og:image → jpegThumbnail).
export const getUrlInfo = get("getUrlInfo");
