import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/*
 * Buka pesan SEKALI LIHAT (view once) → kirim balik sebagai media biasa.
 *
 * Kenapa pakai cache: kutipan (reply) pesan sekali lihat TIDAK membawa media asli lagi
 * (url/directPath-nya kosong → download gagal "No valid media URL or directPath"), jadi media
 * ditangkap saat pesannya MASUK (passive) dan disimpan sebentar di tmp; .rvo lalu mengirimnya.
 *   .rvo                     → kirim media sekali lihat terakhir di chat ini
 *   reply media biasa        → buka media itu
 *   kirim media + caption .rvo → buka media itu
 *
 * File cache di tmp dibersihkan otomatis oleh cleanTmp (main.js) setelah kedaluwarsa.
 */
const EXT = { image: "jpg", video: "mp4", audio: "ogg", sticker: "webp", document: "bin" };
const TTL = 30 * 60_000; // sama dengan TTL pembersih tmp
const MAX_BYTES = 64 * 1024 * 1024;
const cache = new Map(); // chatId → { file, kind, mimetype, caption, ptt, fileName, at }

const saveTmp = (buffer, kind) => {
  const file = path.join(os.tmpdir(), `rvo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[kind] ?? "bin"}`);
  fs.writeFileSync(file, buffer);
  return file;
};

const cacheGet = (chatId) => {
  const hit = cache.get(chatId);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL || !fs.existsSync(hit.file)) {
    cache.delete(chatId);
    return null;
  }
  return hit;
};

const cacheSet = (chatId, entry) => {
  const old = cache.get(chatId);
  if (old && old.file !== entry.file) fs.promises.unlink(old.file).catch(() => {});
  cache.set(chatId, entry);
};

const send = async (ctx, media, meta) => {
  const kind = media.kind ?? "image";
  if (kind === "audio") {
    // Audio tidak punya slot caption: kirim audionya dulu, teksnya terpisah.
    await ctx.reply({ audio: media.buffer, mimetype: media.mimetype ?? undefined, ptt: Boolean(meta?.ptt) });
    return ctx.reply([tl("tool.rvo.2"), meta?.caption].filter(Boolean).join("\n"));
  }
  if (kind === "sticker") return ctx.reply({ sticker: media.buffer });
  if (kind === "document") {
    return ctx.reply({ document: media.buffer, mimetype: media.mimetype ?? "application/octet-stream", fileName: meta?.fileName ?? "file" });
  }
  return ctx.reply({ [kind]: media.buffer, mimetype: media.mimetype ?? undefined }, { caption: meta?.caption || tl("tool.rvo.2") });
};

export default definePlugin({
  name: "rvo",
  aliases: ["readviewonce", "openvo"],
  category: "tools",
  description: "Buka foto/video/audio/dokumen sekali lihat (view once)",
  usage: "rvo (setelah pesan sekali lihat masuk, atau reply media)",
  limit: 0,
  async passive({ ctx }) {
    const raw = ctx.raw?.message ?? {};
    if (!(raw.viewOnceMessage || raw.viewOnceMessageV2 || raw.viewOnceMessageV2Extension)) return;
    const media = await ctx.fetchMedia().catch(() => null);
    if (!media?.buffer?.length || media.buffer.length > MAX_BYTES) return;
    const node = ctx.type ? (ctx.raw?.message?.viewOnceMessage?.message ?? ctx.raw?.message?.viewOnceMessageV2?.message ?? ctx.raw?.message?.viewOnceMessageV2Extension?.message)?.[ctx.type] : {};
    cacheSet(ctx.chatId, {
      file: saveTmp(media.buffer, media.kind),
      kind: media.kind,
      mimetype: media.mimetype,
      caption: ctx.text || "",
      ptt: node?.ptt,
      fileName: node?.fileName,
      at: Date.now(),
    });
  },
  async run({ ctx }) {
    const live = await ctx.fetchMedia().catch(() => null);
    if (live?.buffer?.length) return send(ctx, live, { caption: ctx.isQuoted ? (ctx.quoted?.[ctx.quotedType]?.caption ?? "") : "" });

    const hit = cacheGet(ctx.chatId);
    if (!hit) return ctx.reply(tl("tool.rvo.1", { prefix: ctx.pfx }));
    return send(ctx, { buffer: fs.readFileSync(hit.file), kind: hit.kind, mimetype: hit.mimetype }, hit);
  },
});
