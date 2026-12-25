import { klaim } from "../../lib/warga/warga.js";
import { kirimFormulir } from "../../lib/warga/rich.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt, kurang } from "../../lib/rpg/hidup.js";
import { BIAYA_PASPOR, pasporAktif, kartuPaspor } from "../../lib/rpg/paspor.js";

export default definePlugin({
  name: "paspor",
  aliases: ["passport", "imigrasi"],
  category: "rpg",
  access: { group: true },
  description: "Buat, perpanjang, dan lihat paspor",
  usage: "paspor [buat]",
  async run(env) {
    const { ctx, user } = env;
    const r = getRpg(user), p = ctx.pfx, sub = String(ctx.args[0] ?? "").toLowerCase();
    if (sub.startsWith("paspor~")) {
      const res = klaim(user, ctx.senderId, ctx.args.join(""), p);
      return ctx.reply(res.ok ? `✅ Paspor terbit (-Rp${fmt(res.biaya)})\n\n${kartuPaspor(r, user)}` : `❌ ${res.error}`);
    }
    if (sub === "buat" || sub === "perpanjang") {
      if (pasporAktif(r)) return ctx.reply(`Paspormu masih berlaku.\n\n${kartuPaspor(r, user)}`);
      if (!user.warga?.ktp) return ctx.reply(`🪪 Perlu KTP dulu. Buat KK lalu KTP di *${p}dukcapil*`);
      if (r.rp < BIAYA_PASPOR) return ctx.reply(kurang(r, BIAYA_PASPOR));
      return kirimFormulir(env, "paspor", { nama: "Paspor", biaya: BIAYA_PASPOR, perintah: "paspor" });
    }
    if (r.paspor?.nomor) return ctx.reply(kartuPaspor(r, user));
    return ctx.reply(`🛂 Kamu belum punya paspor.\nSyarat: KTP · Biaya Rp${fmt(BIAYA_PASPOR)}\nBuat: *${p}paspor buat*`);
  },
});
