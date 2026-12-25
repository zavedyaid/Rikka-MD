import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { numberOf } from "../../lib/core/utils.js";
import { kirimKk } from "../../lib/warga/kartu.js";
import { MAX_ANGGOTA, kkDari } from "../../lib/warga/warga.js";

const ajakan = (globalThis.__rikkaNikah ??= new Map()); // calon → { dari, chat, at }
const TTL = 5 * 60_000;

// Alasan tidak bisa menikah (null = bisa).
const halangan = (a, b) => {
  const A = db.users[a], B = db.users[b];
  if (![A, B].every((u) => Number(u?.reg?.age) >= 19)) return "Menikah di KUA minimal umur 19 tahun.";
  if (![A, B].every((u) => u.warga?.ktp)) return "Kalian berdua harus punya KTP.";
  const kkA = A.warga.kk;
  if (!kkA) return "Pelamar harus punya KK sendiri (kepala keluarga).";
  if (kkA.members.some((m) => m.hub === "pasangan")) return "Pelamar sudah menikah.";
  if (kkA.members.length >= MAX_ANGGOTA - 1 && !kkA.members.some((m) => m.id === b)) return "KK pelamar sudah penuh.";
  const kkB = kkDari(b);
  if (kkB && kkB.kepala !== a && (kkB.kepala !== b || kkB.kk.members.length)) return "Calon pasangan masih terikat di KK lain.";
  return null;
};

export default definePlugin({
  name: "nikah",
  aliases: ["kua"],
  category: "rpg",
  access: { group: true },
  description: "Menikah lewat KUA; pasangan masuk satu KK",
  usage: "nikah @tag | terima | tolak",
  async run(env) {
    const { ctx } = env, me = ctx.senderId, sub = String(ctx.args[0] ?? "").toLowerCase();
    if (sub === "terima" || sub === "tolak") {
      const a = ajakan.get(me);
      if (!a || a.chat !== ctx.chatId || Date.now() - a.at > TTL) return ctx.reply("Tidak ada lamaran aktif.");
      ajakan.delete(me);
      if (sub === "tolak") return ctx.reply("Lamaran ditolak.");
      const stop = halangan(a.dari, me);
      if (stop) return ctx.reply(stop);
      const kk = db.users[a.dari].warga.kk, w = db.users[me].warga;
      kk.members = [...kk.members.filter((m) => m.id !== me), { id: me, hub: "pasangan" }];
      delete w.kk;
      w.ikut = a.dari;
      for (const id of [a.dari, me]) db.users[id].warga.ktp.status = "Menikah";
      db.save("users");
      return kirimKk(env, "💍 Sah! Kalian tercatat di KUA dan masuk satu KK.");
    }
    const calon = ctx.mentionedJid[0] ?? ctx.quotedSender;
    if (!calon || calon === me || !db.users[calon]) return ctx.reply(`Lamar seseorang: *${ctx.pfx}nikah @tag*`);
    const stop = halangan(me, calon);
    if (stop) return ctx.reply(stop);
    ajakan.set(calon, { dari: me, chat: ctx.chatId, at: Date.now() });
    return ctx.reply(`💐 @${numberOf(calon)}, kamu dilamar.\nBalas *${ctx.pfx}nikah terima* atau *${ctx.pfx}nikah tolak* (5 menit).`, { mentions: [calon] });
  },
});
