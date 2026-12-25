import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { HARI } from "../../lib/rpg/hidup.js";

export default definePlugin({
  name: "anak",
  category: "rpg",
  access: { group: true },
  description: "Punya anak setelah menikah",
  usage: "anak [nama]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const me = ctx.senderId, kepala = user.warga?.ikut ?? me, kk = db.users[kepala]?.warga?.kk;
    const pasangan = kk?.members.find((m) => m.hub === "pasangan");
    if (!pasangan || (kepala !== me && pasangan.id !== me)) return ctx.reply(`Menikah dulu: *${p}nikah @tag*`);
    const anak = (kk.anak ??= []), nama = ctx.args.join(" ").trim().slice(0, 30);
    if (!nama) return ctx.reply([`👶 *ANAK* (${anak.length}/3)`, ...anak.map((a) => `• ${a.nama}`), "", `Tambah: *${p}anak <nama>* — persalinan Rp500.000, gratis dengan BPJS`].join("\n"));
    if (anak.length >= 3) return ctx.reply("Maksimal 3 anak.");
    if (anak.length && Date.now() - anak.at(-1).lahir < 7 * HARI) return ctx.reply("Jarak antar anak minimal 7 hari.");
    if (!(r.bpjs > Date.now())) {
      if (r.rp < 500_000) return ctx.reply("Biaya persalinan Rp500.000, uang kurang.");
      r.rp -= 500_000;
    }
    anak.push({ nama, lahir: Date.now() });
    db.save("users");
    return ctx.reply(`👶 ${nama} lahir dan tercatat di KK.`);
  },
});
