import { definePlugin } from "../../lib/core/plugins.js";
import { makeSticker, withExif } from "../../lib/messaging/sticker.js";
import { t as tl, tr } from "../../lib/i18n/i18n.js";
import {
  MAX_AUDIO_SECONDS,
  audioExt,
  buildAudioMessage,
  buildAudioStickerVisual,
  isWebpAnimated,
  ownAudio,
  ownVisual,
  quotedAudio,
  quotedVisual,
  sendAudioSticker,
} from "../../lib/messaging/audiosticker.js";

const MAX_VIDEO = 15 * 1024 * 1024;
const AUDIO_TOKEN = /^-?(audio|a|suara|voice|sound|vn)$/i;

export default definePlugin({
  name: "s",
  aliases: ["stiker", "sticker"],
  category: "maker",
  description: "Ubah gambar/video/GIF jadi stiker (mode -audio: stiker bersuara)",
  limit: 1,
  usage: "s [-audio] [fit] [packname|author] (kirim atau reply gambar/video)",
  async run({ ctx, config, sock }) {
    const pfx = ctx.pfx;
    const tokens = ctx.argsStr.trim().split(/\s+/).filter(Boolean);
    const audioMode = tokens.some((t) => AUDIO_TOKEN.test(t));
    const arg = tokens.filter((t) => !AUDIO_TOKEN.test(t)).join(" ").trim();
    const visualKinds = ["image", "video", "sticker"];

    /* ── Mode stiker bersuara (.s -audio): bikin stiker + gabung audio sekaligus ── */
    if (audioMode) {
      const vision = ownVisual(ctx) ?? quotedVisual(ctx);
      const sound = quotedAudio(ctx) ?? ownAudio(ctx);

      if (!vision || !visualKinds.includes(vision.kind)) {
        return ctx.reply(
          [
            "🔊 *STIKER AUDIO*",
            tr("Bikin stiker gambar/GIF yang berbunyi saat diketuk.", "Make an image/GIF sticker that plays a sound when tapped."),
            `› Foto + reply audio → *${pfx}s -audio*`,
            `› Video (suaranya dipakai sendiri, maks ${MAX_AUDIO_SECONDS} dtk) → *${pfx}s -audio*`,
          ].join("\n"),
          { preview: {} },
        );
      }

      if (vision.kind === "video" && vision.seconds > MAX_AUDIO_SECONDS) {
        return ctx.reply(tr(`⚠️ Durasi video maksimal *${MAX_AUDIO_SECONDS} detik*.`, `⚠️ Maximum video length is *${MAX_AUDIO_SECONDS} seconds*.`), { preview: {} });
      }
      if (vision.kind !== "video" && !sound) {
        return ctx.reply(
          tr(
            `⚠️ Untuk foto/stiker, reply ke *audio / VN* sambil pakai *${pfx}s -audio* biar ada suaranya.`,
            `⚠️ For a photo/sticker, reply to an *audio / voice note* and use *${pfx}s -audio* so it has a sound.`,
          ),
          { preview: {} },
        );
      }

      const [packname, author] = arg.replace(/^(fit|full)\s*/i, "").split("|").map((v) => v.trim());
      const meta = {
        packname: packname || config.sticker?.packname,
        author: (packname ? author : null) || config.sticker?.author,
      };

      ctx.react("⏳");
      try {
        const mediaBuf = await vision.download();
        if (!mediaBuf?.length) throw new Error(tl("Gagal mengunduh media.", "Failed to download the media."));

        const stickerBuffer = await buildAudioStickerVisual(mediaBuf, vision.kind, meta);
        const animated = vision.kind === "video" || isWebpAnimated(stickerBuffer);

        // Sumber suara: audio yang di-reply, atau jalur audio dari video itu sendiri.
        const soundBuf = sound ? await sound.download() : mediaBuf;
        const soundExt = sound ? audioExt(sound) : "mp4";
        const soundSeconds = sound?.seconds ?? vision.seconds ?? 0;

        let audioMessage;
        try {
          audioMessage = await buildAudioMessage(sock, soundBuf, soundExt, soundSeconds);
        } catch {
          return ctx.reply(
            tr(
              `⚠️ Tidak ada suara yang bisa dipakai. Reply ke *audio / VN* + *${pfx}s -audio*.`,
              `⚠️ No usable sound. Reply to an *audio / voice note* + *${pfx}s -audio*.`,
            ),
            { preview: {} },
          );
        }

        await sendAudioSticker(sock, ctx.chatId, stickerBuffer, animated, audioMessage);
        ctx.react("✅");
        return;
      } catch (err) {
        ctx.react("❌");
        return ctx.reply(tr(`❌ Gagal membuat stiker audio: ${err.message}`, `❌ Failed to build the audio sticker: ${err.message}`), { preview: {} });
      }
    }

    /* ── Mode stiker biasa ── */
    const media = await ctx.fetchMedia();
    if (!media || !visualKinds.includes(media.kind)) {
      return ctx.reply(
        [
          "🖼️ *STIKER*",
          tl("mk.sticker.1"),
          `› *${pfx}s*`,
          `› *${pfx}s packname|author*`,
          `› *${pfx}s -audio*  (stiker bersuara)`,
          tl("mk2.sticker.1", { pfx }),
          "",
          tl("mk.sticker.2"),
        ].join("\n"),
        { preview: { title: "Stiker Maker", body: tl("mk.sticker.3") } },
      );
    }

    if (media.kind === "video" && media.buffer.length > MAX_VIDEO) {
      return ctx.reply(tl("mk.sticker.4"));
    }

    const fit = /^(fit|full)(\s|$)/i.test(arg);
    const [packname, author] = arg.replace(/^(fit|full)\s*/i, "").split("|").map((v) => v.trim());
    const meta = {
      packname: packname || config.sticker?.packname,
      author: (packname ? author : null) || config.sticker?.author,
    };

    ctx.react("⏳");
    const animated = media.kind === "video" || media.mimetype === "image/gif";
    const sticker =
      media.kind === "sticker" ? await withExif(media.buffer, meta) : await makeSticker(media.buffer, { animated, fit, ...meta });

    await ctx.reply(sticker, { type: "sticker" });
    ctx.react("✅");
  },
});
