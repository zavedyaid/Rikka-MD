import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { negara } from "../../lib/rpg/negara.js";

export default definePlugin({
  name: "kebijakan",
  category: "rpg",
  access: { group: true },
  description: "Kebijakan presiden",
  usage: "kebijakan [bansos <100000-500000> | korupsi <jumlah>]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const n = negara(), [sub = "", val = ""] = ctx.args.map((x) => x.toLowerCase()), angka = Math.floor(Number(val)) || 0;
    if (!sub) return ctx.reply(`🏛️ Bansos Rp${Number(n.bansos).toLocaleString("id-ID")} · Kas negara Rp${fmt(db.settings.kasNegara ?? 0)}`);
    if (n.presiden !== ctx.senderId) return ctx.reply("Hanya presiden yang bisa mengatur.");
    if (sub === "bansos" && angka >= 100_000 && angka <= 500_000) n.bansos = angka;
    else if (sub === "korupsi" && angka > 0 && angka <= Math.min(5000, db.settings.kasNegara ?? 0)) {
      db.settings.kasNegara -= angka;
      r.rp += angka;
      n.korupsi += angka;
    } else return ctx.reply(`Contoh: *${p}kebijakan bansos 300000*`);
    db.save("settings", "users");
    return ctx.reply(sub === "bansos" ? `✅ Bansos jadi Rp${Number(n.bansos).toLocaleString("id-ID")}.` : `🤫 Rp${fmt(angka)} masuk kantong pribadi. Hati-hati KPK.`);
  },
});
