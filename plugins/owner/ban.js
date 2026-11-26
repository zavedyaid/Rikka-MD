import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { isConfigOwner, needTarget } from "./_shared.js";

const ban = definePlugin({
  name: "ban",
  aliases: ["banuser"],
  category: "owner",
  description: "Blokir pengguna dari bot",
  usage: "ban @user | reply | nomor",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "ban");

    const lines = [];
    for (const jid of targets) {
      if (isConfigOwner(jid) || db.isExtraOwner({ pn: jid, lid: jid })) lines.push(`🔒 ${tag(jid)} owner tidak bisa diblokir`);
      else {
        db.user(jid).banned = true;
        lines.push(`🚫 ${tag(jid)} diblokir`);
      }
    }
    db.save("users");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default ban;
