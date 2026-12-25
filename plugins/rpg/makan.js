import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg, STAMINA_MAX } from "../../lib/rpg/rpg.js";
import { badan, bayar, fmt, kurang } from "../../lib/rpg/hidup.js";

// [nama, harga, kenyang, minum, stamina]
const MENU = {
  esteh: ["Es Teh Manis", 5_000, 0, 40, 0],
  air: ["Air Mineral", 4_000, 0, 35, 0],
  warteg: ["Nasi Warteg", 15_000, 50, 10, 10],
  mie: ["Mie Ayam", 18_000, 45, 10, 10],
  padang: ["Nasi Padang", 30_000, 80, 10, 25],
};

export default definePlugin({
  name: "makan",
  aliases: ["warteg", "minum"],
  category: "rpg",
  access: { group: true },
  description: "Makan & minum di warung",
  usage: "makan [menu]",
  async run({ ctx, user }) {
    const r = getRpg(user), b = badan(r), m = MENU[String(ctx.args[0] ?? "").toLowerCase()];
    if (!m) return ctx.reply([`🍛 *WARUNG*  (kenyang ${b.lapar}% · minum ${b.haus}%)`, ...Object.entries(MENU).map(([k, v]) => `• *${k}* — ${v[0]} Rp${Number(v[1]).toLocaleString("id-ID")}`), "", `Pesan: *${ctx.pfx}makan warteg* (+PPN 11%)`].join("\n"));
    const [nama, harga, lapar, haus, stamina] = m, t = bayar(r, harga);
    if (!t.ok) return ctx.reply(kurang(r, t.total));
    b.lapar = Math.min(100, b.lapar + lapar);
    b.haus = Math.min(100, b.haus + haus);
    r.stamina = Math.min(STAMINA_MAX, r.stamina + stamina);
    db.save("users");
    return ctx.reply(`😋 ${nama} — Rp${fmt(t.total)} (PPN ${t.ppn})\nKenyang ${b.lapar}% · Minum ${b.haus}%`);
  },
});
