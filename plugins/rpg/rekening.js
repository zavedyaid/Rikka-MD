import { mintaKuis, pakaiKuis } from "../../lib/rpg/kuis.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import * as game from "../../lib/rpg/rpg.js";
import { BANKS, bukaRekening, cariBank, mutasi, nomorRekening, rekeningList, totalBank } from "../../lib/rpg/bank.js";
import { BIFAST, METERAI, catat, hitungPPN } from "../../lib/rpg/pajak.js";
import { kirimPinBaru } from "../../lib/rpg/atmflow.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { sisaPenjara, teksPenjara } from "../../lib/rpg/penjara.js";
import { kkDari } from "../../lib/warga/warga.js";
import { fmt, needOpen, openBank } from "./_shared.js";

const persen = (x) => `${(x * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

export default definePlugin({
  name: "rekening",
  aliases: ["bank", "rek", "saldo"],
  category: "rpg",
  access: { group: true },
  description: "Buka & kelola rekening di banyak bank (perlu KTP + KK)",
  usage: "rekening [daftar | buka <bank> | pakai <bank> | pindah <dari> <ke> <jumlah> | mutasi]",
  async run(env) {
    const { ctx, user } = env, p = ctx.pfx, { r } = openBank(env);
    db.save("users");
    const [sub = "", a, b, c] = ctx.args.map((x) => x.toLowerCase());

    if (sub === "daftar" || sub === "list") {
      return ctx.reply(["🏦 *PILIHAN BANK*", "_kode — biaya buka + setoran awal · admin/bulan · bunga/hari_", "",
        ...Object.entries(BANKS).map(([id, x]) => `*${id}* — ${x.full}\n   ${x.buka}+Rp${Number(x.setoran).toLocaleString("id-ID")} · Rp${Number(x.admin).toLocaleString("id-ID")} · ${persen(x.bunga)}${r.accounts[id] ? " ✅" : ""}`),
        "", `Buka: *${p}rekening buka <kode>* (+ PPN 11% biaya buka, meterai Rp${Number(METERAI).toLocaleString("id-ID")})`].join("\n"));
    }

    if (["buka", "pakai", "pindah"].includes(sub) && sisaPenjara(r)) return ctx.reply(teksPenjara(r, p));

    if (sub === "buka") {
      const id = cariBank(ctx.args.slice(1).join(""));
      if (!id) return ctx.reply(`Bank tidak dikenal. Lihat *${p}rekening daftar*`);
      const bank = BANKS[id];
      if (r.accounts[id]) return ctx.reply(`Sudah punya rekening ${bank.name}. Pakai: *${p}rekening pakai ${id}*`);
      if (!user.warga?.ktp) return ctx.reply(`🪪 Perlu *KTP*. Buat: *${p}dukcapil ktp*`);
      if (!kkDari(ctx.senderId)) return ctx.reply(`👨‍👩‍👧 Perlu *KK*. Buat: *${p}dukcapil kk*`);
      // Yang dulu sudah membeli Kartu ATM: rekening pertamanya gratis biaya buka.
      const bekasAtm = !rekeningList(r).length && game.count(r, "atm") > 0;
      const biaya = bekasAtm ? 0 : bank.buka, ppn = hitungPPN(biaya), total = biaya + ppn + bank.setoran + METERAI;
      if (r.rp < total) return ctx.reply(`Rp kurang. Butuh *Rp${fmt(total)}* (buka ${biaya} + setoran ${bank.setoran} + PPN ${ppn} + meterai ${METERAI}), dompetmu Rp${fmt(r.rp)}.`);
      const soal = mintaKuis(r, "rekening", `rekening buka ${id}`, p);
      if (soal) { db.save("users"); return ctx.reply(soal); }
      pakaiKuis(r, "rekening");
      const norek = nomorRekening(ctx.senderId, id);
      if (!game.hasPin(r) && !(await kirimPinBaru(env, r, `Bank ${bank.name} · No. Rek ${norek}`))) return ctx.reply("❌ Bot tidak bisa chat pribadi. Chat bot dulu, lalu ulangi. Rp belum dipotong.");
      r.rp -= total;
      catat(r, "ppn", ppn);
      delete r.inv.atm;
      catat(r, "meterai", METERAI);
      bukaRekening(r, id);
      db.save("users");
      await sendAtm(env, r, `✅ Rekening ${bank.name} dibuka (-Rp${fmt(total)}). No. Rek ${norek}`);
      return;
    }

    if (!rekeningList(r).length) {
      return ctx.reply(["🏦 *BUKA REKENING* — 3 langkah", `1. *${p}dukcapil kk*`, `2. *${p}dukcapil ktp*`, `3. *${p}rekening buka bri* (atau bank lain: *${p}rekening daftar*)`, ...(r.saldoLama ? ["", `💰 Saldo lama Rp${fmt(r.saldoLama)} aman, otomatis pindah ke rekening pertamamu.`] : [])].join("\n"));
    }

    if (sub === "pakai" || sub === "pindah" || sub === "mutasi") {
      if (needOpen(env, r)) return;
    }

    if (sub === "pakai") {
      const id = cariBank(ctx.args.slice(1).join(""));
      if (!id || !r.accounts[id]) return ctx.reply(`Kamu belum punya rekening itu. Punyamu: ${rekeningList(r).join(", ")}`);
      r.activeBank = id;
      db.save("users");
      return sendAtm(env, r, `Rekening aktif: ${BANKS[id].name}`);
    }

    if (sub === "pindah") {
      const dari = cariBank(a), ke = cariBank(b);
      if (!dari || !ke || dari === ke || !r.accounts[dari] || !r.accounts[ke]) return ctx.reply(`Contoh: *${p}rekening pindah bri bca 500*\nRekeningmu: ${rekeningList(r).join(", ")}`);
      const src = r.accounts[dari], dst = r.accounts[ke];
      const jumlah = game.parseAmount(c, Math.max(0, src.saldo - BIFAST));
      if (!jumlah || src.saldo < jumlah + BIFAST) return ctx.reply(`Saldo ${BANKS[dari].name} tidak cukup (Rp${fmt(src.saldo)}, biaya BI-FAST Rp${Number(BIFAST).toLocaleString("id-ID")}).`);
      src.saldo -= jumlah + BIFAST;
      dst.saldo += jumlah;
      mutasi(src, `BI-FAST ke ${BANKS[ke].name}`, -(jumlah + BIFAST));
      mutasi(dst, `BI-FAST dari ${BANKS[dari].name}`, jumlah);
      r.activeBank = ke;
      db.save("users");
      return sendAtm(env, r, `✅ Rp${fmt(jumlah)} pindah ${BANKS[dari].name} → ${BANKS[ke].name} (biaya Rp${Number(BIFAST).toLocaleString("id-ID")})`);
    }

    if (sub === "mutasi") {
      const acc = r.accounts[r.activeBank];
      return ctx.reply([`🧾 *MUTASI ${BANKS[r.activeBank].name}*`, ...acc.mutasi.map((m) => `${new Date(m.at).toLocaleDateString("id-ID")} · ${m.ket} · *${m.jumlah > 0 ? "+" : ""}${fmt(m.jumlah)}* (saldo ${fmt(m.saldo)})`)].join("\n"));
    }

    return ctx.reply(["🏦 *REKENINGMU*", ...rekeningList(r).map((id) => `${id === r.activeBank ? "▶" : "•"} *${BANKS[id].name}* — Rp${fmt(r.accounts[id].saldo)}\n   No. Rek: ${nomorRekening(ctx.senderId, id)}`), "", `Total: ${fmt(totalBank(r))} / Rp${fmt(game.bankCap(r))}`, "",
      `${p}transfer <no rekening> <jumlah>`, `${p}rekening pakai <bank>`, `${p}rekening pindah <dari> <ke> <jumlah>`, `${p}rekening mutasi`, `${p}deposit <jumlah> <bank> · ${p}tarik <jumlah> <bank>`, `${p}rekening buka <bank> (tambah rekening)`].join("\n"));
  },
});
