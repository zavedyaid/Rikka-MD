import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg, statsOf } from "../../lib/rpg/rpg.js";
import { bayar, fmt, kurang } from "../../lib/rpg/hidup.js";

const TARIF = 1_000; // Rp per 1 HP

export default definePlugin({
  name: "rs",
  aliases: ["berobat", "rumahsakit"],
  category: "rpg",
  access: { group: true },
  description: "Berobat di rumah sakit (gratis dengan BPJS aktif)",
  usage: "rs",
  async run({ ctx, user }) {
    const r = getRpg(user), max = statsOf(r).maxHp, luka = max - r.hp;
    if (luka <= 0) return ctx.reply("🩺 Kamu sehat.");
    if (!(r.bpjs > Date.now())) {
      const t = bayar(r, luka * TARIF);
      if (!t.ok) return ctx.reply(`${kurang(r, t.total)}\nLebih hemat pakai *${ctx.pfx}bpjs*`);
      r.hp = max;
      db.save("users");
      return ctx.reply(`🏥 Sembuh. Biaya Rp${fmt(t.total)} (PPN ${t.ppn}).`);
    }
    r.hp = max;
    db.save("users");
    return ctx.reply("🏥 Sembuh. Ditanggung BPJS.");
  },
});
