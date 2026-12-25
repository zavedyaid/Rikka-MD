import { definePlugin } from "../../lib/core/plugins.js";
import { config, isOwnerIdentity } from "../../lib/core/config.js";
import { parseDays, tag, targetsOf } from "../../lib/rpg/targets.js";
import { formatNumber, numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { DAY } from "./_shared.js";

const listprem = definePlugin({
  name: "listprem",
  aliases: ["premlist", "premiums"],
  category: "owner",
  description: "Daftar pengguna premium",
  access: { owner: true },
  async run({ ctx, db }) {
    const active = Object.entries(db.users).filter(([, u]) => u.premium?.on && (!u.premium.expiredAt || u.premium.expiredAt > Date.now()));
    if (!active.length) return ctx.reply(tl("own.access.2"));

    const lines = active.map(([jid, u], i) => {
      const left = u.premium.expiredAt ? `${Math.ceil((u.premium.expiredAt - Date.now()) / DAY)} hari lagi` : "permanen";
      return `${i + 1}. @${numberOf(jid)} — ${left}`;
    });
    await ctx.reply(`💎 *Premium* (${active.length})\n\n${lines.join("\n")}`, { mentions: active.map(([jid]) => jid), preview: {} });
  },
});

export default listprem;
