import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { numberOf } from "../../lib/core/utils.js";
import { kirimKk } from "../../lib/warga/kartu.js";
import { HUBUNGAN, MAX_ANGGOTA, kkDari, klaim, wargaOf } from "../../lib/warga/warga.js";

const invites = (globalThis.__rikkaKkInvite ??= new Map()); // target → { kepala, hub, chat, at }
const TTL = 5 * 60_000;
// Sudah menumpang di KK orang lain, atau KK-nya sendiri sudah punya anggota → tidak bisa pindah.
const terikat = (jid) => { const k = kkDari(jid); return Boolean(k && (k.kepala !== jid || k.kk.members.length)); };

export default definePlugin({
  name: "kk",
  aliases: ["kartukeluarga"],
  category: "rpg",
  access: { group: true },
  description: "Kartu Keluarga game: lihat, ajak anggota, keluar",
  usage: "kk [kode | tambah @tag <hubungan> | terima | tolak | keluarkan @tag | keluar]",
  async run(env) {
    const { ctx, user } = env, p = ctx.pfx, me = ctx.senderId, w = wargaOf(user);
    const sub = String(ctx.args[0] ?? "").toLowerCase();
    const target = ctx.mentionedJid[0] ?? ctx.quotedSender;
    const tag = (id) => `@${numberOf(id)}`;

    if (/^kk~/i.test(sub)) {
      const res = klaim(user, me, ctx.args.join(""), p);
      if (!res.ok) return ctx.reply(`❌ ${res.error}`);
      return kirimKk(env, `✅ KK terbit (-Rp${Number(res.biaya).toLocaleString("id-ID")}). Lanjut: *${p}dukcapil ktp*`);
    }

    if (sub === "tambah") {
      if (!w.kk) return ctx.reply("Hanya kepala keluarga (pemilik KK) yang bisa menambah anggota.");
      const hub = ctx.args.slice(1).map((a) => a.toLowerCase().replace(/[^a-z]/g, "")).find((a) => Object.hasOwn(HUBUNGAN, a));
      const t = target && db.users[target];
      if (!t || target === me || !hub) return ctx.reply(`Contoh: *${p}kk tambah @tag adik*\nHubungan: ${Object.keys(HUBUNGAN).join(", ")}`);
      if (!t.reg?.on) return ctx.reply(`Dia belum daftar akun. Suruh ketik *${p}register* dulu.`);
      if (terikat(target)) return ctx.reply("Dia sudah ikut KK lain atau KK-nya punya anggota.");
      if (w.kk.members.length >= MAX_ANGGOTA - 1) return ctx.reply(`KK penuh (maks ${MAX_ANGGOTA} orang).`);
      if (hub === "pasangan") {
        if (w.kk.members.some((m) => m.hub === "pasangan")) return ctx.reply("Sudah ada pasangan di KK ini.");
        if (!(Number(user.reg?.age) >= 18 && Number(t.reg?.age) >= 18)) return ctx.reply("Hubungan pasangan hanya untuk yang berumur 18 tahun ke atas.");
      }
      invites.set(target, { kepala: me, hub, chat: ctx.chatId, at: Date.now() });
      return ctx.reply(`${tag(target)} diajak masuk KK sebagai *${HUBUNGAN[hub]}*.\nBalas *${p}kk terima* atau *${p}kk tolak* (5 menit).`, { mentions: [target] });
    }

    if (sub === "terima" || sub === "tolak") {
      const inv = invites.get(me);
      if (!inv || inv.chat !== ctx.chatId || Date.now() - inv.at > TTL) return ctx.reply("Tidak ada ajakan KK yang aktif.");
      invites.delete(me);
      if (sub === "tolak") return ctx.reply("Ajakan ditolak.");
      const kk = db.users[inv.kepala]?.warga?.kk;
      if (!kk || terikat(me) || kk.members.length >= MAX_ANGGOTA - 1 || (inv.hub === "pasangan" && kk.members.some((m) => m.hub === "pasangan"))) return ctx.reply("Ajakan sudah tidak berlaku.");
      kk.members.push({ id: me, hub: inv.hub });
      delete w.kk; // pindah KK: KK pribadi yang kosong dihapus
      w.ikut = inv.kepala;
      db.save("users");
      return kirimKk(env, w.ktp ? "✅ Kamu masuk Kartu Keluarga." : `✅ Kamu masuk Kartu Keluarga. Sekarang bisa buat KTP: *${p}dukcapil ktp*`);
    }

    if (sub === "keluarkan") {
      if (!w.kk?.members.some((m) => m.id === target)) return ctx.reply("Tag anggota KK-mu yang mau dikeluarkan.");
      w.kk.members = w.kk.members.filter((m) => m.id !== target);
      delete db.users[target]?.warga?.ikut;
      db.save("users");
      return ctx.reply(`${tag(target)} dikeluarkan dari KK.`, { mentions: [target] });
    }

    if (sub === "keluar") {
      const found = kkDari(me);
      if (!found || found.kepala === me) return ctx.reply("Kamu tidak sedang menumpang di KK orang lain.");
      found.kk.members = found.kk.members.filter((m) => m.id !== me);
      delete w.ikut;
      db.save("users");
      return ctx.reply("Kamu keluar dari KK.");
    }

    return kirimKk(env);
  },
});
