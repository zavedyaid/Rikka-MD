import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { digits, isConfigOwner, needTarget } from "./_shared.js";

const addowner = definePlugin({
  name: "addowner",
  aliases: ["addown"],
  category: "owner",
  description: "Tambah owner bot (selain yang ada di config.json)",
  usage: "addowner @user | reply | nomor",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "addowner");

    db.settings.owners ??= [];
    const lines = [];
    for (const jid of targets) {
      const id = digits(jid);
      if (isConfigOwner(jid) || db.settings.owners.includes(id)) lines.push(`ℹ️ ${tag(jid)} sudah jadi owner`);
      else {
        db.settings.owners.push(id);
        lines.push(`✅ ${tag(jid)} sekarang *Owner*`);
      }
    }
    db.save("settings");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default addowner;
