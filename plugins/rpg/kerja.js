import { catatLomba } from "../../lib/rpg/tahunbaru.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import * as game from "../../lib/rpg/rpg.js";
import { badan, syaratKerja } from "../../lib/rpg/hidup.js";
import { potongPPh } from "../../lib/rpg/pajak.js";
import { fmt } from "./_shared.js";

const STAMINA = 12, JEDA = 10 * 60_000;
export const KERJAAN = {
  parkir: { nama: "Tukang Parkir", lv: 1, gaji: [60_000, 120_000] },
  petani: { nama: "Petani", lv: 1, gaji: [80_000, 160_000] },
  nelayan: { nama: "Nelayan", lv: 1, gaji: [70_000, 200_000] },
  bakso: { nama: "Pedagang Bakso", lv: 1, gaji: [90_000, 180_000] },
  kuli: { nama: "Kuli Bangunan", lv: 1, gaji: [100_000, 170_000] },
  kasir: { nama: "Kasir Minimarket", lv: 2, gaji: [130_000, 180_000] },
  satpam: { nama: "Satpam", lv: 2, gaji: [140_000, 180_000] },
  pabrik: { nama: "Buruh Pabrik", lv: 3, gaji: [160_000, 210_000] },
  angkot: { nama: "Sopir Angkot", lv: 3, gaji: [120_000, 260_000] },
  montir: { nama: "Montir Bengkel", lv: 4, gaji: [150_000, 280_000] },
  barber: { nama: "Tukang Cukur", lv: 4, gaji: [140_000, 260_000] },
  konten: { nama: "Konten Kreator", lv: 5, gaji: [20_000, 600_000] },
  guru: { nama: "Guru", lv: 6, gaji: [240_000, 300_000] },
  perawat: { nama: "Perawat", lv: 7, gaji: [260_000, 340_000] },
  bidan: { nama: "Bidan", lv: 7, gaji: [260_000, 340_000] },
  asn: { nama: "ASN", lv: 8, gaji: [300_000, 360_000] },
  bank: { nama: "Pegawai Bank", lv: 9, gaji: [320_000, 400_000] },
  polisi: { nama: "Polisi", lv: 10, gaji: [340_000, 420_000] },
  tni: { nama: "Prajurit TNI", lv: 10, gaji: [340_000, 420_000] },
  programmer: { nama: "Programmer", lv: 12, gaji: [350_000, 600_000] },
  dokter: { nama: "Dokter", lv: 15, gaji: [500_000, 700_000] },
  pilot: { nama: "Pilot", lv: 20, gaji: [650_000, 900_000] },
};

export default definePlugin({
  name: "kerja",
  aliases: ["work", "bekerja", "loker", "lowongan", "gawe"],
  category: "rpg",
  access: { group: true },
  description: "Lamar pekerjaan, masuk shift, terima gaji",
  usage: "kerja [list | lamar <kode> | resign]",
  async run({ ctx, user }) {
    const r = game.getRpg(user), p = ctx.pfx;
    const [arg = "", kode = ""] = ctx.args.map((x) => x.toLowerCase());
    const kerja = KERJAAN[r.profesi];
    // ".kerja" saja: masuk shift kalau sudah punya pekerjaan, kalau belum tampilkan lowongan.
    const sub = arg || (kerja ? "masuk" : "list");

    if (sub === "lamar") {
      const k = Object.hasOwn(KERJAAN, kode) ? KERJAAN[kode] : null;
      if (!k) return ctx.reply(`Kode tidak ada. Lihat daftar: *${p}kerja list*`);
      if (!user.warga?.ktp) return ctx.reply(`🪪 Melamar kerja butuh KTP. Buat KK lalu KTP di *${p}dukcapil*`);
      if (r.lvl < k.lv) return ctx.reply(`🔒 ${k.nama} butuh level ${k.lv} (levelmu ${r.lvl}).`);
      const syarat = syaratKerja(r, kode, p, true);
      if (syarat) return ctx.reply(syarat);
      r.profesi = kode;
      db.save("users");
      return ctx.reply(`🤝 Diterima sebagai *${k.nama}*. Mulai kerja: *${p}kerja*`);
    }

    if (sub === "resign") {
      if (!kerja) return ctx.reply("Kamu belum punya pekerjaan.");
      delete r.profesi;
      db.save("users");
      return ctx.reply(`👋 Kamu resign dari ${kerja.nama}.`);
    }

    if (sub === "masuk") {
      if (!kerja) return ctx.reply(`Lamar dulu: *${p}kerja list*`);
      const syarat = syaratKerja(r, r.profesi, p, false);
      if (syarat) return ctx.reply(syarat);
      const b = badan(r);
      if (!b.lapar || !b.haus) return ctx.reply(`🥵 Kamu ${b.lapar ? "kehausan" : "kelaparan"}. Makan/minum dulu: *${p}makan*`);
      if (r.pintar < 10) return ctx.reply(`🧠 Kepintaranmu terlalu rendah (${r.pintar}/100). Latih dulu: *${p}belajar*`);
      if (r.hp < 10) return ctx.reply(`🤒 Kesehatanmu terlalu rendah. Berobat di *${p}rs* dulu.`);
      const stop = game.preflight(r, STAMINA, false);
      if (stop) return ctx.reply(stop);
      const tunggu = game.cooldownLeft(r, "loker", JEDA);
      if (tunggu) return ctx.reply(`⏳ Shift berikutnya ${Math.ceil(tunggu / 60_000)} menit lagi.`);
      const [min, max] = db.settings.gaji?.[r.profesi] ?? kerja.gaji, pokok = min + Math.floor(Math.random() * (max - min + 1));
      // Naik jabatan dari jumlah shift di pekerjaan yang sama.
      const shift = ((r.shift ??= {})[r.profesi] = (r.shift[r.profesi] ?? 0) + 1);
      const [jabatan, bonus] = shift >= 30 ? ["Kepala", 0.3] : shift >= 10 ? ["Senior", 0.15] : ["Staf", 0];
      const gaji = Math.round(pokok * (1 + bonus));
      r.stamina -= STAMINA;
      r.rp += gaji;
      catatLomba(r, ctx.chatId, gaji);
      const pph = potongPPh(r, gaji);
      game.addXp(r, 15);
      game.startCooldown(r, "loker");
      db.save("users");
      return ctx.reply(`🧾 *SLIP GAJI — ${kerja.nama}* (${jabatan}, shift ke-${shift})\nGaji: Rp${fmt(gaji)}\nPPh 21: Rp${fmt(pph)}\nDiterima: *Rp${fmt(gaji - pph)}*\n✨ +15 XP`);
    }

    const daftar = Object.entries(KERJAAN).map(([id, k]) => `${r.lvl >= k.lv ? "✅" : "🔒"} *${id}* — ${k.nama} · Lv ${k.lv} · Rp${Number(k.gaji[0]).toLocaleString("id-ID")}–${k.gaji[1]}`);
    return ctx.reply([`💼 *LOWONGAN KERJA*`, `Pekerjaanmu: ${kerja?.nama ?? "belum ada"}`, "", ...daftar, "", `Lamar: *${p}kerja lamar bakso*`, `Kerja: *${p}kerja* · Daftar: *${p}kerja list* · Berhenti: *${p}kerja resign*`].join("\n"));
  },
});
