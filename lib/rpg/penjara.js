// Penjara (game): pemain yang tertangkap tidak bisa beli, kerja, bertualang, atau pakai bank sampai bebas.
export const sisaPenjara = (r) => Math.max(0, Math.ceil(((r.penjara?.sampai ?? 0) - Date.now()) / 60_000));
export const masukPenjara = (r, menit, kasus) => { r.catatan = (r.catatan ?? 0) + 1; // tercatat di SKCK
  r.penjara = { sampai: Date.now() + menit * 60_000, kasus }; };
export const bebaskan = (r) => { delete r.penjara; };
export const teksPenjara = (r, p = ".") => `⛓️ Kamu di *penjara* (${r.penjara?.kasus ?? "kasus"}), sisa *${sisaPenjara(r)} menit*. Lihat: *${p}penjara*`;
