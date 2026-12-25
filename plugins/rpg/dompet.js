import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { HARI, badan } from "../../lib/rpg/hidup.js";
import { KERJAAN } from "./kerja.js";

export default definePlugin({
  name: "dompet",
  category: "rpg",
  access: { group: true },
  description: "Ringkasan Rp, bank, kebutuhan, dokumen, dan tagihan",
  usage: "dompet",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const b = badan(r), s = r.surat ?? {}, now = Date.now();
    const bank = Object.values(r.accounts ?? {}).reduce((n, a) => n + a.saldo, 0);
    const hari = (t) => Math.ceil((t - now) / HARI);
    const tagihan = [];
    const ingat = (nama, t) => { if (t && hari(t) <= 3) tagihan.push(`⚠️ ${nama}: ${t <= now ? "lewat jatuh tempo" : `${hari(t)} hari lagi`}`); };
    ingat("Cicilan KPR", r.rumah?.sisa ? r.rumah.tempo : 0);
    ingat("Sewa rumah", r.rumah?.sampai);
    ingat("Pajak STNK", r.kendaraan?.stnk);
    ingat("Iuran BPJS", r.bpjs);
    return ctx.reply([
      "👛 *DOMPET*",
      `Rp${fmt(r.rp)} · Bank Rp${fmt(bank)}`,
      `❤️ ${r.hp} · 🧠 ${r.pintar} · ⚡ ${r.stamina}`,
      ...Object.entries(r.valas ?? {}).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${Number(n).toLocaleString("id-ID")}`),
      `Kenyang ${b.lapar}% · Minum ${b.haus}% · Stamina ${r.stamina}`,
      `Kerja: ${KERJAAN[r.profesi]?.nama ?? "belum"}`,
      `KTP ${user.warga?.ktp ? "✅" : "—"} · SIM ${s.sim ? "✅" : "—"} · Ijazah ${s.ijazah ?? "—"}`,
      ...tagihan,
    ].join("\n"));
  },
});
