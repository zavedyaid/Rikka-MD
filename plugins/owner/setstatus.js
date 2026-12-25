import { definePlugin } from "../../lib/core/plugins.js";

const STATUS_JID = "status@broadcast";

export default definePlugin({
  name: "setstatus",
  aliases: ["status"],
  category: "owner",
  description: "Kirim status/story WhatsApp pribadi dari bot",
  usage: "setstatus <teks>",
  access: { owner: true },
  async run({ sock, ctx }) {
    const text = (ctx.args ?? []).join(" ").trim();
    if (!text) return ctx.reply(`❓ Cara pakai: ${ctx.pfx}setstatus <teks>`);

    const me = [sock.user?.id, sock.user?.lid].filter(Boolean);
    try {
      await sock.sendMessage(STATUS_JID, { text }, { statusJidList: me });
      return ctx.reply("✅ Status pribadi terkirim");
    } catch (err) {
      return ctx.reply(`❌ Gagal kirim status: ${err.message}`);
    }
  },
});
