import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { BATAS_BUNGA, BIFAST, JENIS, METERAI, PTKP, dataPajak } from "../../lib/rpg/pajak.js";
import { fmt } from "./_shared.js";

export default definePlugin({
  name: "pajak",
  aliases: ["pph", "spt"],
  category: "rpg",
  access: { group: true },
  description: "Laporan pajakmu & kas negara",
  usage: "pajak",
  async run({ ctx, user }) {
    const d = dataPajak(getRpg(user));
    db.save("users");
    const baris = (o) => Object.entries(JENIS).map(([k, label]) => `• ${label}: Rp${fmt(o[k] ?? 0)}`);
    return ctx.reply([
      "🧾 *LAPORAN PAJAK*", "", "*Bulan ini*", `Penghasilan kerja: Rp${fmt(d.income)} (PTKP Rp${fmt(PTKP)})`, ...baris(d.bulanan), "",
      "*Sepanjang waktu*", ...baris(d.total), "", `🏛️ Kas negara (semua pemain): Rp${fmt(db.settings.kasNegara ?? 0)}`, "",
      "*Aturan*", "• PPh 21 progresif 5–35% di atas PTKP", "• PPN 11% saat belanja di toko", `• Pajak bunga 20% kalau simpanan > Rp${fmt(BATAS_BUNGA)}`, `• Meterai Rp${Number(METERAI).toLocaleString("id-ID")} · BI-FAST Rp${Number(BIFAST).toLocaleString("id-ID")}`,
    ].join("\n"));
  },
});
