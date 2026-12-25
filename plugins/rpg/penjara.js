import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { bebaskan, sisaPenjara } from "../../lib/rpg/penjara.js";
import { fmt } from "./_shared.js";

const DENDA = 50_000; // Rp per sisa menit

export default definePlugin({
  name: "penjara",
  aliases: ["sel"],
  category: "rpg",
  access: { group: true },
  description: "Status penjara, bayar denda, atau kerja di lapas",
  usage: "penjara [tebus|kerja]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx, sisa = sisaPenjara(r), sub = String(ctx.args[0] ?? "").toLowerCase();
    if (!sisa) return ctx.reply("🕊️ Kamu bebas. Tetap jaga kelakuan.");
    const denda = sisa * DENDA;
    if (sub === "tebus") {
      if (r.rp < denda) return ctx.reply(`Denda Rp${fmt(denda)}, dompetmu Rp${fmt(r.rp)}.`);
      r.rp -= denda;
      db.settings.kasNegara = (db.settings.kasNegara ?? 0) + denda;
      bebaskan(r);
      db.save("settings"); db.save("users");
      return ctx.reply(`⚖️ Denda Rp${fmt(denda)} disetor ke kas negara. Kamu bebas.`);
    }
    if (sub === "kerja") {
      if (Date.now() - (r.cd.lapas ?? 0) < 60_000) return ctx.reply("⏳ Istirahat dulu, 1 menit.");
      r.cd.lapas = Date.now();
      r.penjara.sampai -= 2 * 60_000;
      db.save("users");
      return ctx.reply(sisaPenjara(r) ? `🧹 Kerja bakti di lapas. Hukuman berkurang 2 menit, sisa ${sisaPenjara(r)} menit.` : "🕊️ Kerja baktimu selesai. Kamu bebas.");
    }
    return ctx.reply(`⛓️ *LAPAS RIKKA*\nKasus: ${r.penjara.kasus}\nSisa: ${sisa} menit\n\n*${p}penjara tebus* — denda resmi Rp${fmt(denda)}\n*${p}penjara kerja* — potong 2 menit`);
  },
});
