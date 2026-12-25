// Kesehatan (r.hp), kepintaran (r.pintar 0–100), stamina (r.stamina). Ubah angka lelah di sini.
export const PINTAR_AWAL = 50;
// aktivitas → [kesehatan, kepintaran, stamina tambahan]
export const LELAH = {
  loker: [5, 2, 0], kerja: [4, 1, 0], ojol: [3, 1, 0], gocar: [4, 1, 0], gofood: [3, 1, 0],
  hunt: [0, 2, 0], mine: [6, 2, 0], fish: [2, 1, 0], dungeon: [0, 3, 0],
  duel: [6, 1, 5], rampok: [8, 3, 10], balap: [8, 2, 8], petualang: [5, 0, 0], luarnegeri: [12, 5, 0],
};
export const lelah = (r, aktivitas) => {
  const [hp, pintar, stamina] = LELAH[aktivitas] ?? [0, 0, 0];
  r.hp = Math.max(1, r.hp - hp);
  r.pintar = Math.max(0, (r.pintar ?? PINTAR_AWAL) - pintar);
  r.stamina = Math.max(0, r.stamina - stamina);
  return { hp, pintar, stamina };
};
export const teksKondisi = (r, maxHp) => `❤️ Kesehatan ${r.hp}/${maxHp} · 🧠 Kepintaran ${r.pintar}/100 · ⚡ Stamina ${r.stamina}`;
