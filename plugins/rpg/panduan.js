import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";

export default definePlugin({
  name: "panduan",
  aliases: ["mulai"],
  category: "rpg",
  access: { group: true },
  description: "Langkah pemain baru, dengan tanda yang sudah selesai",
  usage: "panduan",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const w = user.warga ?? {};
    const langkah = [
      [user.reg?.on, "Daftar akun", "register"],
      [w.kk || w.ikut, "Buat atau ikut KK", "dukcapil kk"],
      [w.ktp, "Buat KTP", "dukcapil ktp"],
      [Object.keys(r.accounts ?? {}).length, "Buka rekening", "rekening"],
      [r.profesi, "Lamar kerja", "kerja list"],
      [r.rumah?.tipe, "Cari tempat tinggal", "rumah"],
      [r.bpjs > Date.now(), "Aktifkan BPJS", "bpjs"],
    ];
    const next = langkah.find((l) => !l[0]);
    return ctx.reply(["🧭 *PANDUAN PEMAIN BARU*", ...langkah.map(([ok, teks, cmd]) => `${ok ? "✅" : "⬜"} ${teks} — ${p}${cmd}`), "", next ? `Langkah berikutnya: *${p}${next[2]}*` : "Semua langkah selesai."].join("\n"));
  },
});
