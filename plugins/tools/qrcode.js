import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, clip } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (utilitas) — https://api.zavedya.id/playground
 *   GET /tools/qrcode → .qrcode <teks|url> [ukuran]
 */
export default definePlugin({
  name: "qrcode",
  aliases: ["qr"],
  category: "tools",
  description: "Buat QR code dari teks/URL",
  usage: "qrcode <teks|url> [ukuran]",
  async run({ ctx }) {
    const size = Number(ctx.args.at(-1));
    const text = (Number.isFinite(size) ? ctx.args.slice(0, -1) : ctx.args).join(" ") || ctx.quotedText;
    if (!text) return ctx.reply(`🔳 *QRCode*\nContoh: *${ctx.pfx}qrcode* https://zavedya.id`, { preview: {} });
    ctx.react("🔳");
    try {
      const d = await zapi("/tools/qrcode", { text, ...(Number.isFinite(size) && { size }) });
      await sendMedia(ctx, d.url, { caption: `🔳 *QRCode*\n${clip(d.text, 80)}` });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
