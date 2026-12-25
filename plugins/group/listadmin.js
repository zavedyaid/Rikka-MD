import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const listadmin = definePlugin({
  name: "listadmin",
  aliases: ["admins", "adminlist"],
  category: "group",
  description: "Daftar admin grup",
  access: { group: true },
  async run({ ctx, group }) {
    const { meta } = await group();
    const admins = meta?.participants?.filter((p) => p.admin) ?? [];
    if (!admins.length) return ctx.reply(tl("grp.info.6"));

    const lines = admins.map((p, i) => `${i + 1}. @${numberOf(mentionJid(p))}${p.admin === "superadmin" ? " 👑" : ""}`);
    await ctx.reply(`🛡️ *Admin ${meta.subject}* (${admins.length})\n\n${lines.join("\n")}`, {
      mentions: admins.map(mentionJid),
      preview: {},
    });
  },
});

export default listadmin;
