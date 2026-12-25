import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { needTarget } from "./_shared.js";

const delprem = definePlugin({
  name: "delprem",
  aliases: ["delpremium", "rmprem"],
  category: "owner",
  description: "Cabut akses premium",
  usage: "delprem @user | reply | nomor",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "delprem");

    const lines = [];
    for (const jid of targets) {
      const user = db.users[jid];
      if (!user?.premium?.on) lines.push(`ℹ️ ${tag(jid)} bukan premium`);
      else {
        user.premium = { on: false, expiredAt: 0 };
        lines.push(`🗑️ Premium ${tag(jid)} dicabut`);
      }
    }
    db.save("users");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default delprem;
