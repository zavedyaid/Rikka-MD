import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, rows } from "../../lib/net/zapi.js";
import { uploadFile } from "../../lib/messaging/upload.js";

/*
 * Endpoint Search — https://api.zavedya.id/playground
 *   GET /search/whatmusic → .whatmusic <link audio> (atau reply audio)
 */
const LINK = /https?:\/\/\S+/i;

export default definePlugin({
  name: "whatmusic",
  aliases: ["shazam", "tebaklagu"],
  category: "search",
  description: "Kenali judul lagu dari potongan audio",
  usage: "whatmusic <link audio> (atau reply audio)",
  async run({ ctx }) {
    const url = (ctx.argsStr || "").match(LINK)?.[0];
    ctx.react("🎧");
    try {
      let audioUrl = url;
      if (!audioUrl) {
        const media = ctx.hasMedia ? await ctx.fetchMedia().catch(() => null) : null;
        if (media?.kind !== "audio" && media?.kind !== "video") return ctx.reply(`🎧 *What Music?*\nKirim/reply potongan audio (mp3/m4a/ogg/wav, 5-20 detik) lalu: *${ctx.pfx}whatmusic*`, { preview: {} });
        audioUrl = await uploadFile(media.buffer, { mimetype: media.mimetype });
      }
      const data = await zapi("/search/whatmusic", { url: audioUrl });
      if (data.found === false) throw new Error("Lagu tidak dikenali.");
      const text = [
        `🎧 *${data.title}* — ${data.artist}`,
        rows([["Album", data.album], ["Label", data.label], ["Tahun", data.releaseYear], ["Genre", data.genres]]),
        data.spotifyUrl ? `\n🟢 ${data.spotifyUrl}` : null,
        data.shazamUrl ? `🔵 ${data.shazamUrl}` : null,
      ].filter(Boolean).join("\n");
      await sendMedia(ctx, data.cover, { caption: text });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
