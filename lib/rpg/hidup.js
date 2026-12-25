// Kehidupan harian (game): lapar/haus, pembelian kena PPN, dan syarat dokumen untuk kerja.
import { catat, hitungPPN } from "./pajak.js";

export const HARI = 86_400_000;
export const fmt = (n) => Number(n).toLocaleString("id-ID");

// Kenyang & minum turun dari 100 ke 0 dalam 8 jam.
export const badan = (r) => {
  const now = Date.now();
  r.badan ??= { lapar: 100, haus: 100, at: now };
  const turun = Math.floor((now - r.badan.at) / (8 * 3_600_000 / 100));
  if (turun > 0) Object.assign(r.badan, { lapar: Math.max(0, r.badan.lapar - turun), haus: Math.max(0, r.badan.haus - turun), at: now });
  return r.badan;
};

// Beli barang: harga + PPN 11%. Mengembalikan { ok, total, ppn }.
export const bayar = (r, harga) => {
  const ppn = hitungPPN(harga), total = harga + ppn;
  if (r.rp < total) return { ok: false, total, ppn };
  r.rp -= total;
  catat(r, "ppn", ppn);
  return { ok: true, total, ppn };
};
export const kurang = (r, total) => `Rp kurang. Butuh Rp${fmt(total)}, dompetmu Rp${fmt(r.rp)}.`;

const SIM = ["angkot"], SKCK = ["asn", "polisi", "tni"], SMA = ["asn", "polisi", "tni"], S1 = ["guru", "perawat", "bidan", "bank", "programmer", "dokter", "pilot"];
// Alasan tidak boleh kerja (null = boleh). SKCK hanya diperiksa saat melamar.
export const syaratKerja = (r, id, p, melamar) => {
  const s = r.surat ?? {};
  if (SIM.includes(id) && !s.sim) return `🪪 Butuh SIM: *${p}surat sim c*`;
  if (SMA.includes(id) && !["SMA", "S1"].includes(s.ijazah)) return `🎓 Butuh ijazah SMA: *${p}sekolah*`;
  if (S1.includes(id) && s.ijazah !== "S1") return `🎓 Butuh ijazah S1: *${p}sekolah*`;
  if (melamar && SKCK.includes(id)) {
    if (!(s.skck?.sampai > Date.now())) return `📄 Butuh SKCK yang masih berlaku: *${p}surat skck*`;
    if (s.skck.catatan || r.catatan) return "❌ Ditolak: kamu punya catatan kepolisian.";
  }
  return null;
};
