import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { pilihBank } from "./_shared.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { fmt, interestNote, needOpen, openBank } from "./_shared.js";

export default definePlugin({
  name: "deposit",
  aliases: ["dep", "simpan", "setor"],
  category: "rpg",
  access: { group: true },
  description: "Setor Rp dari dompet ke bank (bunga 1%/hari)",
  usage: "deposit <jumlah|all>",
  async run(env) {
    const { ctx } = env, { r, gain } = openBank(env);
    if (needOpen(env, r)) return;
    if (!pilihBank(env, r)) return;
    const want = game.parseAmount(ctx.args[0], r.rp);
    if (!want) return ctx.reply(tl("rpg.bank.18", { prefix: ctx.pfx, prefix1: ctx.pfx, prefix2: ctx.pfx }));
    const room = game.bankRoom(r);
    if (room <= 0) return ctx.reply(tl("rpg.bank.19", { v: fmt(game.bankCap(r)) }));
    if (!r.rp) return ctx.reply(tl("rpg2.bank.2"));
    const amt = game.deposit(r, want);
    db.save("users");
    await sendAtm(env, r, `Setor Rp${fmt(amt)} berhasil${amt < want ? " (dibatasi saldo / limit)" : ""}. ${interestNote(gain)}`.trim());
  },
});
