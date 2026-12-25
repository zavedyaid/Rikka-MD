import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { negara } from "../../lib/rpg/negara.js";
import { masukPenjara } from "../../lib/rpg/penjara.js";

export default definePlugin({
  name: "kpk",
  category: "rpg",
  access: { group: true },
  description: "Laporkan korupsi pejabat",
  usage: "kpk",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const n = negara();
    if (Date.now() - (r.cd.kpk ?? 0) < 3_600_000) return ctx.reply("Laporan berikutnya 1 jam lagi.");
    r.cd.kpk = Date.now();
    const u = n.presiden && db.users[n.presiden];
    if (!u || !n.korupsi || Math.random() > 0.7) {
      db.save("users");
      return ctx.reply("🔎 KPK belum menemukan bukti.");
    }
    const pr = getRpg(u), balik = Math.min(pr.rp, n.korupsi);
    pr.rp -= balik;
    db.settings.kasNegara = (db.settings.kasNegara ?? 0) + balik;
    masukPenjara(pr, 30, "korupsi");
    n.presiden = null;
    n.korupsi = 0;
    db.save("users", "settings");
    return ctx.reply(`🚨 OTT KPK: ${u.reg?.name ?? "presiden"} ditahan. Rp${fmt(balik)} kembali ke kas negara.`);
  },
});
