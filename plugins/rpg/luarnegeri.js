import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import * as game from "../../lib/rpg/rpg.js";
import { bayar, kurang, badan, fmt } from "../../lib/rpg/hidup.js";
import { teksKondisi } from "../../lib/rpg/kondisi.js";
import { BIAYA_PASPOR, pasporAktif } from "../../lib/rpg/paspor.js";
import { uang, tambah, kurs } from "../../lib/rpg/valas.js";

// kode → pekerjaan, negara, mata uang, gaji per shift, syarat level & kepintaran, tiket (Rp)
const KERJA = {
  sawit: ["Pekerja Kebun Sawit", "Malaysia", "MYR", [120, 200], 3, 20, 1_500_000],
  art: ["Asisten Rumah Tangga", "Hong Kong", "HKD", [200, 320], 3, 25, 5_000_000],
  umrah: ["Sopir Hotel", "Arab Saudi", "SAR", [150, 260], 5, 30, 9_000_000],
  pabrik: ["Operator Pabrik", "Taiwan", "TWD", [1200, 2000], 5, 35, 6_000_000],
  kapal: ["Awak Kapal Perikanan", "Korea Selatan", "KRW", [90_000, 150_000], 7, 35, 8_000_000],
  caregiver: ["Perawat Lansia", "Jepang", "JPY", [12_000, 18_000], 8, 50, 8_000_000],
  chef: ["Koki Restoran", "Singapura", "SGD", [110, 200], 10, 50, 2_000_000],
  farm: ["Petik Buah (WHV)", "Australia", "AUD", [160, 260], 10, 45, 9_000_000],
  engineer: ["Teknisi", "Jerman", "EUR", [140, 260], 15, 70, 14_000_000],
  nurse: ["Perawat Rumah Sakit", "Inggris", "GBP", [130, 230], 15, 70, 15_000_000],
  it: ["Software Engineer", "Amerika Serikat", "USD", [220, 400], 20, 80, 18_000_000],
};
const STAMINA = 30, JEDA = 30 * 60_000;

export default definePlugin({
  name: "luarnegeri",
  aliases: ["tki", "kerjaln"],
  category: "rpg",
  access: { group: true },
  description: "Kerja di luar negeri, digaji mata uang asing",
  usage: "luarnegeri [berangkat <kode> | kerja | pulang]",
  async run({ ctx, user }) {
    const r = game.getRpg(user), p = ctx.pfx;
    const [sub = "", arg = ""] = ctx.args.map((x) => x.toLowerCase());
    const simpan = (teks) => { db.save("users"); return ctx.reply(teks); };

    if (sub === "berangkat") {
      if (!Object.hasOwn(KERJA, arg)) return ctx.reply(`Kode tidak ada. Lihat: *${p}luarnegeri*`);
      const [nama, negara, , , lv, pintar, tiket] = KERJA[arg];
      if (!pasporAktif(r)) return ctx.reply(`🛂 Paspor belum ada / kedaluwarsa. Buat dulu: *${p}paspor buat*`);
      if (r.diLuar) return ctx.reply(`Kamu masih di luar negeri. Pulang dulu: *${p}luarnegeri pulang*`);
      if (r.lvl < lv) return ctx.reply(`🔒 Butuh level ${lv}.`);
      if (r.pintar < pintar) return ctx.reply(`🧠 Butuh kepintaran ${pintar} (punya ${r.pintar}). Latih dengan *${p}belajar*`);
      const t = bayar(r, tiket);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      r.diLuar = arg;
      return simpan(`✈️ Berangkat ke *${negara}* sebagai ${nama}. Tiket & proses Rp${fmt(t.total)}.\nKerja: *${p}luarnegeri kerja*`);
    }
    if (sub === "pulang") {
      if (!r.diLuar) return ctx.reply("Kamu di Indonesia.");
      delete r.diLuar;
      return simpan(`🏠 Pulang ke Indonesia. Tukar gajimu di *${p}valas*`);
    }
    if (sub === "kerja") {
      if (!r.diLuar) return ctx.reply(`Berangkat dulu: *${p}luarnegeri berangkat <kode>*`);
      const [nama, negara, mata, [min, max]] = KERJA[r.diLuar];
      const b = badan(r);
      if (!b.lapar || !b.haus) return ctx.reply(`🥵 Makan/minum dulu: *${p}makan*`);
      if (r.hp < 20) return ctx.reply(`🤒 Kesehatanmu terlalu rendah. Berobat di *${p}rs* atau tunggu pulih.`);
      const stop = game.preflight(r, STAMINA, false);
      if (stop) return ctx.reply(stop);
      const tunggu = game.cooldownLeft(r, "luarnegeri", JEDA);
      if (tunggu) return ctx.reply(`⏳ Shift berikutnya ${Math.ceil(tunggu / 60_000)} menit lagi.`);
      const gaji = min + Math.floor(Math.random() * (max - min + 1));
      r.stamina -= STAMINA; tambah(r, mata, gaji); game.addXp(r, 40);
      game.startCooldown(r, "luarnegeri");
      return simpan(`🌏 *${nama} — ${negara}*\nGaji: *${uang(mata, gaji)}* (≈ Rp${fmt(Math.round(gaji * kurs(mata)))})\n${teksKondisi(r, game.statsOf(r).maxHp)}`);
    }
    return ctx.reply([
      "🌏 *KERJA LUAR NEGERI*", `Posisi: ${r.diLuar ? KERJA[r.diLuar][1] : "Indonesia"} · Paspor: ${pasporAktif(r) ? "✅" : "belum"}`, "",
      ...Object.entries(KERJA).map(([id, [nama, negara, mata, [min, max], lv, pintar]]) => `• *${id}* — ${nama}, ${negara}\n  ${mata} ${fmt(min)}–${fmt(max)} · Lv ${lv} · 🧠 ${pintar}`), "",
      `1. *${p}paspor buat* (Rp${fmt(BIAYA_PASPOR)})`, `2. *${p}luarnegeri berangkat sawit*`, `3. *${p}luarnegeri kerja*`, `4. *${p}valas tukar all myr idr*`,
    ].join("\n"));
  },
});
