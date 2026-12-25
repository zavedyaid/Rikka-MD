import { catatLomba } from "../../lib/rpg/tahunbaru.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { sendInteractive } from "../../lib/messaging/interactive.js";
import * as game from "../../lib/rpg/rpg.js";
import { catat, hitungPPN, potongPPh } from "../../lib/rpg/pajak.js";
import { masukPenjara, sisaPenjara, teksPenjara } from "../../lib/rpg/penjara.js";
import { KOTA } from "../../lib/rpg/nusantara.js";
import { fmt } from "./_shared.js";

const STAMINA = 10, JEDA = 3 * 60_000, BERLAKU = 10 * 60_000;

const kirim = async ({ ctx, sock }, text, buttons) => {
  try {
    await sendInteractive(sock, ctx.chatId, { text, buttons, offer: false });
  } catch {
    await ctx.reply(`${text}\n\n${buttons.map((b) => `• ${b.text}: *${b.id}*`).join("\n")}`);
  }
};

export default definePlugin({
  name: "petualang",
  aliases: ["jelajah"],
  category: "rpg",
  access: { group: true },
  description: "Petualangan keliling Indonesia dengan pilihan yang ada akibatnya",
  usage: "petualang [kota]",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user), p = ctx.pfx;
    const [sub = "", sid, no] = ctx.args.map((x) => x.toLowerCase());
    if (sisaPenjara(r)) return ctx.reply(teksPenjara(r, p));

    if (sub === "pilih") {
      const s = r.adegan, scene = s && KOTA[s.kota]?.adegan[s.i];
      const c = scene?.pilihan[Number(no) - 1];
      if (!c || s.id !== sid || Date.now() - s.at > BERLAKU) return ctx.reply(`Pilihan sudah tidak berlaku. Mulai lagi: *${p}petualang*`);
      delete r.adegan;
      const [, peluang, sukses, gagal] = c, menang = Math.random() < peluang, h = menang ? sukses : gagal;
      const baris = [`${menang ? "✅" : "❌"} ${h.teks}`];
      if (h.rp > 0) {
        r.rp += h.rp;
        catatLomba(r, ctx.chatId, h.rp);
        const pph = potongPPh(r, h.rp);
        baris.push(`🪙 +Rp${fmt(h.rp)}${pph ? ` (PPh Rp${fmt(pph)})` : ""}`);
      } else if (h.rp < 0) {
        const rugi = Math.min(r.rp, -h.rp);
        r.rp -= rugi;
        baris.push(`🪙 -Rp${fmt(rugi)}`);
      }
      if (h.hp) { r.hp = Math.max(1, r.hp - h.hp); baris.push(`❤️ -${h.hp} HP`); }
      if (h.xp) { game.addXp(r, h.xp); baris.push(`✨ +${h.xp} XP`); }
      if (h.penjara) { masukPenjara(r, h.penjara, h.kasus); baris.push(teksPenjara(r, p)); }
      db.save("users");
      return ctx.reply(baris.join("\n"));
    }

    const kota = KOTA[sub];
    if (!kota) {
      return kirim(env, `🗺️ *PETUALANG NUSANTARA*\nDompet Rp${fmt(r.rp)} · Stamina ${r.stamina}\nMau ke mana? (tiket belum termasuk PPN 11%)`,
        Object.entries(KOTA).map(([id, k]) => ({ type: "quick", text: `${k.nama} · Rp${Number(k.tiket).toLocaleString("id-ID")}`, id: `${p}petualang ${id}` })));
    }
    const tunggu = game.cooldownLeft(r, "petualang", JEDA);
    if (tunggu) return ctx.reply(`⏳ Masih capek di jalan. Tunggu ${Math.ceil(tunggu / 60_000)} menit.`);
    const stop = game.preflight(r, STAMINA);
    if (stop) return ctx.reply(stop);
    // Bawa kendaraan sendiri (ada bensin): ongkos setengah, tapi bisa kena razia kalau STNK mati.
    const v = r.kendaraan?.bensin > 0 ? r.kendaraan : null, ongkos = v ? Math.ceil(kota.tiket / 2) : kota.tiket;
    const ppn = hitungPPN(ongkos), total = ongkos + ppn;
    if (r.rp < total) return ctx.reply(`Tiket ${kota.nama} Rp${fmt(total)} (termasuk PPN). Dompetmu Rp${fmt(r.rp)}.`);
    r.rp -= total;
    r.stamina -= STAMINA;
    catat(r, "ppn", ppn);
    game.startCooldown(r, "petualang");
    let razia = "";
    if (v) {
      v.bensin -= 1;
      if (v.stnk <= Date.now() && Math.random() < 0.4) {
        const tilang = Math.min(r.rp, 250_000);
        r.rp -= tilang;
        razia = `\n🚓 Razia: STNK mati, ditilang Rp${Number(tilang).toLocaleString("id-ID")}.`;
      }
    }
    const i = Math.floor(Math.random() * kota.adegan.length), id = Math.random().toString(36).slice(2, 7);
    r.adegan = { kota: sub, i, id, at: Date.now() };
    db.save("users");
    const a = kota.adegan[i];
    await kirim(env, `📍 *${kota.nama}* — ${v ? `naik ${v.jenis}` : "tiket"} ${fmt(ongkos)} + PPN Rp${fmt(ppn)}${razia}\n\n${a.cerita}`,
      a.pilihan.map(([label], n) => ({ type: "quick", text: label, id: `${p}petualang pilih ${id} ${n + 1}` })));
  },
});
