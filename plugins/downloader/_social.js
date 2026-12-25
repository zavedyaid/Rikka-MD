import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, sendImages, clip, clock } from "../../lib/net/zapi.js";

/*
 * Pembangun plugin downloader sosial — dipakai plugins/downloader/{tiktok,instagram,
 * facebook,twitter}.js (v1) dan {…v2}.js (v2), plus aio.js.
 *
 * Satu command = satu endpoint: endpoint v1 dan v2 DIPISAH jadi command masing-masing
 * (mis. .tiktok → /downloader/tiktokdl, .tiktokv2 → /downloader/tiktokdlv2). Tidak ada
 * flag versi lagi. Semua lewat lib/net/zapi.js.
 *
 * Balasan: photo/slideshow → semua gambar; video → MP4 tanpa watermark (fallback
 * ke yang lain bila tak ada).
 */
export const buildSocial = ({ name, aliases, label, emoji, path, help }) =>
  definePlugin({
    name,
    aliases,
    category: "downloader",
    description: `Unduh video/gambar dari ${label}`,
    usage: `${name} <link>`,
    limit: 1,
    async run({ ctx }) {
      const url = (ctx.argsStr || ctx.quotedText || "").match(/https?:\/\/\S+/i)?.[0];
      if (!url) return ctx.reply([`${emoji} *${label} Downloader*`, help].join("\n"), { preview: {} });

      ctx.react("⏳");
      try {
        const data = await zapi(path, { url });
        const downloads = data.downloads ?? [];
        const uploader = data.uploader?.username ? `@${data.uploader.username}` : data.uploader?.fullName ?? "-";
        const caption = [
          `${emoji} *${clip(data.title ?? label, 90)}*`,
          uploader !== "-" ? `👤 ${uploader}` : null,
          data.duration ? `⏱️ ${typeof data.duration === "number" ? clock(data.duration) : data.duration}` : null,
          data.stats ? `❤️ ${data.stats.likes ?? "-"} · 💬 ${data.stats.comments ?? "-"}` : null,
        ].filter(Boolean).join("\n");

        const isImage = (d) => /image|jpg|jpeg|png|webp/i.test(`${d.label ?? ""} ${d.format ?? ""}`);
        const videos = downloads.filter((d) => /mp4|webm|mov/i.test(d.format ?? "") && !isImage(d));
        const images = downloads.filter(isImage);

        if (data.kind === "image" || (images.length && !videos.length)) {
          return sendImages(ctx, (data.kind === "image" ? downloads : images).map((d) => d.url), caption);
        }

        const best = videos.find((d) => !d.watermark) ?? videos[0] ?? (data.downloadUrl ? { url: data.downloadUrl } : null);
        if (!best) return ctx.reply(`❌ Media tidak ditemukan.\n${data.downloadUrl ?? ""}`, { preview: {} });
        await sendMedia(ctx, best.url, { caption });
        ctx.react("✅");
      } catch (err) {
        ctx.react("❌");
        throw err;
      }
    },
  });
