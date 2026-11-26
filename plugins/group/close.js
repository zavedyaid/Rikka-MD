import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const close = definePlugin({
  name: "close",
  aliases: ["tutup", "closegc"],
  category: "group",
  description: "Tutup grup — hanya admin yang bisa chat",
  access: { group: true, admin: true, botAdmin: true },
  async run({ sock, ctx }) {
    groups.silence(ctx.chatId);
    await sock.groupSettingUpdate(ctx.chatId, "announcement");
    await ctx.reply(tl("grp.info.2"));
  },
});

export default close;
