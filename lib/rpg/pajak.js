/*
 * Sistem pajak & biaya ala Indonesia untuk ekonomi game. Skala: nominal setara Rupiah asli.
 *   PPN 11%            → belanja di toko (.buy)
 *   PPh 21 progresif   → penghasilan kerja / ojol / gocar / gofood (PTKP Rp4.500.000 per bulan)
 *   PPh final 20%      → bunga bank (kalau total simpanan di atas Rp7.500.000)
 *   Bea meterai Rp10.000   → buka rekening & terbitkan KK
 * Ubah angkanya di sini saja.
 */
import { db } from "../core/database.js";
import { config } from "../core/config.js";

export const PPN = 0.11;
export const PTKP = 4_500_000;
export const LAPISAN = [[5_000_000, 0.05], [20_833_000, 0.15], [41_667_000, 0.25], [416_667_000, 0.3], [Infinity, 0.35]];
export const PAJAK_BUNGA = 0.2;
export const BATAS_BUNGA = 7_500_000;
export const METERAI = 10_000;
export const BIFAST = 2_500;
export const JENIS = { pph: "PPh 21 (penghasilan)", ppn: "PPN 11% (belanja)", bunga: "PPh final bunga", meterai: "Bea meterai" };

const bulanIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone, year: "numeric", month: "2-digit" }).format(new Date());

export const dataPajak = (r) => {
  r.pajak ??= { bulan: bulanIni(), income: 0, bulanan: {}, total: {} };
  if (r.pajak.bulan !== bulanIni()) Object.assign(r.pajak, { bulan: bulanIni(), income: 0, bulanan: {} });
  return r.pajak;
};

export const catat = (r, jenis, n) => {
  if (!(n > 0)) return 0;
  const p = dataPajak(r);
  p.bulanan[jenis] = (p.bulanan[jenis] ?? 0) + n;
  p.total[jenis] = (p.total[jenis] ?? 0) + n;
  db.settings.kasNegara = (db.settings.kasNegara ?? 0) + n;
  db.save("settings");
  return n;
};

// Pajak setahun-an dipakai per bulan: hanya bagian di atas PTKP yang kena, bertingkat per lapisan.
export const pphDari = (penghasilan) => {
  let sisa = Math.max(0, penghasilan - PTKP), bawah = 0, pajak = 0;
  for (const [atas, tarif] of LAPISAN) {
    const porsi = Math.min(sisa, atas - bawah);
    if (porsi <= 0) break;
    pajak += porsi * tarif;
    sisa -= porsi;
    bawah = atas;
  }
  return Math.floor(pajak);
};

// Potong PPh dari penghasilan yang BARU saja masuk dompet. Mengembalikan pajaknya.
export const potongPPh = (r, income) => {
  if (!(income > 0)) return 0;
  const p = dataPajak(r);
  const pajak = Math.min(r.rp, pphDari(p.income + income) - pphDari(p.income));
  p.income += income;
  r.rp -= pajak;
  return catat(r, "pph", pajak);
};

export const hitungPPN = (harga) => Math.ceil((harga * Math.round(PPN * 100)) / 100);
