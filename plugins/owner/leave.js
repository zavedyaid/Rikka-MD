import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";

export default definePlugin({
  name: "leave",
  aliases: ["out", "keluar"],
  category: "owner",
  description: "Bot keluar dari grup ini",
  access: { owner: true, group: true },
  async run({ sock, ctx }) {
    await ctx.reply(tl("jn3.1"), { quoted: false });
    await sock.groupLeave(ctx.chatId);
  },
});
