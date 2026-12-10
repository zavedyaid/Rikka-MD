import { definePlugin } from "../../lib/core/plugins.js";
import { zapi } from "../../lib/net/zapi.js";

/*
 * Endpoint AI (Pollinations) — https://api.zavedya.id/playground
 *   GET /ai/pollinations/models → .aimodels
 */
export default definePlugin({
  name: "aimodels",
  aliases: ["listmodel"],
  category: "ai",
  description: "Daftar model AI yang tersedia",
  usage: "aimodels",
  async run({ ctx }) {
    const data = await zapi("/ai/pollinations/models", {});
    const text = ["🎛️ *Model AI tersedia*", "", `📝 Teks : ${(data.text ?? []).join(", ") || "-"}`, `🖼️ Gambar: ${(data.image ?? []).join(", ") || "-"}`].join("\n");
    await ctx.reply(text, { preview: {} });
  },
});
