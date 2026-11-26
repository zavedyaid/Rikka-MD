import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const open = definePlugin({
  name: "opengc",
  aliases: ["opengrup"],
  category: "group",
  description: "Buka grup — semua anggota bisa chat",
  access: { group: true, admin: true, botAdmin: true },
  async run({ sock, ctx }) {
    groups.silence(ctx.chatId); // cegah pengumuman dobel dari event groups.update
    await sock.groupSettingUpdate(ctx.chatId, "not_announcement");
    await ctx.reply(tl("grp.info.1"));
  },
});

export default open;
