import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { BONUS, DISKON, MULAI, aktif, hariWib } from "../../lib/rpg/tahunbaru.js";
import { fmt } from "./_shared.js";

export default definePlugin({
  name: "tahunbaru",
  aliases: ["event", "newyear"],
  category: "rpg",
  access: { group: true },
  description: "Event Tahun Baru: bonus harian, diskon toko, lomba Rp",
  usage: "tahunbaru [klaim | lomba]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx, sub = String(ctx.args[0] ?? "").toLowerCase();
    if (!aktif()) return ctx.reply("🎆 Event Tahun Baru sedang tidak berlangsung.");
    if (sub === "klaim") {
      if (r.klaimTb === hariWib()) return ctx.reply("Bonus hari ini sudah diambil. Balik lagi besok.");
      r.klaimTb = hariWib();
      r.rp += BONUS;
      db.save("users");
      return ctx.reply(`🎁 Bonus Tahun Baru: +Rp${fmt(BONUS)}`);
    }
    if (sub === "lomba") {
      const top = Object.values(db.users)
        .map((u) => ({ nama: u.reg?.name ?? "pemain", poin: (u.rpg?.lomba?.event === MULAI && u.rpg.lomba.grup[ctx.chatId]) || 0 }))
        .filter((x) => x.poin > 0)
        .sort((a, b) => b.poin - a.poin)
        .slice(0, 10);
      return ctx.reply(top.length ? ["🏆 *LOMBA KUMPUL GOLD*", ...top.map((x, i) => `${i + 1}. ${x.nama} — Rp${fmt(x.poin)}`)].join("\n") : `Belum ada peserta. Mulai dari *${p}kerja*`);
    }
    return ctx.reply(["🎆 *EVENT TAHUN BARU* (s.d. 3 Jan 2027)", "", `🎁 *${p}tahunbaru klaim* — Rp${Number(BONUS).toLocaleString("id-ID")} per hari`, `🛒 Diskon ${DISKON * 100}% di *${p}buy*`, `🏆 *${p}tahunbaru lomba* — peringkat Rp dari .kerja, .usaha, dan .petualang di grup ini`].join("\n"));
  },
});
