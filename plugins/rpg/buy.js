import { dmRegisterGuide } from "../../lib/rpg/atmflow.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult, sendShop } from "../../lib/rpg/rpgui.js";
import { amount, fmt } from "./_shared.js";

export default definePlugin({
  name: "buy",
  ownHelp: true,
  aliases: ["beli"],
  category: "rpg",
  access: { group: true },
  description: "Beli item dari toko",
  usage: "buy <id> [jumlah]",
  async run(env) {
    const { ctx, user, db } = env;
    const r = game.getRpg(user), id = game.findItem(ctx.args[0] ?? ""), n = amount(ctx.args[1], 1);
    if (!ctx.args[0]) return sendShop(env, r, 1);
    if (!id || !game.ITEMS[id].buy) return ctx.reply(tl("rpg.shop.1", { prefix: ctx.pfx }));
    if (game.ITEMS[id].unique && (game.count(r, id) > 0 || n > 1)) {
      return ctx.reply(game.count(r, id) > 0 ? tl("rpg.shop.3", { v: game.ITEMS[id].name, v1: id === "atm" ? tl("rpg.shop.2", { prefix: ctx.pfx, prefix1: ctx.pfx }) : "" }) : tl("rpg.shop.4", { v: game.ITEMS[id].name }));
    }
    const total = game.ITEMS[id].buy * n;
    if (r.gold < total) return ctx.reply(tl("rpg.shop.5", { v: fmt(total), v1: fmt(r.gold) }));
    r.gold -= total; game.addItem(r, id, n); db.save("users");
    if (id === "atm") {
      await sendResult(env, r, { title: tl("rpg2.shop.1"), subtitle: tl("rpg2.shop.2"), badge: tl("rpg2.shop.3"), accent: "0x6fdc8c", rows: [game.itemRow(id, n), { icon: "coin", text: tl("rpg2.shop.4", { v: fmt(total) }), sub: tl("rpg2.shop.5", { v: fmt(r.gold) }) }, { icon: "star", text: `Daftarkan ATM: ${ctx.pfx}register atm`, sub: "Cek chat pribadi dari bot" }], ok: true });
      dmRegisterGuide(env);
      return;
    }
    await sendResult(env, r, { title: tl("rpg2.shop.6"), subtitle: tl("rpg.shop.7"), badge: tl("rpg2.shop.7"), accent: "0x6fdc8c", rows: [game.itemRow(id, n), { icon: "coin", text: tl("rpg2.shop.8", { v: fmt(total) }), sub: tl("rpg2.shop.9", { v: fmt(r.gold) }) }], ok: true });
  },
});
