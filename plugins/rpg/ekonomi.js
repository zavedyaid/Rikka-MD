import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { KERJAAN } from "./kerja.js";

export default definePlugin({
  name: "ekonomi",
  category: "rpg",
  access: { owner: true },
  description: "Panel ekonomi untuk owner",
  usage: "ekonomi [kas <jumlah> | gaji <kode> <min> <max>]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const [sub = "", a = "", b = "", c = ""] = ctx.args.map((x) => x.toLowerCase());
    if (sub === "kas" && Number.isFinite(Number(a))) db.settings.kasNegara = Math.max(0, (db.settings.kasNegara ?? 0) + Math.floor(Number(a)));
    else if (sub === "gaji" && Object.hasOwn(KERJAAN, a) && Number(b) > 0 && Number(c) >= Number(b)) (db.settings.gaji ??= {})[a] = [Math.floor(Number(b)), Math.floor(Number(c))];
    else if (sub) return ctx.reply(`Contoh: *${p}ekonomi kas 1000000* · *${p}ekonomi gaji bakso 100000 200000*`);
    if (sub) db.save("settings");
    const semua = Object.values(db.users).map((u) => u.rpg).filter(Boolean);
    const rp = semua.reduce((n, x) => n + (x.rp ?? 0) + Object.values(x.accounts ?? {}).reduce((m, y) => m + y.saldo, 0), 0);
    return ctx.reply(`📊 *EKONOMI*\nPemain: ${semua.length}\nRp beredar: Rp${fmt(rp)}\nKas negara: Rp${fmt(db.settings.kasNegara ?? 0)}`);
  },
});
