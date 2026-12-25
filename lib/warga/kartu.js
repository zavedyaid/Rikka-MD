// Mengirim kartu KTP / KK (game).
import { fetchAvatar } from "../cards/cards.js";
import { numberOf } from "../core/utils.js";
import { db } from "../core/database.js";
import { sendCard } from "../rpg/rpgui.js";
import { HUBUNGAN, kkDari } from "./warga.js";

const nama = (jid) => db.users[jid]?.reg?.name ?? numberOf(jid);
const tanggal = (ms) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(ms));

export const kirimKtp = async (env, note) => {
  const { ctx, user, sock } = env, k = user.warga.ktp;
  const data = {
    name: user.reg?.name ?? nama(ctx.senderId), no: k.no, ttl: `${k.tempat}, ${k.lahir}`, gender: /^(female|perempuan)/i.test(user.reg?.gender ?? "") ? "Perempuan" : "Laki-laki",
    goldar: k.goldar, alamat: k.alamat, status: k.status, kerja: k.kerja, terbit: tanggal(k.at), avatar: await fetchAvatar(sock, ctx.senderId),
  };
  const caption = [`🪪 *KARTU TANDA PEMAIN* (game)`, `No: ${data.no}`, `Nama: ${data.name}`, `TTL: ${data.ttl}`, `Pekerjaan: ${data.kerja}`, "", note].filter((x) => x !== undefined).join("\n");
  return sendCard(env, "ktp", data, caption);
};

export const kirimKk = async (env, note) => {
  const { ctx } = env, found = kkDari(ctx.senderId);
  if (!found) return ctx.reply(`Kamu belum punya KK. Buat: *${ctx.pfx}dukcapil kk*`);
  const { kepala, kk } = found;
  const members = [{ id: kepala, hub: "Kepala Keluarga" }, ...kk.members.map((m) => ({ id: m.id, hub: HUBUNGAN[m.hub] ?? m.hub }))]
    .map((m) => ({ nama: nama(m.id), hub: m.hub, no: db.users[m.id]?.warga?.ktp?.no ?? "-" }));
  const alamat = db.users[kepala]?.warga?.ktp?.alamat ?? "-";
  const caption = [`👨‍👩‍👧 *KARTU KELUARGA* (game)`, `No: ${kk.no}`, ...members.map((m) => `• ${m.nama} — ${m.hub}`), "", note].filter((x) => x !== undefined).join("\n");
  return sendCard(env, "kk", { name: nama(kepala), no: kk.no, alamat, members, terbit: tanggal(kk.at) }, caption);
};
