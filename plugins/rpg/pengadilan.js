import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { bebaskan, masukPenjara, sisaPenjara } from "../../lib/rpg/penjara.js";

export default definePlugin({
  name: "pengadilan",
  category: "rpg",
  access: { group: true },
  description: "Sidang perkara saat ditahan",
  usage: "pengadilan [pengacara|banding]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const sisa = sisaPenjara(r), sub = String(ctx.args[0] ?? "").toLowerCase();
    if (!sisa) return ctx.reply("⚖️ Kamu tidak punya perkara.");
    if (!["pengacara", "banding"].includes(sub)) return ctx.reply(`⚖️ *PENGADILAN*\nPerkara: ${r.penjara.kasus} · sisa ${sisa} menit\n\n*${p}pengadilan pengacara* — Rp300.000, 50% bebas\n*${p}pengadilan banding* — gratis, 30% bebas, 20% hukuman +5 menit\nSatu kali per perkara.`);
    if (r.penjara.sidang) return ctx.reply("Perkaramu sudah diputus.");
    if (sub === "pengacara") {
      if (r.rp < 300_000) return ctx.reply("Jasa pengacara Rp300.000, uang kurang.");
      r.rp -= 300_000;
    }
    r.penjara.sidang = true;
    const x = Math.random();
    let hasil = "Hakim menolak. Hukuman tetap.";
    if (x < (sub === "pengacara" ? 0.5 : 0.3)) { bebaskan(r); hasil = "Kamu diputus bebas."; }
    else if (sub === "banding" && x > 0.8) { r.penjara.sampai += 5 * 60_000; hasil = "Banding memberatkan: +5 menit."; }
    db.save("users");
    return ctx.reply(`⚖️ ${hasil}`);
  },
});
