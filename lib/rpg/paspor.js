// Paspor (dokumen game). Berlaku 5 tahun.
import { HARI } from "./hidup.js";

export const BIAYA_PASPOR = 650_000;
export const MASA = 5 * 365 * HARI;
export const pasporAktif = (r) => (r.paspor?.sampai ?? 0) > Date.now();
const tanggal = (ms) => new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
export const kartuPaspor = (r, user) => [
  "🛂 *PASPOR REPUBLIK INDONESIA* (game)",
  `No: ${r.paspor.nomor}`,
  `Nama: ${user.reg?.name ?? user.name ?? "-"}`,
  `Umur: ${user.reg?.age ?? "-"}`,
  `Terbit: ${tanggal(r.paspor.terbit)}`,
  `Berlaku sampai: ${tanggal(r.paspor.sampai)}${pasporAktif(r) ? "" : " (KEDALUWARSA)"}`,
].join("\n");
export const terbitkan = (r) => {
  const now = Date.now();
  r.paspor = { nomor: `GAME-${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`, terbit: now, sampai: now + MASA };
};
