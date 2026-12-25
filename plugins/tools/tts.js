import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (utilitas) — https://api.zavedya.id/playground
 *   GET /tools/tts → .tts [lang] <teks>
 */
export default definePlugin({
  name: "tts",
  aliases: ["say"],
  category: "tools",
  description: "Ubah teks jadi suara (MP3)",
  usage: "tts [kode-bahasa] <teks>",
  limit: 1,
  async run({ ctx }) {
    const args = [...ctx.args];
    const lang = /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0] ?? "") ? args.shift().toLowerCase() : "id";
    const text = args.join(" ") || ctx.quotedText;
    if (!text) return ctx.reply(`🔊 *TTS*\nContoh: *${ctx.pfx}tts* halo semuanya`, { preview: {} });
    ctx.react("🔊");
    try {
      const d = await zapi("/tools/tts", { text, lang });
      await sendMedia(ctx, d.url, { caption: `🔊 *TTS* (${d.lang})` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
