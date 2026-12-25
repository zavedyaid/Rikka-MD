import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { INVITE } from "./_shared.js";

const linkgc = definePlugin({
  name: "linkgc",
  aliases: ["linkgrup", "link"],
  category: "group",
  description: "Tampilkan link undangan grup",
  access: { group: true, admin: true, botAdmin: true },
  async run({ sock, ctx, group }) {
    const code = await sock.groupInviteCode(ctx.chatId);
    const { meta } = await group();
    await ctx.reply(`🔗 *${meta?.subject ?? tl("grp.info.3")}*\n${INVITE}${code}`);
  },
});

export default linkgc;
