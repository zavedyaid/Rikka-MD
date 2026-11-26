import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { amount, fmt } from "./_shared.js";

export default definePlugin({
  name: "sell",
  aliases: ["jual"],
  category: "rpg",
  access: { group: true },
  description: "Jual item dari tas",
  usage: "sell <id> [jumlah|all]",
  async run(env) {
    const { ctx, user, db } = env;
    const r = game.getRpg(user), id = game.findItem(ctx.args[0] ?? "");
    if (!id || !game.count(r, id)) return ctx.reply(tl("rpg.shop.8", { prefix: ctx.pfx }));
    if (!game.ITEMS[id].sell) return ctx.reply(tl("rpg.shop.9", { v: game.ITEMS[id].name }));
    const equipped = r.equip.weapon === id || r.equip.armor === id;
    const have = game.count(r, id) - (equipped ? 1 : 0);
    if (have <= 0) return ctx.reply(tl("rpg.shop.10"));
    const n = Math.min(amount(ctx.args[1], have), have), total = game.ITEMS[id].sell * n;
    game.takeItem(r, id, n); r.gold += total; db.save("users");
    await sendResult(env, r, { title: "PENJUALAN", subtitle: "Item terjual", badge: "TERJUAL", accent: "0xffd566", rows: [game.itemRow(id, n), { icon: "coin", text: `+${fmt(total)} Gold`, sub: tl("rpg2.shop.10", { v: fmt(r.gold) }) }], ok: true });
  },
});
