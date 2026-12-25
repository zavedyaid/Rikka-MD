import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { createHash } from "node:crypto";
import { bayar, kurang } from "../../lib/rpg/hidup.js";
import { potongPPh } from "../../lib/rpg/pajak.js";
import { hariWib } from "../../lib/rpg/tahunbaru.js";

const DASAR = { beras: 15_000, minyak: 18_000, cabai: 40_000, bawang: 30_000, telur: 28_000 };

export default definePlugin({
  name: "sembako",
  category: "rpg",
  access: { group: true },
  description: "Jual beli sembako dengan harga harian",
  usage: "sembako [beli|jual <barang> <jumlah>]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    const harga = (nama) => {
      const h = createHash("sha256").update(`${hariWib()}:${nama}`).digest()[0] / 255;
      return Math.round(DASAR[nama] * (0.7 + h * 0.6));
    };
    const stok = (r.sembako ??= {});
    const [aksi = "", barang = "", jml = "1"] = ctx.args.map((x) => x.toLowerCase());
    if (!["beli", "jual"].includes(aksi)) return ctx.reply(["🧺 *PASAR SEMBAKO HARI INI*", ...Object.keys(DASAR).map((n) => `• *${n}* Rp${Number(harga(n)).toLocaleString("id-ID")} · stokmu ${stok[n] ?? 0}`), "", `*${p}sembako beli beras 10* (+PPN)`, `*${p}sembako jual beras 10* (harga jual 90%)`].join("\n"));
    if (!Object.hasOwn(DASAR, barang)) return ctx.reply(`Barang: ${Object.keys(DASAR).join(", ")}`);
    const punya = stok[barang] ?? 0;
    const n = Math.min(Math.floor(Number(jml)) || 0, aksi === "beli" ? 100 - punya : punya);
    if (n <= 0) return ctx.reply(aksi === "beli" ? "Jumlah tidak valid (maks stok 100)." : "Stok tidak cukup.");
    if (aksi === "beli") {
      const t = bayar(r, harga(barang) * n);
      if (!t.ok) return ctx.reply(kurang(r, t.total));
      stok[barang] = punya + n;
      db.save("users");
      return ctx.reply(`🛒 Beli ${n} ${barang}: Rp${fmt(t.total)} (PPN ${t.ppn}).`);
    }
    const uang = Math.floor(harga(barang) * n * 0.9);
    stok[barang] = punya - n;
    r.rp += uang;
    const pph = potongPPh(r, uang);
    db.save("users");
    return ctx.reply(`💰 Jual ${n} ${barang}: Rp${fmt(uang)} · PPh Rp${fmt(pph)}.`);
  },
});
