// Mata uang asing. Kurs = perkiraan untuk game (acuan Desember 2026) + goyangan harian ±1%.
export const VALAS = {
  USD: ["Dolar AS", 18_400], SGD: ["Dolar Singapura", 14_200], MYR: ["Ringgit Malaysia", 4_500],
  SAR: ["Riyal Saudi", 4_900], JPY: ["Yen Jepang", 115], KRW: ["Won Korea", 13],
  TWD: ["Dolar Taiwan", 560], HKD: ["Dolar Hong Kong", 2_360], AUD: ["Dolar Australia", 12_800],
  EUR: ["Euro", 21_000], GBP: ["Pound Sterling", 24_500],
};
export const SELISIH = 0.015; // potongan money changer 1,5%
export const kode = (x) => {
  const k = String(x ?? "").toUpperCase();
  if (["RP", "IDR", "RUPIAH"].includes(k)) return "IDR";
  if (["DOLAR", "DOLLAR"].includes(k)) return "USD";
  return Object.hasOwn(VALAS, k) ? k : null;
};
export const kurs = (k, at = Date.now()) => {
  if (k === "IDR") return 1;
  const hari = Math.floor((at + 7 * 3_600_000) / 86_400_000);
  const goyang = Math.sin(hari * 1.7 + k.charCodeAt(0) + k.charCodeAt(2)) * 0.01;
  return Math.round(VALAS[k][1] * (1 + goyang) * 100) / 100;
};
export const uang = (k, n) => (k === "IDR" ? `Rp${Number(n).toLocaleString("id-ID")}` : `${k} ${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 })}`);
export const saldo = (r, k) => (k === "IDR" ? r.rp : r.valas?.[k] ?? 0);
export const tambah = (r, k, n) => {
  if (k === "IDR") r.rp += Math.round(n);
  else (r.valas ??= {})[k] = Math.round(((r.valas[k] ?? 0) + n) * 100) / 100;
};
// Tukar `jumlah` dari satu mata uang ke mata uang lain lewat rupiah.
export const tukar = (r, dari, ke, jumlah) => {
  if (dari === ke) return { error: "sama" };
  if (!(jumlah > 0) || jumlah > saldo(r, dari)) return { error: "saldo" };
  const mentah = (jumlah * kurs(dari) * (1 - SELISIH)) / kurs(ke);
  const hasil = ke === "IDR" ? Math.floor(mentah) : Math.floor(mentah * 100) / 100;
  if (!(hasil > 0)) return { error: "kecil" };
  tambah(r, dari, -jumlah); tambah(r, ke, hasil);
  return { hasil };
};
