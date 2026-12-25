// Event Tahun Baru: ubah tanggal & angka di sini.
export const MULAI = Date.parse("2026-12-23T00:00:00+07:00");
export const SELESAI = Date.parse("2027-01-04T00:00:00+07:00"); // sampai 3 Jan 23.59 WIB
export const BONUS = 1_250_000, DISKON = 0.2;

export const aktif = (now = Date.now()) => now >= MULAI && now < SELESAI;
export const hariWib = (now = Date.now()) => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);

// Poin lomba per grup: rp dari kerja, usaha, dan petualang selama event.
export const catatLomba = (r, chatId, rp) => {
  if (!aktif() || !(rp > 0)) return;
  if (r.lomba?.event !== MULAI) r.lomba = { event: MULAI, grup: {} };
  r.lomba.grup[chatId] = (r.lomba.grup[chatId] ?? 0) + rp;
};
