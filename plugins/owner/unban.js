import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { needTarget } from "./_shared.js";

const unban = definePlugin({
  name: "unban",
  aliases: ["unbanuser"],
  category: "owner",
  description: "Buka blokir pengguna",
  usage: "unban @user | reply | nomor",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "unban");

    const lines = [];
    for (const jid of targets) {
      const user = db.users[jid];
      if (!user?.banned) lines.push(`ℹ️ ${tag(jid)} tidak diblokir`);
      else {
        user.banned = false;
        lines.push(`✅ ${tag(jid)} dibuka blokirnya`);
      }
    }
    db.save("users");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default unban;
