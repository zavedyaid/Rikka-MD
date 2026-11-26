import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { fmt, interestNote, needOpen, openBank } from "./_shared.js";

export default definePlugin({
  name: "tarik",
  aliases: ["withdraw", "wd", "ambil"],
  category: "rpg",
  access: { group: true },
  description: "Tarik gold dari bank ke dompet",
  usage: "tarik <jumlah|all>",
  async run(env) {
    const { ctx } = env, { r, gain } = openBank(env);
    if (needOpen(env, r)) return;
    const want = game.parseAmount(ctx.args[0], r.bank);
    if (!want) return ctx.reply(tl("rpg.bank.20", { prefix: ctx.pfx, prefix1: ctx.pfx }));
    if (!r.bank) return ctx.reply(tl("rpg2.bank.3"));
    const amt = game.withdraw(r, want);
    db.save("users");
    await sendAtm(env, r, `Tarik ${fmt(amt)} G berhasil. ${interestNote(gain)}`.trim());
  },
});
