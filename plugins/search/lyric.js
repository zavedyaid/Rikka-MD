import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, clip, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Search — https://api.zavedya.id/playground
 *   GET /search/lyric → .lyric <artis> - <judul>
 */
export default definePlugin({
  name: "lyric",
  aliases: ["lirik", "lyrics"],
  category: "search",
  description: "Cari lirik lagu (artis + judul)",
  usage: "lyric <artis> - <judul>",
  async run({ ctx }) {
    const raw = ctx.argsStr.trim();
    const split = raw.split(/\s+[-|]\s+/);
    if (split.length < 2 || !split[0] || !split[1]) return ctx.reply(`🎵 *Lyrics*\nFormat: *${ctx.pfx}lyric* Virgoun - Surat Cinta Untuk Starla`, { preview: {} });
    const [artist, ...rest] = split;
    ctx.react("🎵");
    try {
      const data = await zapi("/search/lyric", { artist: artist.trim(), title: rest.join(" - ").trim() });
      const text = [
        `🎵 *${data.title}* — ${data.artist}`,
        rows([["Album", data.album], ["Durasi", data.length], ["Penulis", data.writers], ["Bahasa", data.language]]),
        "",
        clip(data.lyrics ?? "-", 3000),
      ].filter((x) => x !== null && x !== undefined && x !== "").join("\n");
      await ctx.reply(text, { preview: {} });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
