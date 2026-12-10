import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { logger } from "../../lib/core/logger.js";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/*
 * Buka pesan SEKALI LIHAT (view once) → kirim balik sebagai media biasa.
 *
 * Kenapa pakai cache: kutipan (reply) pesan sekali lihat TIDAK membawa media asli lagi
 * (url/directPath kosong → "No valid media URL or directPath"), jadi media ditangkap saat
 * pesannya MASUK (passive) dan disimpan di tmp (media + file .json kecil).
 * Cache di DISK, bukan memori: tetap ada walau bot restart atau plugin di-reload.
 *   .rvo                       → kirim media sekali lihat terakhir di chat ini (maks 30 menit)
 *   reply media biasa          → buka media itu
 *   kirim media + caption .rvo → buka media itu
 *
 * Semua file rvo-* di tmp dibersihkan otomatis oleh cleanTmp (main.js) setelah kedaluwarsa.
 */
const EXT = { image: "jpg", video: "mp4", audio: "ogg", sticker: "webp", document: "bin" };
const TTL = 30 * 60_000; // sama dengan TTL pembersih tmp
const MAX_BYTES = 64 * 1024 * 1024;

const keyOf = (chatId) => createHash("sha1").update(String(chatId)).digest("hex").slice(0, 16);
const metaPath = (chatId) => path.join(os.tmpdir(), `rvo-${keyOf(chatId)}.json`);

const dropMeta = (chatId) => {
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath(chatId), "utf8"));
    if (meta?.file) fs.rmSync(meta.file, { force: true });
  } catch {}
  fs.rmSync(metaPath(chatId), { force: true });
};

const readMeta = (chatId) => {
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath(chatId), "utf8"));
    if (Date.now() - meta.at <= TTL && fs.existsSync(meta.file)) return meta;
  } catch {}
  dropMeta(chatId);
  return null;
};

const saveMeta = (chatId, entry) => {
  dropMeta(chatId);
  const file = path.join(os.tmpdir(), `rvo-${keyOf(chatId)}-${Date.now()}.${EXT[entry.kind] ?? "bin"}`);
  fs.writeFileSync(file, entry.buffer);
  const { buffer, ...rest } = entry;
  fs.writeFileSync(metaPath(chatId), JSON.stringify({ ...rest, file, at: Date.now() }));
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
    const node = ctx.type ? raw[ctx.type] : null;
    const wrapped = raw.viewOnceMessage ?? raw.viewOnceMessageV2 ?? raw.viewOnceMessageV2Extension;
    if (!wrapped && !node?.viewOnce) return;
    const inner = (wrapped?.message ?? raw)?.[ctx.type] ?? node;
    const media = await ctx.fetchMedia().catch(() => null);
    if (!media?.buffer?.length || media.buffer.length > MAX_BYTES) {
      logger.debug(`[rvo] gagal simpan sekali lihat (${ctx.type}): ${media ? "terlalu besar" : "media tidak bisa diunduh"}`);
      return;
    }
    saveMeta(ctx.chatId, {
      buffer: media.buffer,
      kind: media.kind,
      mimetype: media.mimetype,
      caption: ctx.text || "",
      ptt: inner?.ptt,
      fileName: inner?.fileName,
    });
    logger.debug(`[rvo] ${media.kind} sekali lihat tersimpan untuk ${ctx.chatId}`);
  },
  async run({ ctx }) {
    const live = await ctx.fetchMedia().catch(() => null);
    if (live?.buffer?.length) return send(ctx, live, { caption: ctx.isQuoted ? (ctx.quoted?.[ctx.quotedType]?.caption ?? "") : "" });

    const hit = readMeta(ctx.chatId);
    if (!hit) return ctx.reply(tl("tool.rvo.1", { prefix: ctx.pfx }));
    return send(ctx, { buffer: fs.readFileSync(hit.file), kind: hit.kind, mimetype: hit.mimetype }, hit);
  },
});
