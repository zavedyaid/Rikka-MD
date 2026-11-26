import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";

export default definePlugin({
  name: "equip",
  aliases: ["pasang"],
  category: "rpg",
  access: { group: true },
  description: "Pasang senjata / zirah dari tas",
  usage: "equip <id>",
  async run({ ctx, user, db }) {
    const r = game.getRpg(user), id = game.findItem(ctx.args[0] ?? ""), it = game.ITEMS[id];
    if (!id || !["weapon", "armor"].includes(it.type) || !game.count(r, id)) return ctx.reply(tl("rpg.shop.14", { prefix: ctx.pfx }));
    r.equip[it.type] = id; db.save("users");
    const st = game.statsOf(r);
    await ctx.reply(`✅ *${it.name}* terpasang.\n🗡️ ATK ${st.atk}  🛡️ DEF ${st.def}`);
  },
});
