import { definePlugin } from "../../lib/core/plugins.js";
import { kirimKtp } from "../../lib/warga/kartu.js";
import { klaim, wargaOf } from "../../lib/warga/warga.js";

export default definePlugin({
  name: "ktp",
  category: "rpg",
  access: { group: true },
  description: "Lihat / terbitkan KTP game",
  usage: "ktp [kode]",
  async run(env) {
    const { ctx, user } = env, p = ctx.pfx, code = ctx.args.join("").trim();
    if (code) {
      if (!/^ktp~/i.test(code)) return ctx.reply(`Itu bukan kode KTP. Buat di *${p}dukcapil ktp*`);
      const res = klaim(user, ctx.senderId, code, p);
      if (!res.ok) return ctx.reply(`❌ ${res.error}`);
      return kirimKtp(env, `✅ KTP terbit (-Rp${Number(res.biaya).toLocaleString("id-ID")}). Lanjut: *${p}rekening* atau cari kerja di *${p}kerja*`);
    }
    if (!wargaOf(user).ktp) return ctx.reply(`Kamu belum punya KTP. Buat: *${p}dukcapil ktp*`);
    return kirimKtp(env);
  },
});
