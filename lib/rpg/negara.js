// Pemilu nasional (game): kampanye 24 jam sejak calon pertama, masa jabatan 7 hari, maksimal 2 periode.
import { db } from "../core/database.js";

export const negara = () => {
  const n = (db.settings.negara ??= { presiden: null, sampai: 0, periode: {}, calon: [], suara: {}, tutup: 0, bansos: 200_000, korupsi: 0 });
  const now = Date.now();
  if (n.presiden && now > n.sampai) n.presiden = null;
  if (n.tutup && now > n.tutup) {
    const hitung = Object.fromEntries(n.calon.map((c) => [c, 0]));
    for (const c of Object.values(n.suara)) if (c in hitung) hitung[c] += 1;
    const [menang] = n.calon.slice().sort((a, b) => hitung[b] - hitung[a]);
    Object.assign(n, { presiden: menang ?? null, sampai: n.tutup + 7 * 86_400_000, calon: [], suara: {}, tutup: 0, korupsi: 0 });
    if (menang) n.periode[menang] = (n.periode[menang] ?? 0) + 1;
    db.save("settings");
  }
  return n;
};
