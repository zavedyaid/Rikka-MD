import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { catat, hitungPPN } from "../../lib/rpg/pajak.js";
import { DISKON, aktif } from "../../lib/rpg/tahunbaru.js";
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
    if (id === "atm") return ctx.reply(`🏦 Kartu ATM sekarang otomatis didapat saat buka rekening.\nKetik *${ctx.pfx}rekening* untuk caranya.`);
    if (!id || !game.ITEMS[id].buy) return ctx.reply([tl("rpg.shop.1", { prefix: ctx.pfx }), "", "*Kode item:*", ...Object.entries(game.ITEMS).filter(([, it]) => it.buy).map(([k, it]) => `• ${it.name}: \`${k}\``), "", `Contoh: *${ctx.pfx}beli pedangkayu 1*`].join("\n"));
    if (game.ITEMS[id].unique && (game.count(r, id) > 0 || n > 1)) {
      return ctx.reply(game.count(r, id) > 0 ? tl("rpg.shop.3", { v: game.ITEMS[id].name, v1: id === "atm" ? tl("rpg.shop.2", { prefix: ctx.pfx, prefix1: ctx.pfx }) : "" }) : tl("rpg.shop.4", { v: game.ITEMS[id].name }));
    }
    const price = Math.ceil(game.ITEMS[id].buy * n * (aktif() ? 1 - DISKON : 1)), ppn = hitungPPN(price), total = price + ppn;
    if (r.rp < total) return ctx.reply(`${tl("rpg.shop.5", { v: fmt(total), v1: fmt(r.rp) })}\n_Harga ${fmt(price)} + PPN 11% ${fmt(ppn)}_`);
    r.rp -= total; game.addItem(r, id, n); catat(r, "ppn", ppn); db.save("users");
    await sendResult(env, r, { title: tl("rpg2.shop.6"), subtitle: tl("rpg.shop.7"), badge: tl("rpg2.shop.7"), accent: "0x6fdc8c", rows: [game.itemRow(id, n), { icon: "bag", text: `PPN 11%: Rp${fmt(ppn)}`, sub: `Harga Rp${fmt(price)}` }, { icon: "coin", text: tl("rpg2.shop.8", { v: fmt(total) }), sub: tl("rpg2.shop.9", { v: fmt(r.rp) }) }], ok: true });
  },
});
