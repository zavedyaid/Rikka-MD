import { db } from "../../lib/core/database.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { BANKS, mutasi, nomorRekening } from "../../lib/rpg/bank.js";
import { BIFAST } from "../../lib/rpg/pajak.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { fmt, needOpen, openBank } from "./_shared.js";

const NOREK = /^(gm-?)?\d{10}$/i;
const cariRekening = (no) => {
  for (const [id, u] of Object.entries(db.users)) {
    for (const bank of Object.keys(u.rpg?.accounts ?? {})) if (BANKS[bank] && nomorRekening(id, bank) === no) return { id, user: u, bank };
  }
  return null;
};

export default definePlugin({
  name: "transfer",
  aliases: ["tf", "kirim"],
  category: "rpg",
  access: { group: true },
  description: "Kirim lewat rekening (pakai nomor rekening) atau kasih uang tunai (tag)",
  usage: "transfer <no rekening> <jumlah|all> · transfer @tag <jumlah|all> (tunai)",
  async run(env) {
    const { ctx } = env, p = ctx.pfx, { r } = openBank(env);
    const norek = ctx.args.find((a) => NOREK.test(a));
    const raw = ctx.args.find((a) => a !== norek && /^(\d+([.,]\d+)?[km]?|all|semua|habis)$/i.test(a));
    const cara = `Lewat rekening: *${p}transfer GM-1234567890 500*\nTunai (biaya 2%): *${p}transfer @tag 500*`;
    if (!raw) return ctx.reply(cara);

    // Uang tunai dari dompet, diserahkan ke orang yang di-tag / di-reply.
    if (!norek) {
      const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender, target = targetId && db.users[targetId];
      if (!target || targetId === ctx.senderId) return ctx.reply(cara);
      const amount = game.parseAmount(raw, Math.floor(r.rp / 1.02));
      const fee = Math.max(1, Math.round(amount * 0.02));
      if (!amount || r.rp < amount + fee) return ctx.reply(`Dompetmu kurang (Rp${fmt(r.rp)}).`);
      r.rp -= amount + fee;
      game.getRpg(target).rp += amount;
      db.save("users");
      return ctx.reply(`💵 Rp${fmt(amount)} tunai diberikan ke ${target.reg?.name ?? "pemain"} (biaya Rp${fmt(fee)}).`);
    }

    if (needOpen(env, r)) return;
    const no = `GM-${norek.replace(/\D/g, "")}`, dest = cariRekening(no);
    if (!dest) return ctx.reply(`❌ Nomor rekening *${no}* tidak ditemukan.`);
    if (dest.id === ctx.senderId) return ctx.reply(`Itu rekeningmu sendiri. Pakai *${p}rekening pindah <dari> <ke> <jumlah>*`);
    const src = r.accounts[r.activeBank], tr = game.getRpg(dest.user), dst = tr.accounts[dest.bank];
    const fee = dest.bank === r.activeBank ? 0 : BIFAST;
    const amount = game.parseAmount(raw, Math.max(0, src.saldo - fee));
    if (!amount || src.saldo < amount + fee) return ctx.reply(`Saldo ${BANKS[r.activeBank].name} kurang (Rp${fmt(src.saldo)}, biaya Rp${Number(fee).toLocaleString("id-ID")}).`);
    game.accrue(tr);
    const room = game.bankRoom(tr);
    if (amount > room) return ctx.reply(`Limit rekening tujuan tinggal Rp${fmt(Math.max(0, room))}.`);
    const nama = dest.user.reg?.name ?? "pemain";
    src.saldo -= amount + fee;
    dst.saldo += amount;
    mutasi(src, `Transfer ke ${no}`, -(amount + fee));
    mutasi(dst, `Transfer masuk dari ${nomorRekening(ctx.senderId, r.activeBank)}`, amount);
    db.save("users");
    await sendAtm(env, r, `✅ Transfer Rp${fmt(amount)} ke ${nama} (${BANKS[dest.bank].name} ${no}), biaya Rp${Number(fee).toLocaleString("id-ID")}`, [dest.id]);
  },
});
