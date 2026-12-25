import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";

const URUT = ["SD", "SMP", "SMA", "S1"];
const UJIAN = {
  SD: [50_000, "Berapa 7 × 8?", "56"],
  SMP: [150_000, "Planet terdekat dari Matahari?", "merkurius"],
  SMA: [300_000, "Proklamasi kemerdekaan RI dibacakan tahun berapa?", "1945"],
  S1: [1_500_000, "Jika 3x + 5 = 20, berapa x?", "5"],
};

export default definePlugin({
  name: "sekolah",
  category: "rpg",
  access: { group: true },
  description: "Sekolah SD sampai S1 lewat ujian",
  usage: "sekolah [jawab <jawaban>]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const s = (r.surat ??= {}), tingkat = URUT[URUT.indexOf(s.ijazah) + 1];
    if (!tingkat) return ctx.reply("🎓 Pendidikanmu sudah S1.");
    const [biaya, soal, kunci] = UJIAN[tingkat];
    if (String(ctx.args[0] ?? "").toLowerCase() !== "jawab") return ctx.reply(`🏫 *Ujian ${tingkat}* (biaya Rp${Number(biaya).toLocaleString("id-ID")} per percobaan)\n${soal}\n\nJawab: *${p}sekolah jawab ...*`);
    if (r.rp < biaya) return ctx.reply(`Butuh Rp${Number(biaya).toLocaleString("id-ID")}.`);
    r.rp -= biaya;
    const lulus = ctx.args.slice(1).join(" ").trim().toLowerCase() === kunci;
    if (lulus) s.ijazah = tingkat;
    db.save("users");
    return ctx.reply(lulus ? `🎓 Lulus! Ijazah ${tingkat} kamu dapat.` : "❌ Belum tepat, coba lagi.");
  },
});
