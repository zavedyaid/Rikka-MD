import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";

const SETOR = 100_000;

export default definePlugin({
  name: "arisan",
  category: "rpg",
  access: { group: true },
  description: "Arisan warga per grup",
  usage: "arisan [ikut | bayar | keluar]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const semua = (db.settings.arisan ??= {});
    const a = (semua[ctx.chatId] ??= { anggota: [], bayar: [], menang: [] });
    const me = ctx.senderId, sub = String(ctx.args[0] ?? "").toLowerCase();
    const jalan = a.bayar.length || a.menang.length;
    const nama = (id) => db.users[id]?.reg?.name ?? "pemain";
    const simpan = (teks) => { db.save("users", "settings"); return ctx.reply(teks); };

    if (sub === "ikut") {
      if (a.anggota.includes(me)) return ctx.reply("Kamu sudah ikut.");
      if (jalan) return ctx.reply("Arisan sedang berjalan. Tunggu putaran selesai.");
      a.anggota.push(me);
      return simpan(`🤝 Ikut arisan (${a.anggota.length} orang). Setoran Rp${Number(SETOR).toLocaleString("id-ID")}: *${p}arisan bayar*`);
    }
    if (sub === "keluar") {
      if (!a.anggota.includes(me)) return ctx.reply("Kamu belum ikut.");
      if (jalan) return ctx.reply("Tidak bisa keluar di tengah putaran.");
      a.anggota = a.anggota.filter((x) => x !== me);
      return simpan("👋 Kamu keluar dari arisan.");
    }
    if (sub === "bayar") {
      if (!a.anggota.includes(me)) return ctx.reply(`Ikut dulu: *${p}arisan ikut*`);
      if (a.anggota.length < 3) return ctx.reply("Minimal 3 orang.");
      if (a.bayar.includes(me)) return ctx.reply("Kamu sudah setor untuk kocokan ini.");
      if (r.rp < SETOR) return ctx.reply(`Butuh Rp${Number(SETOR).toLocaleString("id-ID")}.`);
      r.rp -= SETOR;
      a.bayar.push(me);
      if (a.bayar.length < a.anggota.length) return simpan(`✅ Setoran masuk (${a.bayar.length}/${a.anggota.length}).`);
      const calon = a.anggota.filter((x) => !a.menang.includes(x));
      const juara = calon[Math.floor(Math.random() * calon.length)], pot = SETOR * a.anggota.length;
      getRpg(db.users[juara]).rp += pot;
      a.menang.push(juara);
      a.bayar = [];
      if (a.menang.length >= a.anggota.length) a.menang = [];
      return simpan(`🎉 Kocokan arisan: *${nama(juara)}* dapat Rp${fmt(pot)}!`);
    }
    return ctx.reply([`🫙 *ARISAN* · setoran Rp${Number(SETOR).toLocaleString("id-ID")}`, ...a.anggota.map((x) => `• ${nama(x)} ${a.bayar.includes(x) ? "✅" : ""}`), "", `*${p}arisan ikut* · *${p}arisan bayar* · *${p}arisan keluar*`].join("\n"));
  },
});
