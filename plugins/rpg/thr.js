import { muat, lebaran, geser } from "../../lib/rpg/kalender.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { potongPPh } from "../../lib/rpg/pajak.js";
import { hariWib } from "../../lib/rpg/tahunbaru.js";
import { KERJAAN } from "./kerja.js";

export default definePlugin({
  name: "thr",
  category: "rpg",
  access: { group: true },
  description: "Ambil THR menjelang Lebaran",
  usage: "thr",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    await muat();
    const hari = hariWib();
    const l = lebaran();
    if (!l) return ctx.reply("Tanggal Lebaran belum tersedia.");
    if (hari < geser(l, -14) || hari >= l) return ctx.reply(`THR cair ${geser(l, -14)} s.d. ${geser(l, -1)}.`);
    const tahun = Number(l.slice(0, 4));
    const k = KERJAAN[r.profesi];
    if (!k) return ctx.reply(`THR hanya untuk yang bekerja: *${p}kerja*`);
    if (r.thr === tahun) return ctx.reply("THR tahun ini sudah diambil.");
    const thr = (k.gaji[0] + k.gaji[1]) * 3;
    r.thr = tahun;
    r.rp += thr;
    const pph = potongPPh(r, thr);
    db.save("users");
    return ctx.reply(`🧧 THR Rp${fmt(thr)}, PPh Rp${fmt(pph)}, diterima *Rp${fmt(thr - pph)}*`);
  },
});
