// Tanggal (WIB). 2027: SKB 3 Menteri 15 Sep 2026. Idulfitri & Iduladha final lewat Keputusan Menteri Agama.
import { db } from "../core/database.js";
import { hariWib } from "./tahunbaru.js";

// Libur diambil dari API (bisa diganti lewat env LIBUR_API). Gagal → data tersimpan, lalu tabel bawaan di bawah.
const API = process.env.LIBUR_API || "https://libur.deno.dev/api?year={year}";
const UMUR = 12 * 3_600_000;

const ambil = async (year) => {
  const res = await fetch(API.replace("{year}", year), { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const data = {};
  for (const x of Array.isArray(body) ? body : body.data ?? []) {
    const tgl = x.date ?? x.holiday_date ?? x.tanggal, nama = x.name ?? x.holiday_name ?? x.keterangan ?? x.description;
    if (/^\d{4}-\d{2}-\d{2}$/.test(tgl) && tgl.startsWith(String(year)) && nama) data[tgl] = String(nama).slice(0, 80);
  }
  if (Object.keys(data).length < 10) throw new Error("data tidak lengkap");
  return data;
};

export const muat = async () => {
  const simpan = (db.settings.libur ??= {}), now = Date.now(), ini = Number(hariWib().slice(0, 4));
  for (const year of [ini, ini + 1]) {
    const c = (simpan[year] ??= { at: 0, data: null });
    if (now - c.at > UMUR) {
      c.at = now;
      try { c.data = await ambil(year); } catch { /* pakai data lama */ }
      db.save("settings");
    }
    if (!c.data) continue;
    for (const tgl of Object.keys(LIBUR)) if (tgl.startsWith(String(year))) delete LIBUR[tgl];
    Object.assign(LIBUR, c.data);
  }
};

// Hari pertama Idulfitri berikutnya (dipakai THR & mudik). offset = geser hari.
export const lebaran = () => {
  const batas = hariWib(Date.now() - 10 * 86_400_000);
  return Object.keys(LIBUR).sort().find((t) => t >= batas && /idul\s?fitri/i.test(LIBUR[t]) && !/cuti/i.test(LIBUR[t]));
};
export const geser = (tgl, hari) => new Date(Date.parse(`${tgl}T00:00:00Z`) + hari * 86_400_000).toISOString().slice(0, 10);

export const LIBUR = {
  "2026-12-24": "Cuti Bersama Natal", "2026-12-25": "Hari Raya Natal",
  "2027-01-01": "Tahun Baru 2027", "2027-01-05": "Isra Mikraj", "2027-02-05": "Cuti Bersama Imlek", "2027-02-06": "Tahun Baru Imlek 2578",
  "2027-03-08": "Hari Suci Nyepi", "2027-03-09": "Cuti Bersama Idulfitri", "2027-03-10": "Idulfitri 1448 H", "2027-03-11": "Idulfitri 1448 H (hari ke-2)",
  "2027-03-12": "Cuti Bersama Idulfitri", "2027-03-15": "Cuti Bersama Idulfitri", "2027-03-25": "Cuti Bersama Wafat Yesus Kristus", "2027-03-26": "Wafat Yesus Kristus", "2027-03-28": "Paskah",
  "2027-05-01": "Hari Buruh", "2027-05-06": "Kenaikan Yesus Kristus", "2027-05-17": "Iduladha 1448 H", "2027-05-18": "Cuti Bersama Iduladha", "2027-05-19": "Cuti Bersama Waisak", "2027-05-20": "Hari Raya Waisak",
  "2027-06-01": "Hari Lahir Pancasila", "2027-06-06": "Tahun Baru Islam 1449 H", "2027-08-15": "Maulid Nabi", "2027-08-17": "Hari Kemerdekaan RI",
  "2027-12-24": "Cuti Bersama Natal", "2027-12-25": "Hari Raya Natal", "2027-12-26": "Isra Mikraj",
};
// Peringatan nasional yang jatuh di tanggal tetap (bukan libur).
const TAHUNAN = {
  "04-21": "Hari Kartini", "05-02": "Hari Pendidikan Nasional", "05-20": "Hari Kebangkitan Nasional", "07-01": "Hari Bhayangkara", "07-23": "Hari Anak Nasional",
  "08-14": "Hari Pramuka", "09-09": "Hari Olahraga Nasional", "10-02": "Hari Batik Nasional", "10-05": "HUT TNI", "10-22": "Hari Santri", "10-28": "Hari Sumpah Pemuda",
  "11-10": "Hari Pahlawan", "11-25": "Hari Guru Nasional", "11-29": "HUT KORPRI", "12-09": "Hari Antikorupsi Sedunia", "12-22": "Hari Ibu",
};
export const acara = (tgl = hariWib()) => [LIBUR[tgl], TAHUNAN[tgl.slice(5)]].filter(Boolean);
export const mendatang = (n = 8) => {
  const hasil = [];
  for (let i = 0; i < 400 && hasil.length < n; i++) {
    const tgl = hariWib(Date.now() + i * 86_400_000);
    if (acara(tgl).length) hasil.push([tgl, acara(tgl).join(" · ")]);
  }
  return hasil;
};
