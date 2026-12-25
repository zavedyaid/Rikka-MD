import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { DAY, needTarget } from "./_shared.js";

const addprem = definePlugin({
  name: "addprem",
  aliases: ["addpremium"],
  category: "owner",
  description: "Beri akses premium (default 30 hari, perm = permanen)",
  usage: "addprem @user [hari|perm]",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "addprem", " 30");

    const days = parseDays(ctx.args.at(-1)) ?? 30;
    const lines = [];
    for (const jid of targets) {
      const user = db.user(jid);
      const base = user.premium?.on && user.premium.expiredAt > Date.now() ? user.premium.expiredAt : Date.now();
      user.premium = { on: true, expiredAt: days === 0 ? 0 : base + days * DAY };
      lines.push(`💎 ${tag(jid)} premium ${days === 0 ? "*permanen*" : `+${formatNumber(days)} hari (sampai ${new Date(user.premium.expiredAt).toLocaleDateString("id-ID", { dateStyle: "medium" })})`}`);
    }
    db.save("users");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default addprem;
