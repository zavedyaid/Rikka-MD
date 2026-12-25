import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const listowner = definePlugin({
  name: "listowner",
  aliases: ["owners"],
  category: "owner",
  description: "Daftar owner bot",
  access: { owner: true },
  async run({ ctx, db }) {
    const main = [...config.owners];
    const extra = db.settings.owners ?? [];
    const mentions = [...main, ...extra].map((n) => `${n}@s.whatsapp.net`);
    const lines = [
      `👑 *Owner utama* (config.json) — ${main.length}`,
      ...main.map((n, i) => `${i + 1}. @${n}`),
      "",
      `➕ *Owner tambahan* — ${extra.length}`,
      ...(extra.length ? extra.map((n, i) => `${i + 1}. @${n}`) : ["(kosong)"]),
    ];
    await ctx.reply(lines.join("\n"), { mentions, preview: {} });
  },
});

export default listowner;
