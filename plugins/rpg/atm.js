import { requestAtm } from "../../lib/rpg/atmflow.js";
import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { BANKS, cariBank } from "../../lib/rpg/bank.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendAtm } from "../../lib/rpg/rpgui.js";
import { interestNote, needAtm, norm, openBank } from "./_shared.js";

const atm = definePlugin({
  name: "atm",
  ownHelp: true,
  aliases: ["saldo"],
  category: "rpg",
  access: { group: true },
  description: "ATM: ketik .atm di grup, lalu ketik PIN-mu langsung di chat pribadi bot (buka rekening dulu: .rekening)",
  usage: "atm",
  async run(env) {
    const { ctx, user } = env, p = ctx.pfx;
    const { r, gain } = openBank(env);
    if (needAtm(env, r)) return;

    // .atm bri → pakai rekening BRI
    const pick = cariBank(ctx.args[0] === "bank" ? ctx.args[1] : ctx.args[0]);
    if (pick) {
      if (!r.accounts[pick]) return ctx.reply(`Belum punya rekening ${BANKS[pick].name}. Buka: *${p}rekening buka ${pick}*`);
      r.activeBank = pick;
      db.save("users");
      if (!game.atmIsOpen(ctx.senderId)) return requestAtm(env, r);
      return sendAtm(env, r, `Rekening aktif: ${BANKS[pick].name}`);
    }

    const [sn, pin] = ctx.args;
    // Sesi masih terbuka → .atm tanpa argumen langsung menampilkan ATM (tidak perlu SN + PIN lagi)
    if (!sn && !pin && game.atmIsOpen(ctx.senderId)) {
      db.save("users");
      return sendAtm(env, r, `🏧 ATM masih terbuka.\n${interestNote(gain) || `${p}deposit <jumlah|all> · ${p}tarik <jumlah|all> · ${p}transfer @tag <jumlah>`}`.trim());
    }
    // .atm saja → alur baru: PIN diisi lewat chat pribadi (kartu ATM muncul di grup tadi)
    if (!sn || !pin) return requestAtm(env, r);

    // Pesan berisi PIN: hapus bila bot bisa (di grup, hanya kalau bot admin).
    if (ctx.isGroup) ctx.delete().catch(() => {});

    const wait = game.pinLockedMinutes(r);
    if (wait) return ctx.reply(tl("rpg.bank.7", { wait }));
    if (!game.hasPin(r)) return ctx.reply(tl("rpg.bank.8", { p }));
    if (norm(sn) !== norm(user.reg?.sn)) return ctx.reply(tl("rpg.bank.9", { p, p1: p }));
    if (!game.checkPin(r, pin)) {
      const left = game.pinFailed(r);
      db.save("users");
      return ctx.reply(left ? tl("rpg.bank.10", { left }) : tl("rpg.bank.11"));
    }

    game.pinOk(r);
    game.openAtm(ctx.senderId);
    db.save("users");
    await sendAtm(env, r, `✅ Success! ATM terbuka 10 menit.\n${interestNote(gain) || `${p}deposit <jumlah|all> · ${p}tarik <jumlah|all> · ${p}transfer @tag <jumlah>`}`.trim());
  },
});

export default atm;
