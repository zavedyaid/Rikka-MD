import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg, statsOf, STAMINA_MAX } from "../../lib/rpg/rpg.js";
import { HARI, bayar, fmt, kurang } from "../../lib/rpg/hidup.js";

const SEWA = { kos: 700_000, kontrak: 1_800_000 }; // per 7 hari
const KPR = { dp: 20_000_000, cicilan: 3_000_000, kali: 24 };
const TOKEN = 50_000;

export default definePlugin({
  name: "rumah",
  aliases: ["kos", "kpr"],
  category: "rpg",
  access: { group: true },
  description: "Ngekos, ngontrak, atau KPR; beli token listrik lalu istirahat",
  usage: "rumah [kos | kontrak | kpr | cicil | token | tidur]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx, sub = String(ctx.args[0] ?? "").toLowerCase(), now = Date.now();
    const h = (r.rumah ??= { token: 0 });
    if (SEWA[h.tipe] && h.sampai <= now) { delete h.tipe; delete h.sampai; }
    const simpan = (teks) => { db.save("users"); return ctx.reply(teks); };

    if (sub === "kos" || sub === "kontrak") {
      if (h.tipe === "kpr") return ctx.reply("Kamu sudah punya rumah KPR.");
      if (h.tipe && h.tipe !== sub) return ctx.reply(`Sewa ${h.tipe} kamu masih berjalan.`);
      const t = bayar(r, SEWA[sub]);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      h.tipe = sub;
      h.sampai = Math.max(h.sampai ?? now, now) + 7 * HARI;
      return simpan(`🏠 Sewa ${sub} 7 hari — Rp${fmt(t.total)} (PPN ${t.ppn}).`);
    }
    if (sub === "kpr") {
      if (h.tipe === "kpr") return ctx.reply("KPR-mu sudah jalan.");
      if (!user.warga?.ktp || !r.profesi) return ctx.reply("KPR butuh KTP dan pekerjaan tetap.");
      const t = bayar(r, KPR.dp);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      Object.assign(h, { tipe: "kpr", sisa: KPR.kali, tempo: now + 7 * HARI });
      delete h.sampai;
      return simpan(`🏡 KPR disetujui. DP Rp${fmt(t.total)} (termasuk PPN). Cicilan Rp${Number(KPR.cicilan).toLocaleString("id-ID")} tiap 7 hari × ${KPR.kali}.`);
    }
    if (sub === "cicil") {
      if (h.tipe !== "kpr" || !h.sisa) return ctx.reply("Tidak ada cicilan.");
      if (r.rp < KPR.cicilan) return ctx.reply(kurang(r, KPR.cicilan));
      r.rp -= KPR.cicilan;
      h.sisa -= 1;
      h.tempo += 7 * HARI;
      return simpan(h.sisa ? `✅ Cicilan dibayar. Sisa ${h.sisa}×.` : "🎉 KPR lunas. Rumah jadi milikmu.");
    }
    if (sub === "token") {
      const t = bayar(r, TOKEN);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      h.token += 5;
      return simpan(`⚡ Token masuk (${h.token} malam) — Rp${fmt(t.total)} (PPN ${t.ppn}).`);
    }
    if (sub === "tidur") {
      if (!h.tipe) return ctx.reply(`Belum punya tempat tinggal: *${p}rumah kos*`);
      if (h.sisa && h.tempo < now) return ctx.reply(`Cicilan menunggak. Bayar dulu: *${p}rumah cicil*`);
      if (!h.token) return ctx.reply(`Listrik mati. Beli token: *${p}rumah token*`);
      if (now - (h.tidur ?? 0) < 3_600_000) return ctx.reply("Belum ngantuk. Tidur lagi 1 jam kemudian.");
      h.tidur = now;
      h.token -= 1;
      r.stamina = STAMINA_MAX;
      r.hp = statsOf(r).maxHp;
      return simpan("😴 Tidur nyenyak. HP & stamina penuh.");
    }
    const status = !h.tipe ? "belum punya" : h.tipe === "kpr" ? (h.sisa ? `KPR, sisa ${h.sisa} cicilan${h.tempo < now ? " (MENUNGGAK)" : ""}` : "rumah sendiri") : `${h.tipe}, sisa ${Math.ceil((h.sampai - now) / HARI)} hari`;
    return ctx.reply([`🏠 *TEMPAT TINGGAL*: ${status}`, `⚡ Token: ${h.token} malam`, "", `*${p}rumah kos* — Rp${Number(SEWA.kos).toLocaleString("id-ID")}/7 hari`, `*${p}rumah kontrak* — Rp${Number(SEWA.kontrak).toLocaleString("id-ID")}/7 hari`, `*${p}rumah kpr* — DP Rp${Number(KPR.dp).toLocaleString("id-ID")}`, `*${p}rumah token* — Rp${Number(TOKEN).toLocaleString("id-ID")} · *${p}rumah tidur*`].join("\n"));
  },
});
