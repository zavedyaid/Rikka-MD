import { trackAtm } from "./atmtrail.js";
import { db } from "../core/database.js";
import * as game from "./rpg.js";
import { isRegistered } from "../group/register.js";
import { sendAtm } from "./rpgui.js";
import crypto from "node:crypto";

/*
 * Alur ATM (PIN tidak pernah diketik di grup):
 *   .rekening buka <bank> → bot DM → di chat pribadi LANGSUNG ketik PIN baru (4–6 angka). Cara lama .register atm tetap jalan.
 *   Terkunci lagi (10 mnt / bot restart): perintah bank di grup → bot DM → di pribadi: LANGSUNG ketik PIN-nya (angka 4–6 digit, tanpa perintah) → kartu ATM muncul di grup tadi.
 */
const PENDING_MS = 5 * 60_000;
const pending = (globalThis.__rikkaAtmPending ??= new Map()); // SN → { chat, sender, at }

const norm = (x) => String(x ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
const dm = async (env, text) => trackAtm(env, await env.sock.sendMessage(env.ctx.senderPn ?? env.ctx.senderId, { text }));

const guide = (p) => [
  "🏧 *DAFTAR ATM*",
  "",
  `Balas chat ini dengan:`,
  `*${p}register atm <Nomor Serial> <PIN>*`,
  "",
  `• Nomor Serial → lihat di *${p}profil* / *${p}kartu*`,
  "• PIN → 4–6 angka, buatanmu sendiri (jangan dikirim di grup)",
  "",
  `Contoh: *${p}register atm SN-ABC123 482913*`,
].join("\n");

const gate = (env) => {
  const { ctx, user } = env;
  if (!isRegistered(user)) { ctx.reply(`Daftar akun dulu: *${ctx.pfx}register*`); return null; }
  const r = game.getRpg(user);
  if (!game.hasAtm(r)) { ctx.reply(`🏦 Kamu belum punya *rekening*. Buka dulu: *${ctx.pfx}rekening*`); return null; }
  return r;
};

// Sesudah buka rekening pertama: PIN baru cukup diketik angkanya di chat pribadi.
const fresh = (globalThis.__rikkaAtmNewPin ??= new Map()); // SN → waktu
export const requestNewPin = async (env) => {
  const { ctx, user } = env;
  fresh.set(user.reg.sn, Date.now());
  try {
    await dm(env, "🔐 *BUAT PIN ATM*\nKetik PIN barumu di sini, angkanya saja (4–6 digit). Jangan dikirim di grup.\n_Berlaku 5 menit._");
    await ctx.reply("📩 Cek *chat pribadi* bot untuk membuat PIN ATM.");
  } catch {
    await ctx.reply(`❌ Bot tidak bisa chat pribadi. Chat bot dulu, lalu ketik *${ctx.pfx}register atm*.`);
  }
};
// PIN dibuat bot dan dikirim ke chat pribadi. PIN baru disimpan hanya kalau pesannya terkirim.
export const kirimPinBaru = async (env, r, info = "") => {
  const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0"), p = env.ctx.pfx;
  try {
    await dm(env, `🔐 *PIN ATM KAMU: ${pin}*\n${info ? `${info}\n` : ""}Jangan bagikan ke siapa pun.\nGanti PIN (di chat ini): *${p}setpin ${pin} <PIN baru>*`);
  } catch {
    return false;
  }
  game.setPin(r, pin);
  db.save("users");
  return true;
};
const isFresh = (sn) => Date.now() - (fresh.get(sn) ?? 0) <= PENDING_MS;

// .register atm [SN] [PIN]
export const registerAtm = async (env) => {
  const { ctx, user } = env, p = ctx.pfx;
  const r = gate(env);
  if (!r) return;
  if (game.hasPin(r)) return ctx.reply(`✅ ATM-mu sudah terdaftar.\nCek: *${p}rekening* · ganti PIN (chat pribadi): *${p}setpin <PIN lama> <PIN baru>*`);

  const [, sn, pin] = ctx.args;
  if (ctx.isGroup) {
    if (sn || pin) ctx.delete().catch(() => {}); // jangan biarkan PIN terbaca di grup
    try { await dm(env, guide(p)); } catch { return ctx.reply("❌ Bot tidak bisa mengirim chat pribadi. Chat bot dulu (ketik apa saja di pribadi), lalu ulangi."); }
    return ctx.reply("📩 Cek *chat pribadi* dari bot untuk mendaftarkan ATM.");
  }
  if (!sn || !pin) return ctx.reply(guide(p));
  if (norm(sn) !== norm(user.reg?.sn)) return ctx.reply(`❌ Nomor Serial salah. Cek di *${p}profil* atau *${p}kartu*.`);
  if (!game.validPin(pin)) return ctx.reply("❌ PIN harus *4–6 angka* (contoh: 482913).");
  game.setPin(r, pin);
  db.save("users");
  await ctx.reply(`✅ *Berhasil!* ATM terdaftar.\nBuka ATM kapan saja: ketik *${p}rekening* di grup, lalu masukkan PIN di chat pribadi.`);
};

// .atm saat ATM terkunci
export const requestAtm = async (env, r) => {
  const { ctx, user } = env, p = ctx.pfx;
  if (!game.hasPin(r)) return ctx.reply(`🔑 ATM-mu belum didaftarkan. Ketik *${p}register atm*`);
  const wait = game.pinLockedMinutes(r);
  if (wait) return ctx.reply(`⛔ Terlalu banyak salah PIN. ATM terkunci *${wait} menit* lagi.`);
  pending.set(user.reg.sn, { chat: ctx.chatId, sender: ctx.senderId, at: Date.now() });
  const ask = `🔐 *BUKA ATM*\nKetik PIN ATM-mu di sini — langsung angkanya saja (4–6 digit).\n\n_Berlaku 5 menit. Kartu ATM akan muncul ${ctx.isGroup ? "di grup tadi" : "di chat ini"}._`;
  if (!ctx.isGroup) return trackAtm(env, await ctx.reply(ask));
  try { await dm(env, ask); } catch { return ctx.reply("❌ Bot tidak bisa mengirim chat pribadi. Chat bot dulu (ketik apa saja di pribadi), lalu ulangi."); }
  return trackAtm(env, await ctx.reply("🔒 ATM terkunci. 📩 Cek *chat pribadi* dari bot dan ketik PIN-mu — kartu ATM akan muncul di sini."));
};

// Lingkungan "seolah-olah" pesan datang dari chat asal — supaya kartu ATM terkirim ke grup, bukan ke pribadi.
const originEnv = (env, pend) => ({
  ...env,
  ctx: {
    ...env.ctx,
    chatId: pend.chat,
    senderId: pend.sender,
    isGroup: pend.chat.endsWith("@g.us"),
    quote: async () => undefined,
    reply: (content, opts = {}) => env.sock.sendMessage(pend.chat, typeof content === "string" ? { text: content, ...(opts.mentions && { mentions: opts.mentions }) } : content),
  },
});

// PIN diketik langsung di chat pribadi (tanpa perintah). `given` = PIN dari pesan biasa; .atmpin <PIN> tetap berfungsi.
export const hasPending = (env) => {
  const sn = env.user?.reg?.sn, pend = sn ? pending.get(sn) : null;
  return Boolean((pend && Date.now() - pend.at <= PENDING_MS) || (sn && isFresh(sn)));
};

export const submitPin = async (env, given) => {
  const { ctx, user } = env, p = ctx.pfx;
  const r = game.getRpg(user);
  const sn = user.reg?.sn;
  const pend = sn ? pending.get(sn) : null;
  if (sn && isFresh(sn) && !game.hasPin(r)) {
    const pin = given ?? ctx.args[0];
    if (!game.validPin(pin)) return ctx.reply("❌ PIN harus *4–6 angka*.");
    game.setPin(r, pin);
    fresh.delete(sn);
    db.save("users");
    return ctx.reply(`✅ PIN tersimpan. Ketik *${p}rekening* di grup untuk melihat kartumu.`);
  }
  if (!pend || Date.now() - pend.at > PENDING_MS) return ctx.reply(`Ketik *${p}rekening* di grup dulu, baru ketik PIN di sini.`);
  const wait = game.pinLockedMinutes(r);
  if (wait) return ctx.reply(`⛔ Terlalu banyak salah PIN. Coba lagi *${wait} menit* lagi.`);
  const pin = given ?? ctx.args[0];
  if (!pin) return ctx.reply("Ketik PIN-mu langsung di sini (4–6 digit angka).");
  if (!game.checkPin(r, pin)) {
    const left = game.pinFailed(r);
    db.save("users");
    return ctx.reply(left ? `❌ PIN salah. Sisa percobaan: *${left}*` : "⛔ PIN salah 5×. ATM terkunci *10 menit*.");
  }
  game.pinOk(r);
  game.openAtm(pend.sender);
  pending.delete(user.reg.sn);
  db.save("users");
  trackAtm(env, await ctx.reply("✅ PIN benar. ATM terbuka 10 menit."));
  const gain = game.accrue(r);
  db.save("users");
  const note = `✅ ATM terbuka 10 menit.\n${gain ? `Bunga masuk: +Rp${Number(gain).toLocaleString("id-ID")}` : `${p}deposit <jumlah|all> · ${p}tarik <jumlah|all> · ${p}transfer @tag <jumlah>`}`;
  await sendAtm(originEnv(env, pend), r, note, [pend.sender]);
};
