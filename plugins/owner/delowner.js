import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { digits, isConfigOwner, needTarget } from "./_shared.js";

const delowner = definePlugin({
  name: "delowner",
  aliases: ["delown", "rmowner"],
  category: "owner",
  description: "Hapus owner tambahan",
  usage: "delowner @user | reply | nomor",
  access: { owner: true },
  async run({ ctx, db }) {
    const targets = targetsOf(ctx);
    if (!targets.length) return needTarget(ctx, "delowner");

    const lines = [];
    for (const jid of targets) {
      const id = digits(jid);
      const at = (db.settings.owners ?? []).indexOf(id);
      if (isConfigOwner(jid)) lines.push(`🔒 ${tag(jid)} owner utama (config.json) — hapus lewat file, bukan bot`);
      else if (at < 0) lines.push(`ℹ️ ${tag(jid)} bukan owner tambahan`);
      else {
        db.settings.owners.splice(at, 1);
        lines.push(`🗑️ ${tag(jid)} bukan owner lagi`);
      }
    }
    db.save("settings");
    await ctx.reply(lines.join("\n"), { mentions: targets, preview: {} });
  },
});

export default delowner;
