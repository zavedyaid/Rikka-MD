import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { negara } from "../../lib/rpg/negara.js";
import { HARI } from "../../lib/rpg/hidup.js";

export default definePlugin({
  name: "bansos",
  category: "rpg",
  access: { group: true },
  description: "Bantuan dari kas negara untuk warga yang kesulitan",
  usage: "bansos",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const harta = r.rp + Object.values(r.accounts ?? {}).reduce((n, a) => n + a.saldo, 0);
    if (!user.warga?.ktp) return ctx.reply(`Bansos butuh KTP: *${p}dukcapil ktp*`);
    if (harta >= 2_000_000) return ctx.reply("Bansos hanya untuk warga dengan harta di bawah Rp2.000.000.");
    if (Date.now() - (r.bansos ?? 0) < 7 * HARI) return ctx.reply("Bansos cuma sekali per 7 hari.");
    const kas = db.settings.kasNegara ?? 0;
    const nilai = negara().bansos;
    if (kas < nilai) return ctx.reply("Kas negara belum cukup.");
    db.settings.kasNegara = kas - nilai;
    r.rp += nilai;
    r.bansos = Date.now();
    db.save("users", "settings");
    return ctx.reply(`🤲 Bansos Rp${Number(nilai).toLocaleString("id-ID")} cair dari kas negara.`);
  },
});
