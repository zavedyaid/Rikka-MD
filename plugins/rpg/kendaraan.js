import { golonganSim } from "../../lib/rpg/sim.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { HARI, bayar, fmt, kurang } from "../../lib/rpg/hidup.js";

const UNIT = { motor: { harga: 18_000_000, stnk: 400_000, bensin: 200_000 }, mobil: { harga: 150_000_000, stnk: 3_000_000, bensin: 800_000 } };
const PERIODE = 30 * HARI; // 30 hari nyata = 1 tahun STNK di game

export default definePlugin({
  name: "kendaraan",
  aliases: ["motor", "bensin"],
  category: "rpg",
  access: { group: true },
  description: "Beli motor/mobil, isi bensin, bayar pajak STNK",
  usage: "kendaraan [beli motor|mobil | isi | pajak]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx, v = r.kendaraan, u = v && UNIT[v.jenis];
    const [sub = "", jenis = ""] = ctx.args.map((x) => x.toLowerCase());
    if (sub === "beli") {
      if (v) return ctx.reply("Kamu sudah punya kendaraan.");
      if (!Object.hasOwn(UNIT, jenis)) return ctx.reply(`Pilih: *${p}kendaraan beli motor* atau *mobil*`);
      const perlu = jenis === "mobil" ? "A" : "C";
      if (!golonganSim(r).includes(perlu)) return ctx.reply(`Punya SIM ${perlu} dulu: *${p}surat sim ${perlu.toLowerCase()}*`);
      const t = bayar(r, UNIT[jenis].harga);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      r.kendaraan = { jenis, bensin: 1, stnk: Date.now() + PERIODE };
      db.save("users");
      return ctx.reply(`🔑 ${jenis} baru — Rp${fmt(t.total)} (PPN ${fmt(t.ppn)}). Tangki 1 perjalanan, STNK aktif.`);
    }
    if (!v) return ctx.reply(`🛵 Belum punya kendaraan.\nMotor Rp${fmt(UNIT.motor.harga)} · Mobil Rp${fmt(UNIT.mobil.harga)} (+PPN)\n*${p}kendaraan beli motor*`);
    if (sub === "isi") {
      if (v.bensin >= 5) return ctx.reply("Tangki penuh.");
      const t = bayar(r, u.bensin * (5 - v.bensin) / 2);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      v.bensin = 5;
      db.save("users");
      return ctx.reply(`⛽ Tangki penuh — Rp${fmt(t.total)} (PPN ${t.ppn}).`);
    }
    if (sub === "pajak") {
      if (v.stnk - Date.now() > 7 * HARI) return ctx.reply("Pajak STNK belum jatuh tempo (bisa dibayar H-7).");
      if (r.rp < u.stnk) return ctx.reply(kurang(r, u.stnk));
      r.rp -= u.stnk;
      v.stnk = Math.max(v.stnk, Date.now()) + PERIODE;
      db.settings.kasNegara = (db.settings.kasNegara ?? 0) + u.stnk;
      db.save("users", "settings");
      return ctx.reply(`🧾 Pajak STNK Rp${fmt(u.stnk)} lunas.`);
    }
    return ctx.reply(`🛵 *${v.jenis}* · bensin ${v.bensin}/5 · STNK ${v.stnk > Date.now() ? `aktif ${Math.ceil((v.stnk - Date.now()) / HARI)} hari` : "MATI"}\n*${p}kendaraan isi* · *${p}kendaraan pajak*\nDipakai otomatis saat *${p}petualang*: tiket lebih murah 50%.`);
  },
});
