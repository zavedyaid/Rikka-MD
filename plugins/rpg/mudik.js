import { muat, lebaran, geser } from "../../lib/rpg/kalender.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { addXp, STAMINA_MAX } from "../../lib/rpg/rpg.js";
import { bayar, kurang } from "../../lib/rpg/hidup.js";
import { hariWib } from "../../lib/rpg/tahunbaru.js";

export default definePlugin({
  name: "mudik",
  category: "rpg",
  access: { group: true },
  description: "Mudik Lebaran",
  usage: "mudik",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    await muat();
    const hari = hariWib();
    const l = lebaran();
    if (!l) return ctx.reply("Tanggal Lebaran belum tersedia.");
    if (hari < geser(l, -4) || hari > geser(l, 5)) return ctx.reply(`Musim mudik: ${geser(l, -4)} s.d. ${geser(l, 5)}.`);
    const tahun = Number(l.slice(0, 4));
    if (r.mudik === tahun) return ctx.reply("Kamu sudah mudik tahun ini.");
    const t = bayar(r, 350_000);
    if (!t.ok) return ctx.reply(kurang(r, t.total));
    r.mudik = tahun;
    r.stamina = STAMINA_MAX;
    addXp(r, 150);
    db.save("users");
    return ctx.reply(`🚌 Sampai kampung halaman. Tiket Rp${fmt(t.total)} (PPN ${t.ppn}) · stamina penuh · +150 XP`);
  },
});
