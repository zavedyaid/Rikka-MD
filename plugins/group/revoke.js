import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { INVITE } from "./_shared.js";

const revoke = definePlugin({
  name: "revoke",
  aliases: ["resetlink", "revokelink"],
  category: "group",
  description: "Reset link undangan grup (link lama mati)",
  access: { group: true, admin: true, botAdmin: true },
  async run({ sock, ctx }) {
    const code = await sock.groupRevokeInvite(ctx.chatId);
    await ctx.reply(tl("grp.info.4", { INVITE, code }));
  },
});

export default revoke;
