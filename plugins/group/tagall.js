import { definePlugin } from "../../lib/core/plugins.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

export default definePlugin({
  name: "tagall",
  aliases: ["everyone", "all"],
  category: "group",
  description: "Mention semua anggota grup (daftar terlihat)",
  usage: "tagall [pesan]",
  access: { group: true, admin: true },
  async run({ ctx, group }) {
    const { meta } = await group();
    const members = meta?.participants ?? [];
    if (!members.length) return ctx.reply(tl("grp.tagall.1"));

    const jids = members.map(mentionJid);
    const note = ctx.argsStr || ctx.quotedText;
    const text = [
      `📣 *Tag All* — ${jids.length} anggota`,
      note && `💬 ${note}`,
      "",
      ...jids.map((jid) => `◦ @${numberOf(jid)}`),
    ]
      .filter((line) => line !== undefined && line !== false && line !== "")
      .join("\n");

    await ctx.reply(text, { mentions: jids, quoted: false, preview: {} });
  },
});
