/*
 * Bank & rekening (game). Nama bank dipakai sebagai pilihan dalam game; desain kartunya buatan sendiri
 * (warna khas saja, tanpa logo) dan selalu bertanda SIMULASI.
 *
 * Satu pemain boleh punya banyak rekening, satu per bank, saldonya terpisah:
 *   r.accounts = { bri: { saldo, at, bungaAt, adminAt, mutasi: [] } } · r.activeBank = "bri"
 * r.bank = accessor ke saldo rekening aktif, jadi kode lama (deposit, tarik, cheat, settings) tetap jalan.
 */
import crypto from "node:crypto";

// buka = biaya buka · setoran = setoran awal (masuk saldo) · admin = per 30 hari · bunga = per hari
const B = (name, full, buka, setoran, admin, bunga, c1, c2, accent, motif) => ({ name, full, buka, setoran, admin, bunga, c1, c2, accent, motif });
export const BANKS = {
  bri: B("BRI", "Bank Rakyat Indonesia", 25_000, 100_000, 12_000, 0.007, [0, 40, 100], [0, 110, 200], [0, 82, 156], "ombak"),
  mandiri: B("BANK MANDIRI", "Bank Mandiri", 50_000, 250_000, 14_000, 0.008, [4, 24, 62], [18, 62, 128], [190, 140, 20], "lengkung"),
  bca: B("BCA", "Bank Central Asia", 50_000, 250_000, 15_000, 0.008, [0, 52, 120], [20, 120, 205], [0, 96, 175], "garis"),
  bni: B("BNI", "Bank Negara Indonesia", 40_000, 200_000, 11_000, 0.008, [0, 76, 90], [235, 110, 30], [220, 96, 20], "lengkung"),
  btn: B("BTN", "Bank Tabungan Negara", 25_000, 100_000, 10_000, 0.008, [10, 36, 100], [40, 100, 190], [28, 74, 160], "gunung"),
  bsi: B("BSI", "Bank Syariah Indonesia", 25_000, 100_000, 8_000, 0.006, [0, 80, 74], [0, 168, 150], [0, 134, 120], "kawung"),
  cimb: B("CIMB NIAGA", "Bank CIMB Niaga", 40_000, 200_000, 13_000, 0.008, [92, 6, 14], [200, 24, 36], [168, 14, 28], "sinar"),
  danamon: B("DANAMON", "Bank Danamon", 40_000, 200_000, 13_000, 0.008, [150, 60, 0], [248, 150, 26], [214, 104, 0], "titik"),
  permata: B("PERMATABANK", "PermataBank", 40_000, 200_000, 12_000, 0.008, [14, 72, 40], [106, 172, 48], [42, 126, 50], "permata"),
  ocbc: B("OCBC", "Bank OCBC Indonesia", 40_000, 200_000, 12_000, 0.008, [86, 8, 12], [218, 40, 40], [182, 28, 30], "titik"),
  panin: B("PANIN BANK", "Bank Panin", 35_000, 150_000, 11_000, 0.009, [12, 30, 90], [44, 76, 170], [30, 56, 140], "garis"),
  maybank: B("MAYBANK", "Maybank Indonesia", 40_000, 200_000, 12_000, 0.008, [40, 30, 6], [214, 162, 10], [168, 122, 0], "sisik"),
  mega: B("BANK MEGA", "Bank Mega", 35_000, 150_000, 12_000, 0.009, [60, 20, 4], [224, 124, 20], [190, 94, 6], "sinar"),
  smbc: B("SMBC INDONESIA", "Bank SMBC Indonesia", 35_000, 150_000, 10_000, 0.008, [0, 52, 40], [110, 168, 40], [0, 112, 70], "lengkung"),
  sinarmas: B("BANK SINARMAS", "Bank Sinarmas", 30_000, 100_000, 10_000, 0.009, [110, 10, 16], [230, 70, 50], [190, 30, 30], "sinar"),
  muamalat: B("MUAMALAT", "Bank Muamalat", 30_000, 100_000, 9_000, 0.006, [44, 14, 70], [130, 56, 150], [106, 40, 128], "kawung"),
  kbbank: B("KB BANK", "KB Bank Indonesia", 30_000, 100_000, 10_000, 0.009, [56, 46, 36], [190, 150, 60], [150, 112, 30], "permata"),
  bjb: B("BANK BJB", "Bank BJB (Jabar Banten)", 20_000, 50_000, 7_000, 0.007, [4, 36, 92], [36, 130, 190], [14, 90, 150], "kawung"),
  jateng: B("BANK JATENG", "Bank Jateng", 20_000, 50_000, 7_000, 0.007, [90, 12, 24], [176, 40, 60], [150, 26, 44], "gunung"),
  jatim: B("BANK JATIM", "Bank Jatim", 20_000, 50_000, 7_000, 0.007, [100, 8, 8], [214, 52, 36], [176, 30, 22], "sisik"),
  jakarta: B("BANK JAKARTA", "Bank Jakarta (d/h Bank DKI)", 20_000, 50_000, 7_000, 0.007, [70, 8, 10], [206, 44, 36], [168, 26, 26], "garis"),
  jago: B("BANK JAGO", "Bank Jago (digital)", 0, 10_000, 0, 0.005, [120, 62, 0], [252, 180, 20], [204, 130, 0], "titik"),
  seabank: B("SEABANK", "SeaBank (digital)", 0, 10_000, 0, 0.006, [150, 50, 6], [250, 128, 40], [220, 90, 16], "ombak"),
  neo: B("BANK NEO", "Bank Neo Commerce (digital)", 0, 10_000, 0, 0.007, [20, 20, 26], [200, 164, 0], [150, 120, 0], "garis"),
};

const ALIAS = { bankmandiri: "mandiri", cimbniaga: "cimb", niaga: "cimb", permatabank: "permata", bankmega: "mega", btpn: "smbc", jenius: "smbc", bukopin: "kbbank", kb: "kbbank", dki: "jakarta", bankdki: "jakarta", bankjakarta: "jakarta", bankjago: "jago", bankneo: "neo", bni46: "bni", bankbjb: "bjb", banksinarmas: "sinarmas", paninbank: "panin", bankjateng: "jateng", bankjatim: "jatim" };
export const cariBank = (query) => {
  let k = String(query ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  k = ALIAS[k] ?? k;
  return Object.hasOwn(BANKS, k) ? k : null;
};

export const rekeningList = (r) => Object.keys(r.accounts ?? {}).filter((id) => BANKS[id]);
export const totalBank = (r) => (rekeningList(r).length ? rekeningList(r).reduce((n, id) => n + r.accounts[id].saldo, 0) : r.saldoLama ?? r.bank ?? 0);

export const attachBank = (r) => {
  r.accounts ??= {};
  const desc = Object.getOwnPropertyDescriptor(r, "bank");
  if (desc?.get) return r;
  if (desc) { // data lama: saldo tunggal → disimpan dulu, pindah otomatis ke rekening pertama
    if (r.bank) r.saldoLama = (r.saldoLama ?? 0) + r.bank;
    delete r.bank;
  }
  Object.defineProperty(r, "bank", {
    enumerable: false,
    configurable: true,
    get() { const a = this.accounts[this.activeBank]; return a ? a.saldo : this.saldoLama ?? 0; },
    set(v) { const a = this.accounts[this.activeBank]; if (a) a.saldo = v; else this.saldoLama = v; },
  });
  return r;
};

export const mutasi = (acc, ket, jumlah) => {
  acc.mutasi ??= [];
  acc.mutasi.unshift({ at: Date.now(), ket, jumlah, saldo: acc.saldo });
  acc.mutasi.length = Math.min(acc.mutasi.length, 8);
};

export const bukaRekening = (r, id) => {
  const b = BANKS[id], now = Date.now();
  const acc = (r.accounts[id] = { saldo: b.setoran, at: now, bungaAt: now, adminAt: now, mutasi: [] });
  mutasi(acc, "Setoran awal", b.setoran);
  if (r.saldoLama) {
    acc.saldo += r.saldoLama;
    mutasi(acc, "Pindahan saldo lama", r.saldoLama);
  }
  delete r.saldoLama;
  r.activeBank = id;
  return acc;
};

const digits = (seed, n) => {
  const hex = crypto.createHash("sha256").update(seed).digest("hex");
  let out = "";
  for (let i = 0; out.length < n; i += 2) out += String(parseInt(hex.slice(i, i + 2), 16) % 10);
  return out;
};
// Diawali "00" — tidak ada kartu bank sungguhan yang berawalan 0.
export const nomorKartu = (jid, id) => `00${digits(`kartu|${jid}|${id}`, 14)}`.match(/.{4}/g).join(" ");
export const nomorRekening = (jid, id) => `GM-${digits(`rek|${jid}|${id}`, 10)}`;
