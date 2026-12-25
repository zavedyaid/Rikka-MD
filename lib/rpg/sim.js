// Golongan SIM. Biaya = perkiraan penerbitan + tes.
export const SIM = {
  A: { untuk: "Mobil pribadi (s.d. 3.500 kg)", umur: 17, biaya: 262_500 },
  B1: { untuk: "Bus & truk (di atas 3.500 kg)", umur: 20, biaya: 262_500, syarat: "A" },
  B2: { untuk: "Alat berat & truk gandeng", umur: 21, biaya: 262_500, syarat: "B1" },
  C: { untuk: "Motor s.d. 250 cc", umur: 17, biaya: 242_500 },
  C1: { untuk: "Motor di atas 250–500 cc", umur: 18, biaya: 242_500, syarat: "C" },
  C2: { untuk: "Motor di atas 500 cc", umur: 19, biaya: 242_500, syarat: "C1" },
  D: { untuk: "Motor untuk penyandang disabilitas", umur: 17, biaya: 192_500 },
  D1: { untuk: "Mobil untuk penyandang disabilitas", umur: 17, biaya: 192_500 },
};
// SIM lama (sebelum ada golongan) dianggap SIM C.
export const golonganSim = (r) => {
  const g = r.surat?.golongan;
  if (g) return Object.keys(g).filter((k) => g[k] > Date.now());
  return r.surat?.sim ? ["C"] : [];
};

export const terbitkanSim = (r, gol) => {
  const s = (r.surat ??= {}), sampai = Date.now() + 5 * 365 * 86_400_000;
  s.golongan = { ...Object.fromEntries(golonganSim(r).map((g) => [g, s.golongan?.[g] ?? sampai])), [gol]: sampai };
  s.sim = true;
};
