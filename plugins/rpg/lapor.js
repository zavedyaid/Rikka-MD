import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { HARI } from "../../lib/rpg/hidup.js";
import { masukPenjara } from "../../lib/rpg/penjara.js";

export default definePlugin({
  name: "lapor",
  category: "rpg",
  access: { group: true },
  description: "Lapor polisi setelah dirampok",
  usage: "lapor",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const k = r.korban;
    if (!k || Date.now() - k.at > HARI) return ctx.reply("👮 Tidak ada kejadian perampokan yang bisa dilaporkan.");
    delete r.korban;
    const u = db.users[k.pelaku];
    if (!u || Math.random() > 0.6) {
      db.save("users");
      return ctx.reply("👮 Sudah diselidiki, pelakunya belum tertangkap.");
    }
    const pr = getRpg(u), balik = Math.min(pr.rp, k.rp);
    pr.rp -= balik;
    r.rp += balik;
    masukPenjara(pr, 10, "perampokan");
    db.save("users");
    return ctx.reply(`🚓 Pelaku (${u.reg?.name ?? "pemain"}) tertangkap dan dipenjara 10 menit. Kembali ke kamu: Rp${fmt(balik)}.`);
  },
});
