import { lex } from "../../lib/i18n/i18n.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";

export default definePlugin({
  name: "unequip",
  aliases: ["lepas"],
  category: "rpg",
  access: { group: true },
  description: "Lepas senjata / zirah",
  usage: "unequip <weapon|armor>",
  async run({ ctx, user, db }) {
    const r = game.getRpg(user), slot = /arm|zirah|baju/i.test(ctx.args[0] ?? "") ? "armor" : "weapon";
    r.equip[slot] = null; db.save("users");
    await ctx.reply(tl("rpg3.unequip", { slot: lex(slot === "armor" ? "Zirah" : "Senjata") }));
  },
});
