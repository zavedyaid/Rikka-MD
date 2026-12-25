import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { negara } from "../../lib/rpg/negara.js";

export default definePlugin({
  name: "pemilu",
  category: "rpg",
  access: { group: true },
  description: "Pemilihan presiden",
  usage: "pemilu [daftar | pilih @tag]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const n = negara(), me = ctx.senderId, sub = String(ctx.args[0] ?? "").toLowerCase();
    const nama = (id) => db.users[id]?.reg?.name ?? "pemain";
    if (sub === "daftar" || sub === "pilih") {
      if (!user.warga?.ktp || !(Number(user.reg?.age) >= 17)) return ctx.reply("Hak pilih: punya KTP dan umur 17+.");
      if (n.presiden) return ctx.reply("Masa jabatan presiden masih berjalan.");
      if (sub === "daftar") {
        if (n.calon.includes(me)) return ctx.reply("Kamu sudah jadi calon.");
        if ((n.periode[me] ?? 0) >= 2) return ctx.reply("Sudah 2 periode.");
        n.calon.push(me);
        n.tutup ||= Date.now() + 86_400_000;
      } else {
        const c = ctx.mentionedJid[0] ?? ctx.quotedSender;
        if (!n.calon.includes(c)) return ctx.reply(`Tag calon yang terdaftar. Lihat: *${p}pemilu*`);
        if (n.suara[me]) return ctx.reply("Kamu sudah memilih.");
        n.suara[me] = c;
      }
      db.save("settings");
      return ctx.reply(sub === "daftar" ? "🗳️ Kamu terdaftar sebagai calon presiden." : "🗳️ Suaramu masuk.");
    }
    return ctx.reply(n.presiden
      ? `🇮🇩 Presiden: *${nama(n.presiden)}* sampai ${new Date(n.sampai).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}`
      : ["🗳️ *PEMILU*", ...n.calon.map((c, i) => `${i + 1}. ${nama(c)}`), n.tutup ? `Ditutup dalam ${Math.ceil((n.tutup - Date.now()) / 3_600_000)} jam` : "Belum ada calon.", `*${p}pemilu daftar* · *${p}pemilu pilih @tag*`].join("\n"));
  },
});
