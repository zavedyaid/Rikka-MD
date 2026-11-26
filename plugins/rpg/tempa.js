import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";

export default definePlugin({
  name: "tempa",
  aliases: ["craft", "forge"],
  category: "rpg",
  access: { group: true },
  description: "Tempa senjata / zirah dari bahan",
  usage: "tempa [id]",
  async run({ ctx, user, db }) {
    const r = game.getRpg(user), id = game.findItem(ctx.args[0] ?? "");
    const line = (rid) => {
      const rc = game.RECIPES[rid];
      return `• *${game.ITEMS[rid].name}* _(${rid})_ — ${Object.entries(rc).map(([k, v]) => (k === "gold" ? `${fmt(v)} G` : `${game.ITEMS[k].name} ${game.count(r, k)}/${v}`)).join(", ")}`;
    };
    if (!id || !game.RECIPES[id]) return ctx.reply([tl("rpg2.shop.11"), ...Object.keys(game.RECIPES).map(line), "", tl("rpg2.shop.12", { pfx: ctx.pfx })].join("\n"));
    const rc = game.RECIPES[id], lacking = Object.entries(rc).filter(([k, v]) => (k === "gold" ? r.gold : game.count(r, k)) < v);
    if (lacking.length) return ctx.reply(tl("rpg.shop.15", { v: game.ITEMS[id].name, v1: line(id) }));
    for (const [k, v] of Object.entries(rc)) k === "gold" ? (r.gold -= v) : game.takeItem(r, k, v);
    game.addItem(r, id, 1); db.save("users");
    await ctx.reply(tl("rpg.shop.16", { v: game.ITEMS[id].name, prefix: ctx.pfx, id }));
  },
});
