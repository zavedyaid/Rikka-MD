import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { HARI, fmt, kurang } from "../../lib/rpg/hidup.js";

const IURAN = 42_000; // per 30 hari

export default definePlugin({
  name: "bpjs",
  category: "rpg",
  access: { group: true },
  description: "Bayar iuran BPJS Kesehatan",
  usage: "bpjs [bayar]",
  async run({ ctx, user }) {
    const r = getRpg(user), now = Date.now(), aktif = r.bpjs > now;
    if (String(ctx.args[0] ?? "").toLowerCase() !== "bayar") return ctx.reply(`🏥 BPJS: ${aktif ? `aktif ${Math.ceil((r.bpjs - now) / HARI)} hari` : "tidak aktif"}\nIuran Rp${Number(IURAN).toLocaleString("id-ID")}/30 hari: *${ctx.pfx}bpjs bayar*`);
    if (!user.warga?.ktp) return ctx.reply(`Daftar BPJS butuh KTP: *${ctx.pfx}dukcapil ktp*`);
    if (r.rp < IURAN) return ctx.reply(kurang(r, IURAN));
    r.rp -= IURAN;
    r.bpjs = Math.max(r.bpjs ?? now, now) + 30 * HARI;
    db.save("users");
    return ctx.reply(`✅ Iuran BPJS Rp${fmt(IURAN)} dibayar.`);
  },
});
