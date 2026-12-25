import { catatLomba } from "../../lib/rpg/tahunbaru.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { potongPPh } from "../../lib/rpg/pajak.js";
import { bayar, fmt, kurang } from "../../lib/rpg/hidup.js";

// modal, harga kulakan per porsi, harga jual per porsi, porsi laku per jam
const JENIS = { angkringan: { modal: 800_000, beli: 4_000, jual: 8_000, laku: 4 }, warung: { modal: 2_500_000, beli: 8_000, jual: 16_000, laku: 6 } };
const MAKS = 200;

// Hitung porsi yang laku sejak terakhir dicek.
const jualan = (s) => {
  const j = JENIS[s.jenis], jam = 3_600_000 / j.laku;
  const n = Math.min(s.stok, Math.floor((Date.now() - s.at) / jam));
  s.stok -= n;
  s.omzet += n * j.jual;
  s.at = s.stok ? s.at + n * jam : Date.now();
};

export default definePlugin({
  name: "usaha",
  aliases: ["dagang"],
  category: "rpg",
  access: { group: true },
  description: "Buka angkringan atau warung sendiri",
  usage: "usaha [buka angkringan|warung | stok <jumlah> | ambil]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const [sub = "", arg = ""] = ctx.args.map((x) => x.toLowerCase());
    if (sub === "buka") {
      if (r.usaha) return ctx.reply("Kamu sudah punya usaha.");
      if (!Object.hasOwn(JENIS, arg)) return ctx.reply(`Pilih: *${p}usaha buka angkringan* atau *warung*`);
      if (!user.warga?.ktp) return ctx.reply(`Buka usaha butuh KTP: *${p}dukcapil ktp*`);
      const t = bayar(r, JENIS[arg].modal);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      r.usaha = { jenis: arg, stok: 0, omzet: 0, at: Date.now() };
      db.save("users");
      return ctx.reply(`🏪 ${arg} dibuka — Rp${fmt(t.total)} (PPN ${fmt(t.ppn)}). Isi stok: *${p}usaha stok 50*`);
    }
    const s = r.usaha;
    if (!s) return ctx.reply(`🏪 Belum punya usaha.\nAngkringan Rp${Number(JENIS.angkringan.modal).toLocaleString("id-ID")} · Warung Rp${fmt(JENIS.warung.modal)} (+PPN)\n*${p}usaha buka angkringan*`);
    jualan(s);
    const j = JENIS[s.jenis];
    if (sub === "stok") {
      const n = Math.min(Math.floor(Number(arg)) || 0, MAKS - s.stok);
      if (n <= 0) return ctx.reply(`Contoh: *${p}usaha stok 50* (maks ${MAKS} porsi)`);
      const t = bayar(r, n * j.beli);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      s.stok += n;
      db.save("users");
      return ctx.reply(`📦 Kulakan ${n} porsi — Rp${fmt(t.total)} (PPN ${fmt(t.ppn)}). Stok ${s.stok}.`);
    }
    if (sub === "ambil") {
      if (!s.omzet) return ctx.reply("Belum ada penjualan.");
      const uang = s.omzet;
      s.omzet = 0;
      r.rp += uang;
      catatLomba(r, ctx.chatId, uang);
      const pph = potongPPh(r, uang);
      db.save("users");
      return ctx.reply(`💰 Omzet Rp${fmt(uang)} · PPh Rp${fmt(pph)} · diterima *Rp${fmt(uang - pph)}*`);
    }
    db.save("users");
    return ctx.reply(`🏪 *${s.jenis}*\nStok ${s.stok} porsi · laku ${j.laku}/jam\nOmzet belum diambil: Rp${fmt(s.omzet)}\n*${p}usaha stok <jumlah>* · *${p}usaha ambil*`);
  },
});
