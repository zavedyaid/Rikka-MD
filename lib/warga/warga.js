/*
 * KTP (Kartu Tanda Pemain) & KK (Kartu Keluarga) versi game. Bukan dokumen kependudukan.
 * Alur: .dukcapil ktp|kk → mini game di rich (assets/games/dukcapil.html) → kode → .ktp <kode> / .kk <kode>
 * Bot memutar ulang permainan (urutan kartu dari seed) sebelum menerbitkan.
 *   user.warga = { ktp: {...}, kk: { no, at, members: [{ id, hub }] }, ikut: <jid kepala keluarga> }
 */
import crypto from "node:crypto";
import { db } from "../core/database.js";
import { getRpg } from "../rpg/rpg.js";
import { METERAI, catat } from "../rpg/pajak.js";
import { SOAL } from "../rpg/kuis.js";
import { SIM, golonganSim, terbitkanSim } from "../rpg/sim.js";
import { BIAYA_PASPOR, pasporAktif, terbitkan as terbitkanPaspor } from "../rpg/paspor.js";

export const BIAYA = { ktp: 150_000, kk: 200_000 };
export const HUBUNGAN = { pasangan: "Pasangan", anak: "Anak", kakak: "Kakak", adik: "Adik", orangtua: "Orang Tua" };
export const GOLDAR = ["A", "B", "AB", "O", "-"];
export const STATUS = ["Lajang", "Menikah", "Cerai"];
export const MAX_ANGGOTA = 8;
const TTL = 30 * 60_000;
const sessions = (globalThis.__rikkaDukcapil ??= new Map());

export const wargaOf = (user) => (user.warga ??= {});

const acak = (a) => a.map((x) => [crypto.randomInt(1e9), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

// Sesi rich: soal dipilih & diacak di bot; kunci jawaban TIDAK ikut dikirim ke halaman.
export const terbitkanSesi = (jenis, who, gol) => {
  for (const [sid, v] of sessions) if (Date.now() - v.at > TTL) sessions.delete(sid);
  const sid = crypto.randomBytes(3).toString("hex"), kunci = [];
  const soal = acak(SOAL[jenis]).slice(0, 3).map(([tanya, benar, ...salah]) => {
    const opsi = acak([benar, ...salah]);
    kunci.push(opsi.indexOf(benar));
    return { tanya, opsi };
  });
  sessions.set(sid, { jenis, who, gol, kunci: kunci.join(""), at: Date.now() });
  return { sid, soal };
};

const huruf = (v, max) => String(v ?? "").replace(/[^\p{L}\p{N} .,'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);

export const bacaData = (b64) => {
  let d;
  try { d = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")); } catch { return null; }
  const tempat = huruf(d?.t, 24), kerja = huruf(d?.k, 24), alamat = huruf(d?.a, 40);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d?.d ?? "");
  if (!m || !tempat || !kerja || !alamat || !GOLDAR.includes(d.g) || !STATUS.includes(d.s)) return null;
  const date = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if (date.getUTCMonth() !== m[2] - 1 || +m[1] < 1940 || date.getTime() > Date.now() - 5 * 365 * 86_400_000) return null;
  return { tempat, lahir: `${m[3]}-${m[2]}-${m[1]}`, kerja, alamat, goldar: d.g, status: d.s };
};

// Nomor berawalan huruf — sengaja bukan 16 angka seperti NIK.
const nomor = (prefix) => `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase().match(/.{4}/g).join("-")}`;

export const isKode = (code) => /^(ktp|kk|paspor|sim)~/i.test(String(code ?? ""));

// Kode: jenis~sid~jawaban[~data] → { ok, jenis, biaya } | { ok:false, error }
export const klaim = (user, jid, raw, p = ".") => {
  const [jenisRaw, sidRaw, jawaban, data] = String(raw ?? "").replace(/[\s\u200b-\u200f\u2060\ufeff]+/g, "").split("~");
  const jenis = String(jenisRaw).toLowerCase(), sid = String(sidRaw).toLowerCase(), sess = sessions.get(sid);
  if (!sess || sess.jenis !== jenis || sess.who !== jid || Date.now() - sess.at > TTL) return { ok: false, error: "Kode bukan milikmu atau sudah kedaluwarsa. Buka lagi formulirnya." };
  if (jawaban !== sess.kunci) {
    sessions.delete(sid); // satu sesi = satu kesempatan, supaya tidak bisa menebak berulang
    return { ok: false, error: "Ujian tidak lulus, ada jawaban salah. Buka formulirnya lagi untuk soal baru." };
  }
  const w = wargaOf(user), r = getRpg(user), umur = Number(user.reg?.age);
  let biaya, meterai = 0, terbit;
  if (jenis === "ktp" || jenis === "kk") {
    if (w[jenis]) return { ok: false, error: `Kamu sudah punya ${jenis.toUpperCase()}.` };
    if (jenis === "ktp" && !kkDari(jid)) return { ok: false, error: `Buat KK dulu: *${p}dukcapil kk*` };
    if (jenis === "kk" && w.ikut) return { ok: false, error: `Kamu masih ikut KK orang lain. Keluar dulu: *${p}kk keluar*` };
    const isi = jenis === "ktp" ? bacaData(data) : {};
    if (!isi) return { ok: false, error: "Data formulir tidak valid. Isi ulang." };
    meterai = jenis === "kk" ? METERAI : 0;
    biaya = BIAYA[jenis] + meterai;
    terbit = () => { w[jenis] = jenis === "ktp" ? { no: nomor("RK"), ...isi, at: Date.now() } : { no: nomor("KK"), at: Date.now(), members: [] }; };
  } else if (jenis === "paspor") {
    if (!w.ktp) return { ok: false, error: "Perlu KTP dulu." };
    if (pasporAktif(r)) return { ok: false, error: "Paspormu masih berlaku." };
    biaya = BIAYA_PASPOR;
    terbit = () => terbitkanPaspor(r);
  } else {
    const x = SIM[sess.gol], punya = golonganSim(r);
    if (!w.ktp) return { ok: false, error: "Perlu KTP dulu." };
    if (punya.includes(sess.gol)) return { ok: false, error: `SIM ${sess.gol} masih berlaku.` };
    if (!(umur >= x.umur)) return { ok: false, error: `SIM ${sess.gol} hanya untuk umur ${x.umur}+.` };
    if (x.syarat && !punya.includes(x.syarat)) return { ok: false, error: `Harus punya SIM ${x.syarat} dulu.` };
    biaya = x.biaya;
    terbit = () => terbitkanSim(r, sess.gol);
  }
  if (r.rp < biaya) return { ok: false, error: `Uang kurang. Biaya *Rp${biaya.toLocaleString("id-ID")}*, dompetmu Rp${r.rp.toLocaleString("id-ID")}.\n_Kode masih bisa dipakai selama 30 menit._` };
  r.rp -= biaya;
  catat(r, "meterai", meterai);
  terbit();
  sessions.delete(sid);
  db.save("users");
  return { ok: true, jenis, biaya };
};

// KK yang diikuti pemain (miliknya sendiri, atau milik kepala keluarga).
export const kkDari = (jid) => {
  const w = db.users[jid]?.warga;
  if (w?.kk) return { kepala: jid, kk: w.kk };
  const kk = w?.ikut ? db.users[w.ikut]?.warga?.kk : null;
  return kk?.members.some((m) => m.id === jid) ? { kepala: w.ikut, kk } : null;
};
