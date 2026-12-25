import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { VALAS, kode, kurs, uang, saldo, tukar } from "../../lib/rpg/valas.js";

export default definePlugin({
  name: "valas",
  aliases: ["kurs", "moneychanger", "tukaruang"],
  category: "rpg",
  access: { group: true },
  description: "Kurs, dompet mata uang asing, dan tukar uang",
  usage: "valas [tukar <jumlah|all> <dari> <ke>]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const [sub = "", j = "", a = "", b = "IDR"] = ctx.args.map((x) => x.toLowerCase());
    if (sub === "tukar") {
      const dari = kode(a), ke = kode(b);
      if (!dari || !ke) return ctx.reply(`Contoh: *${p}valas tukar 100 usd idr*\nKode: IDR, ${Object.keys(VALAS).join(", ")}`);
      const teks = j.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
      const jumlah = /^(all|semua)$/.test(j) ? saldo(r, dari) : Number(teks);
      const res = tukar(r, dari, ke, jumlah);
      if (res.error) return ctx.reply(res.error === "sama" ? "Mata uangnya sama." : res.error === "kecil" ? "Jumlahnya terlalu kecil." : `Saldo ${dari} tidak cukup (punya ${uang(dari, saldo(r, dari))}).`);
      db.save("users");
      return ctx.reply(`💱 ${uang(dari, jumlah)} → *${uang(ke, res.hasil)}*\n_Sudah dipotong selisih 1,5%_`);
    }
    const punya = Object.keys(VALAS).filter((k) => saldo(r, k) > 0);
    return ctx.reply([
      "💱 *MONEY CHANGER*", `🇮🇩 Rupiah: ${uang("IDR", r.rp)}`, ...punya.map((k) => `• ${VALAS[k][0]}: ${uang(k, saldo(r, k))}`), "",
      "*Kurs hari ini*", ...Object.entries(VALAS).map(([k, [nama]]) => `• 1 ${k} (${nama}) = ${uang("IDR", kurs(k))}`), "",
      `Tukar: *${p}valas tukar 100 usd idr*`,
    ].join("\n"));
  },
});
