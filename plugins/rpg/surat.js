import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { HARI, fmt, kurang } from "../../lib/rpg/hidup.js";
import { mintaKuis, pakaiKuis } from "../../lib/rpg/kuis.js";
import { klaim } from "../../lib/warga/warga.js";
import { kirimFormulir } from "../../lib/warga/rich.js";
import { SIM, golonganSim } from "../../lib/rpg/sim.js";

const SKCK = 30_000;

export default definePlugin({
  name: "surat",
  aliases: ["dokumen", "sim"],
  category: "rpg",
  access: { group: true },
  description: "Urus SIM (A, B1, B2, C, C1, C2, D, D1) dan SKCK",
  usage: "surat [sim <golongan> | skck]",
  async run(env) {
    const { ctx, user } = env;
    const r = getRpg(user), p = ctx.pfx, s = (r.surat ??= {});
    const key = String(ctx.args[0] ?? "").toLowerCase(), gol = String(ctx.args[1] ?? "").toUpperCase();
    const punya = golonganSim(r);
    if (key.startsWith("sim~")) {
      const res = klaim(user, ctx.senderId, ctx.args.join(""), p);
      return ctx.reply(res.ok ? `✅ SIM terbit, berlaku 5 tahun (-Rp${fmt(res.biaya)})\nSIM kamu: ${golonganSim(r).join(", ")}` : `❌ ${res.error}`);
    }
    if (key === "ijazah") return ctx.reply(`🏫 Ijazah didapat lewat ujian: *${p}sekolah*`);
    if (key !== "skck" && (key !== "sim" || !Object.hasOwn(SIM, gol))) {
      return ctx.reply([
        "📁 *SURAT*", `SIM: ${punya.join(", ") || "belum"} · SKCK: ${s.skck?.sampai > Date.now() ? "✅" : "belum"} · Ijazah: ${s.ijazah ?? "belum"}`, "",
        ...Object.entries(SIM).map(([g, x]) => `• *SIM ${g}* — ${x.untuk}\n  Rp${fmt(x.biaya)} · ${x.umur}+${x.syarat ? ` · punya SIM ${x.syarat}` : ""}`), "",
        `Buat: *${p}surat sim c*`, `SKCK: *${p}surat skck* (Rp${fmt(SKCK)})`,
      ].join("\n"));
    }
    if (!user.warga?.ktp) return ctx.reply(`🪪 Perlu KTP dulu: *${p}dukcapil ktp*`);
    const x = key === "sim" ? SIM[gol] : null, biaya = x ? x.biaya : SKCK;
    if (x) {
      if (s.golongan?.[gol] > Date.now()) return ctx.reply(`SIM ${gol} kamu masih berlaku.`);
      if (!(Number(user.reg?.age) >= x.umur)) return ctx.reply(`SIM ${gol} hanya untuk umur ${x.umur} tahun ke atas.`);
      if (x.syarat && !punya.includes(x.syarat)) return ctx.reply(`Harus punya SIM ${x.syarat} dulu: *${p}surat sim ${x.syarat.toLowerCase()}*`);
    } else if (s.skck?.sampai > Date.now()) return ctx.reply("SKCK kamu masih berlaku.");
    if (r.rp < biaya) return ctx.reply(kurang(r, biaya));
    if (x) return kirimFormulir(env, "sim", { nama: `SIM ${gol}`, biaya, perintah: "sim", gol });
    const soal = mintaKuis(r, "skck", "surat skck", p);
    if (soal) { db.save("users"); return ctx.reply(soal); }
    pakaiKuis(r, "skck");
    r.rp -= biaya;
    s.skck = { sampai: Date.now() + 180 * HARI, catatan: r.catatan ?? 0 };
    db.save("users");
    const hasil = r.catatan ? `SKCK terbit, tercatat ${r.catatan} kasus.` : "SKCK terbit, bersih. Berlaku 6 bulan.";
    return ctx.reply(`✅ ${hasil} (-Rp${fmt(biaya)})`);
  },
});
