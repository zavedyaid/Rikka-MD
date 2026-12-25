import { definePlugin } from "../../lib/core/plugins.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { METERAI } from "../../lib/rpg/pajak.js";
import { BIAYA, wargaOf } from "../../lib/warga/warga.js";
import { kirimFormulir } from "../../lib/warga/rich.js";

export default definePlugin({
  name: "dukcapil",
  aliases: ["capil"],
  category: "rpg",
  access: { group: true },
  description: "Buat KTP / KK game lewat formulir rich + ujian",
  usage: "dukcapil ktp|kk",
  async run(env) {
    const { ctx, user } = env;
    const p = ctx.pfx, jenis = String(ctx.args[0] ?? "").toLowerCase(), w = wargaOf(user);
    if (jenis !== "ktp" && jenis !== "kk") {
      return ctx.reply([
        "🏛️ *DUKCAPIL RIKKA*", "",
        `1. KK — Rp${Number(BIAYA.kk).toLocaleString("id-ID")} + meterai Rp${Number(METERAI).toLocaleString("id-ID")} ${w.kk || w.ikut ? "✅" : ""}`, `   *${p}dukcapil kk*`,
        `2. KTP (syaratnya KK) — Rp${Number(BIAYA.ktp).toLocaleString("id-ID")} ${w.ktp ? "✅" : ""}`, `   *${p}dukcapil ktp*`,
        `3. Rekening bank — *${p}rekening*`, "", `Dompetmu: Rp${Number(getRpg(user).rp).toLocaleString("id-ID")}`,
      ].join("\n"));
    }
    if (w[jenis] || (jenis === "kk" && w.ikut)) return ctx.reply(`Sudah punya ${jenis.toUpperCase()}. Lihat: *${p}${jenis}*`);
    if (jenis === "ktp" && !w.kk && !w.ikut) return ctx.reply(`Buat KK dulu: *${p}dukcapil kk*`);
    await kirimFormulir(env, jenis, { nama: jenis.toUpperCase(), biaya: BIAYA[jenis] + (jenis === "kk" ? METERAI : 0), perintah: jenis });
  },
});
