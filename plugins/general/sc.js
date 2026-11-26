import { definePlugin } from "../../lib/core/plugins.js";
import { config } from "../../lib/core/config.js";
import { t } from "../../lib/i18n/i18n.js";
import { sendInteractive } from "../../lib/messaging/interactive.js";

/*
 * .sc — info script bot: kartu interaktif (gambar header dari assets/thumbnail/) + teks lengkap + tombol URL ke repositori GitHub.
 * Link repositori: config.json → social.repo. URL repo HANYA lewat tombol — tidak ditempel lagi di badan teks.
 */
const REPO = "https://github.com/zavedyaid/Rikka-Takanashi";

export default definePlugin({
  name: "sc",
  aliases: ["script", "sourcecode", "source", "repo"],
  category: "general",
  description: "Bot script info + GitHub repository link",
  usage: "sc",
  async run({ ctx, sock }) {
    const repo = config.social?.repo ?? REPO;
    const text = t("sc.text", { name: config.name.replace(/\s*-\s*/, "-") });

    await sendInteractive(sock, ctx.chatId, {
      text,
      buttons: [{ type: "url", text: t("sc.button"), url: repo }],
      offer: false,
      mentions: [ctx.senderId],
      quoted: await ctx.quote(),
    });
  },
});
