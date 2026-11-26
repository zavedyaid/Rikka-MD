import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { db } from "../../lib/core/database.js";

// PIN diketik LANGSUNG di chat pribadi (angka 4–6 digit, tanpa perintah) setelah .atm di grup.
// .atmpin <PIN> tetap bisa dipakai (disembunyikan dari menu).
export default definePlugin({
  name: "setpin",
  aliases: ["aturpin", "pinatm"],
  category: "rpg",
  description: "Atur / ganti PIN ATM (hanya di chat pribadi)",
  usage: "setpin <PIN baru> · setpin <PIN lama> <PIN baru>",
  access: { private: true },
  async run(env) {
    const { ctx } = env, p = ctx.pfx;
    const r = game.getRpg(env.user);
    const [a, b] = ctx.args;
    if (!a) return ctx.reply(game.hasPin(r) ? tl("rpg2.bank.1", { p }) : tl("bk3.1", { p }));

    if (game.hasPin(r)) {
      const wait = game.pinLockedMinutes(r);
      if (wait) return ctx.reply(tl("rpg.bank.12", { wait }));
      if (!b) return ctx.reply(tl("rpg.bank.13", { p }));
      if (!game.checkPin(r, a)) {
        const left = game.pinFailed(r);
        db.save("users");
        return ctx.reply(left ? tl("rpg.bank.14", { left }) : tl("rpg.bank.15"));
      }
    }
    const pin = game.hasPin(r) ? b : a;
    if (!game.validPin(pin)) return ctx.reply(tl("rpg.bank.16"));
    game.setPin(r, pin);
    db.save("users");
    await ctx.reply(tl("rpg.bank.17", { p, p1: p, p2: p }));
  },
});
