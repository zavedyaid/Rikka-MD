// Helper bersama untuk perintah-perintah hasil pemecahan file multi-command
// (shop.js, social.js, suitpvp.js, use.js, adventure, bank, clan). Loader melewati file berawalan underscore.
import * as C from "../../lib/rpg/clan.js";
import { BANKS, cariBank } from "../../lib/rpg/bank.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { announce } from "../../lib/core/sched.js";
import { tr } from "../../lib/i18n/i18n.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { db } from "../../lib/core/database.js";
import { sendInteractive } from "../../lib/messaging/interactive.js";
import { logger } from "../../lib/core/logger.js";
import { t } from "../../lib/i18n/i18n.js";
import { editPayload } from "../../lib/messaging/linkpreview.js";
import * as game from "../../lib/rpg/rpg.js";
import { kirimPinBaru, requestAtm } from "../../lib/rpg/atmflow.js";
import { sisaPenjara, teksPenjara } from "../../lib/rpg/penjara.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { MAX_ROUNDS, PENDING_MS, PICK_MS, suitStore } from "../../lib/games/suit.js";
import { duration, numberOf, sleep } from "../../lib/core/utils.js";

/* ── shop ────────────────────────────────────────────────────────────────── */
export const fmt = (n) => Number(n).toLocaleString("id-ID");
export const amount = (text, max) => (/^(all|semua)$/i.test(text ?? "") ? max : Math.max(1, Math.floor(Number(text)) || 1));

/* ── social ──────────────────────────────────────────────────────────────── */
export const wait = (ms) => `⏳ Tunggu *${duration(ms)}* lagi.`;
export const targetOf = (ctx) => {
  const id = ctx.mentionedJid[0] ?? ctx.quotedSender;
  return id && id !== ctx.senderId && db.users[id]?.rpg ? { id, user: db.users[id] } : null;
};
export const nameOf = (u, id) => u.reg?.name ?? u.name ?? id.split("@")[0];

/* ── suitpvp ─────────────────────────────────────────────────────────────── */
export const ACCEPT = /^(y|gas|yes|oke)$/;
export const DECLINE = /^(n|gak|no|gamau)$/;
export const tag = (p) => `@${numberOf(p.id)}`;
export const nameFor = (id, fallback) => { const u = db.users[id]; return u?.reg?.name ?? u?.name ?? fallback ?? numberOf(id); };
export const sideName = (side) => (side === "a" ? "b" : "a");
export const mentionsOf = (g) => [g.a.id, g.b.id];
export const betText = (g) => (g.bet ? t("sp.bet", { n: fmt(g.bet) }) : t("sp.noBet"));
export const pickText = (key) => `${game.SUIT[key].icon} *${game.SUIT[key].name}*`;

export const say = (g, text, extra = {}) => g.sock.sendMessage(g.chat, { text, mentions: mentionsOf(g), ...extra }).catch((err) => logger.warn(`Suit PvP: failed to send to the group (${err.message})`));
export const dm = (g, side, text) => g.sock.sendMessage(g[side].pn ?? g[side].id, { text }).catch(() => {});
export const arm = (g, ms, fn) => {
  clearTimeout(g.timer);
  g.timer = setTimeout(() => fn(g).catch((err) => logger.error(`Suit PvP: ${err.stack ?? err.message}`)), ms);
  g.timer.unref?.();
};

// Lingkungan "seolah-olah" pesan datang dari grup oleh pemenang — supaya kartu hasil terkirim ke grup (bukan ke chat pribadi).
export const groupEnv = (env, g, who) => ({
  ...env,
  user: db.user(who.id, who.name),
  ctx: {
    ...env.ctx,
    chatId: g.chat,
    senderId: who.id,
    isGroup: true,
    quote: async () => undefined,
    reply: (content, opts = {}) => g.sock.sendMessage(g.chat, typeof content === "string" ? { text: content, ...(opts.mentions && { mentions: opts.mentions }) } : content),
  },
});

/* ── alur suitpvp ────────────────────────────────────────────────────────── */
const ask = (g, side) => {
  const foe = g[sideName(side)];
  const text = t("sp.ask", { r: g.round, max: MAX_ROUNDS, name: foe.name, bet: betText(g), sec: PICK_MS / 1000 });
  const buttons = Object.entries(game.SUIT).map(([key, s]) => ({ type: "quick", text: `${s.icon} ${s.name}`, id: `${g.prefix}suitpick ${g.id} ${g.round} ${key}` }));
  return sendInteractive(g.sock, g[side].pn ?? g[side].id, { text, buttons, offer: false });
};

export const startRound = async (g) => {
  g.state = "picking";
  g.picks = { a: null, b: null };
  arm(g, PICK_MS, expirePick);
  const sent = await Promise.allSettled(["a", "b"].map((side) => ask(g, side)));
  const failed = ["a", "b"].filter((_, i) => sent[i].status === "rejected");
  if (failed.length) {
    suitStore.remove(g);
    await say(g, t("sp.dmFail", { who: failed.map((s) => tag(g[s])).join(" & "), p: g.prefix }));
  }
};

export const expirePending = async (g) => {
  if (g.state !== "pending") return;
  suitStore.remove(g);
  await say(g, t("sp.expPending", { a: tag(g.a), b: tag(g.b) }));
};

export const expirePick = async (g) => {
  if (g.state !== "picking") return;
  const waiting = ["a", "b"].filter((s) => !g.picks[s]);
  suitStore.remove(g);
  await say(g, t("sp.expPick", { who: waiting.map((s) => tag(g[s])).join(" & ") }));
};

export const accept = async (env, g) => {
  const { ctx } = env;
  Object.assign(g.b, { id: ctx.senderId, pn: ctx.senderPn, lid: ctx.senderLid, name: nameFor(ctx.senderId, ctx.pushName) });
  g.state = "picking";
  clearTimeout(g.timer);
  await say(g, t("sp.accepted", { a: tag(g.a), b: tag(g.b), bet: betText(g) }));
  await startRound(g);
};

export const decline = async (env, g) => {
  suitStore.remove(g);
  await say(g, t("sp.declined", { a: tag(g.a), b: tag(g.b) }));
};

export const reveal = async (env, g) => {
  g.state = "reveal";
  clearTimeout(g.timer);
  const head = (n) => t("sp.reveal", { n });
  const first = await say(g, head(3));
  const key = first?.key;
  for (const n of [2, 1]) {
    await sleep(1000);
    if (key) await g.sock.sendMessage(g.chat, editPayload(key, head(n), { mentions: mentionsOf(g) })).catch(() => {});
  }
  await sleep(1000);

  const { a: pa, b: pb } = g.picks, S = game.SUIT, result = game.suitWinner(pa, pb);
  const recap = (side, line) => dm(g, side, t("sp.recap", { x: `${S[g.picks[side]].icon} ${S[g.picks[side]].name}`, y: `${S[g.picks[sideName(side)]].icon} ${S[g.picks[sideName(side)]].name}`, line }));
  const edit = (text) => (key ? g.sock.sendMessage(g.chat, editPayload(key, text, { mentions: mentionsOf(g) })).catch(() => {}) : say(g, text));

  // Seri → ulang (maks 3 ronde).
  if (result === 0) {
    if (g.round < MAX_ROUNDS) {
      await edit(t("sp.drawGroup", { pick: `${S[pa].icon} ${S[pa].name}`, r: g.round + 1, max: MAX_ROUNDS }));
      await Promise.all([recap("a", t("sp.drawAgain")), recap("b", t("sp.drawAgain"))]);
      g.round++;
      return startRound(g);
    }
    for (const side of ["a", "b"]) { game.getRpg(db.user(g[side].id, g[side].name)).pvp.suitDraw++; }
    db.save("users");
    suitStore.remove(g);
    await edit(t("sp.drawFinal", { max: MAX_ROUNDS, a: tag(g.a), b: tag(g.b) }));
    await Promise.all([recap("a", t("sp.drawTotal")), recap("b", t("sp.drawTotal"))]);
    return;
  }

  const ws = result === 1 ? "a" : "b", ls = sideName(ws), wp = g[ws], lp = g[ls];
  const wr = game.getRpg(db.user(wp.id, wp.name)), lr = game.getRpg(db.user(lp.id, lp.name));
  const settle = game.suitSettle(wr, lr, g.bet);
  db.save("users");
  suitStore.remove(g);

  await edit(t("sp.congrats", { w: tag(wp), x: `${S[g.picks[ws]].icon} ${S[g.picks[ws]].name}`, y: `${S[g.picks[ls]].icon} ${S[g.picks[ls]].name}` }));
  await sendResult(groupEnv(env, g, wp), wr, {
    title: t("sp.cardTitle"),
    subtitle: t("sp.cardSub", { w: wp.name, l: lp.name }),
    badge: t("sp.cardBadge"),
    accent: "0xffd566",
    rows: [{ icon: "sword", text: t("sp.cardRow", { x: S[g.picks[ws]].name, y: S[g.picks[ls]].name }), sub: t("sp.cardRowSub", { w: wp.name, l: lp.name, r: g.round }) }, ...settle.winRows],
    ok: true,
  }, [lp.id]);
  await Promise.all([
    recap(ws, t("sp.winLine", { stake: settle.stake ? t("sp.stakeWin", { n: fmt(settle.stake) }) : "", bonus: fmt(settle.bonus) })),
    recap(ls, t("sp.loseLine", { stake: settle.stake ? t("sp.stakeLose", { n: fmt(settle.stake) }) : "" })),
  ]);
};

// Dipanggil dari tombol / ketikan di chat pribadi.
export const choose = async (env, choice, { gid, round } = {}) => {
  const { ctx } = env;
  const g = gid ? suitStore.get(gid) : suitStore.ofPlayer(ctx);
  if (!g) return ctx.reply(t("sp.noGame"));
  const side = suitStore.side(g, ctx);
  if (!side) return ctx.reply(t("sp.notYours"));
  if (g.state !== "picking") return ctx.reply(t("sp.notTime"));
  if (round && round !== g.round) return ctx.reply(t("sp.oldButton"));
  const S = game.SUIT;
  if (g.picks[side]) return ctx.reply(t("sp.locked", { pick: pickText(g.picks[side]) }));

  g.picks[side] = choice;
  const other = sideName(side);
  await ctx.reply(t("sp.chosen", { pick: pickText(choice), wait: g.picks[other] ? t("sp.waitGroup") : t("sp.waitOpp") }));
  await say(g, t("sp.chosenGroup", { name: g[side].name, wait: g.picks[other] ? "" : t("sp.waitShort") }));
  if (g.picks.a && g.picks.b) await reveal(env, g);
};

/* ── adventure ───────────────────────────────────────────────────────────── */
// Pembuat perintah aksi: cek stamina/HP → jalankan → kartu hasil.
export const action = (spec) =>
  definePlugin({
    category: "rpg",
    access: { group: true },
    async run(env) {
      const { ctx, user, db } = env;
      const r = game.getRpg(user);
      if (r.lvl < (spec.minLevel ?? 1)) return ctx.reply(`🔒 ${spec.name} butuh level *${spec.minLevel}* (levelmu ${r.lvl}).`);
      const stop = game.preflight(r, spec.cost, spec.hp);
      if (stop) return ctx.reply(stop);
      const res = spec.play(r);
      db.save("users");
      await sendResult(env, r, res);
    },
    ...spec.meta,
  });

/* ── bank ────────────────────────────────────────────────────────────────── */
// Buka rekening (otomatis) + masukkan bunga yang tertunda.
export const openBank = (env) => {
  const r = game.getRpg(env.user);
  return { r, gain: game.accrue(r) };
};
export const interestNote = (gain) => (gain ? `Bunga masuk: +Rp${fmt(gain)}` : "");
export const norm = (text) => String(text ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();

/*
 * Alur ATM: buka rekening → PIN dikirim ke chat pribadi. Saat deposit / tarik / transfer, bot minta PIN di pribadi,
 * lalu ATM terbuka 10 menit.
 */
export const needAtm = (env, r) => {
  const p = env.ctx.pfx;
  if (game.hasAtm(r)) return false;
  env.ctx.reply(`🏦 Kamu belum punya *rekening*.\n1. Buat KK lalu KTP: *${p}dukcapil*\n2. Pilih bank: *${p}rekening daftar*\n3. Buka: *${p}rekening buka bri*`);
  return true;
};
export const needOpen = (env, r) => {
  const { ctx } = env, p = ctx.pfx;
  if (sisaPenjara(r)) { ctx.reply(teksPenjara(r, p)); return true; }
  if (needAtm(env, r)) return true;
  if (game.atmIsOpen(ctx.senderId)) return false;
  const buka = game.hasPin(r)
    ? requestAtm(env, r)
    : kirimPinBaru(env, r).then((ok) => ctx.reply(ok ? "📩 PIN ATM sudah dikirim ke chat pribadi. Ulangi perintahmu untuk membuka ATM." : "❌ Chat bot di pribadi dulu, lalu ulangi."));
  buka.catch((err) => logger.warn(`ATM: ${err.message}`));
  return true;
};

// ".deposit 500 bca" → pindah dulu ke rekening BCA. false = bank disebut tapi belum punya rekeningnya.
export const pilihBank = (env, r) => {
  const id = env.ctx.args.slice(1).map(cariBank).find(Boolean);
  if (!id) return true;
  if (!r.accounts[id]) {
    env.ctx.reply(`Kamu belum punya rekening ${BANKS[id].name}. Buka: *${env.ctx.pfx}rekening buka ${id}*`);
    return false;
  }
  r.activeBank = id;
  return true;
};

/* ── clan / war ──────────────────────────────────────────────────────────── */
export const tagJid = (jid) => `@${numberOf(jid)}`;
export const rpgOf = (env) => game.getRpg(env.user);
export const mins = (ms) => `${Math.max(1, Math.ceil(ms / 60_000))} ${tr("mnt", "min")}`;
export const hours = (ms) => (ms >= 3_600_000 ? `${Math.floor(ms / 3_600_000)}${tr("j", "h")} ${Math.floor((ms % 3_600_000) / 60_000)}m` : mins(ms));

export const ERR = {
  inClan: () => tr("⚠️ Kamu sudah punya klan / pemain itu sudah di klan.", "⚠️ You (or they) are already in a clan."),
  noClan: (a, b) => { const p = typeof a === "string" ? a : b; return tr(`⚠️ Kamu belum punya klan. Buat: *${p}clan create <nama>* atau gabung: *${p}clan list*`, `⚠️ You have no clan. Create: *${p}clan create <name>* or join: *${p}clan list*`); },
  badName: () => tr("❌ Nama klan 3–16 karakter (huruf/angka/spasi).", "❌ Clan name must be 3–16 chars (letters/numbers/spaces)."),
  taken: () => tr("❌ Nama klan sudah dipakai.", "❌ That clan name is taken."),
  level: (e) => tr(`❌ Butuh level ${e.need} untuk membuat klan.`, `❌ You need level ${e.need} to create a clan.`),
  rp: (e) => (e.need ? tr(`❌ Butuh Rp${fmt(e.need)} di dompet.`, `❌ You need Rp${fmt(e.need)} in your wallet.`) : tr("❌ Rp di dompetmu kurang.", "❌ Not enough Rp in your wallet.")),
  full: () => tr("❌ Klan sudah penuh. Upgrade level klan untuk menambah kapasitas.", "❌ The clan is full. Upgrade the clan level for more slots."),
  closed: () => tr("🔒 Klan ini tertutup — butuh undangan.", "🔒 This clan is invite-only."),
  perm: () => tr("🚫 Hanya leader/officer yang bisa melakukan ini.", "🚫 Only the leader/officers can do this."),
  leaderOnly: () => tr("🚫 Hanya leader klan.", "🚫 Leader only."),
  leaderLeave: (_, p) => tr(`👑 Leader tidak bisa keluar. *${p}clan transfer @tag* dulu atau *${p}clan disband yes*.`, `👑 The leader can't leave. *${p}clan transfer @tag* first or *${p}clan disband yes*.`),
  inWar: () => tr("⚔️ Tidak bisa saat klan sedang war.", "⚔️ Not possible while the clan is at war."),
  targetInWar: () => tr("⚔️ Klan lawan sedang war.", "⚔️ The target clan is at war."),
  notMember: () => tr("❌ Dia bukan anggota klanmu.", "❌ They aren't in your clan."),
  self: () => tr("😅 Tidak bisa pada diri sendiri.", "😅 Can't do that to yourself."),
  rank: () => tr("🚫 Pangkatmu tidak cukup.", "🚫 Your rank isn't high enough."),
  maxOfficers: () => tr(`❌ Officer maksimal ${C.CFG.maxOfficers}.`, `❌ Max ${C.CFG.maxOfficers} officers.`),
  targetInClan: () => tr("⚠️ Dia sudah punya klan.", "⚠️ They already have a clan."),
  min: (e) => tr(`❌ Donasi minimal Rp${fmt(e.min)}.`, `❌ Minimum donation is Rp${fmt(e.min)}.`),
  max: () => tr("🏆 Klan sudah level maksimal.", "🏆 The clan is at max level."),
  treasury: (e) => tr(`❌ Kas klan kurang — butuh Rp${fmt(e.cost)}.`, `❌ Not enough in the treasury — need Rp${fmt(e.cost)}.`),
  done: () => tr("✅ Check-in hari ini sudah diambil. Besok lagi!", "✅ You've already checked in today. Come back tomorrow!"),
  tooSmall: (e) => tr(`❌ Kedua klan minimal ${e.min} anggota untuk war.`, `❌ Both clans need at least ${e.min} members for a war.`),
  self2: () => tr("😅 Tidak bisa menantang klan sendiri.", "😅 You can't challenge your own clan."),
  none: () => tr("❌ Tidak ada tantangan war yang menunggu.", "❌ No pending war challenge."),
  gone: () => tr("❌ Tantangan sudah tidak berlaku.", "❌ The challenge is no longer valid."),
};
export const err = (e, p) => (ERR[e.error] ?? (() => `❌ ${e.error}`))(e, p);

export const notify = (sock, clan, text, mentions = []) => announce([clan.chat], text, mentions);

export const rosterText = (war, clanId, { viewer } = {}) => {
  const foe = war.a === clanId ? war.b : war.a;
  const lines = [`🎯 *${C.table()[foe]?.name ?? foe}* — ${tr("pilih target", "pick a target")}:`];
  war.rosters[foe].forEach((d, i) => lines.push(`${i + 1}. ${d.name} · ⚡${d.power} · ${"⭐".repeat(d.stars) || "☆"}${d.stars === 3 ? " ✅" : ""}`));
  void viewer;
  return lines.join("\n");
};

export const warStatus = (war, clanId, jid) => {
  const A = C.table()[war.a], B = C.table()[war.b], mine = war.rosters[clanId].find((m) => m.jid === jid);
  const lines = [
    `⚔️ *${A?.name}*  ⭐${C.stars(war, war.a)}  vs  ⭐${C.stars(war, war.b)}  *${B?.name}*`,
    `⏳ ${tr("Sisa waktu", "Time left")}: ${hours(Math.max(0, war.end - Date.now()))}`,
  ];
  if (mine) lines.push(`🗡️ ${tr("Seranganmu", "Your attacks")}: ${C.CFG.warAttacks - mine.att}/${C.CFG.warAttacks}${mine.last + C.CFG.warAttackCd > Date.now() ? ` · ${tr("jeda", "cooldown")} ${mins(mine.last + C.CFG.warAttackCd - Date.now())}` : ""}`);
  else lines.push(tr("ℹ️ Kamu tidak termasuk roster war ini (hanya anggota terkuat saat war dimulai).", "ℹ️ You're not on this war's roster (only the strongest members at the start)."));
  lines.push("", rosterText(war, clanId));
  if (war.log.length) lines.push("", ...war.log.slice(0, 4).map((l) => `› ${l.by} → ${l.foe}: ${"⭐".repeat(l.stars) || "💥"}`));
  return lines.join("\n");
};

export const warStatusFor = (env, clan) => {
  const war = C.warOf(clan);
  if (!war) return tr(`⚔️ Klan *${clan.name}* tidak sedang war.\nTantang: *${env.ctx.pfx}clan war <nama klan>* atau *${env.ctx.pfx}clan war search*`, `⚔️ *${clan.name}* isn't at war.\nChallenge: *${env.ctx.pfx}clan war <clan name>* or *${env.ctx.pfx}clan war search*`);
  return warStatus(war, clan.id, env.ctx.senderId);
};

export const announceWarStart = async (env, war) => {
  const A = C.table()[war.a], B = C.table()[war.b], p = env.ctx.pfx;
  const text = tr(
    `⚔️ *WAR KLAN DIMULAI!*\n🏰 *${A.name}* vs *${B.name}*\n👥 ${war.rosters[war.a].length} vs ${war.rosters[war.b].length} pemain · ⏳ ${hours(war.end - Date.now())}\n\nTiap anggota roster ${C.CFG.warAttacks}× serang: *${p}war attack <no musuh>*\nLihat target: *${p}war*`,
    `⚔️ *CLAN WAR STARTED!*\n🏰 *${A.name}* vs *${B.name}*\n👥 ${war.rosters[war.a].length} vs ${war.rosters[war.b].length} players · ⏳ ${hours(war.end - Date.now())}\n\nEach roster member has ${C.CFG.warAttacks} attacks: *${p}war attack <enemy no>*\nSee targets: *${p}war*`,
  );
  await announce([A.chat, B.chat, env.ctx.chatId], text);
};

/* ── use / open ──────────────────────────────────────────────────────────── */
export const CAP = 10;
export const CRATE_IDS = ["petikayu", "petiemas", "petidiamond"];
export const owned = (r) => CRATE_IDS.filter((id) => game.count(r, id) > 0);
export const ownedLine = (r) => owned(r).map((id) => `${game.ITEMS[id].name} _(${id})_ ×${game.count(r, id)}`).join(", ") || "-";
export const openCrates = async (env, r, id, want) => {
  const have = game.count(r, id);
  if (have <= 0) return env.ctx.reply(tr(`📦 Kamu tidak punya *${game.ITEMS[id].name}*.`, `📦 You don't have a *${game.ITEMS[id].name}*.`));
  const n = Math.min(want === "all" ? have : Math.max(1, Math.floor(Number(want)) || 1), have, CAP);
  const outs = [];
  for (let i = 0; i < n; i++) { game.takeItem(r, id, 1); outs.push(game.openCrate(r, id)); }
  env.db.save("users");
  await sendResult(env, r, { title: t("rpg2.reward.1"), subtitle: `${game.ITEMS[id].name} x${n}`, badge: "TERBUKA", accent: "0xffd566", rows: game.crateRows(outs), ok: true });
};

/* ── ojol / gocar / gofood (dipakai file driver hasil pemecahan ojol.js) ──── */
export const driver = (kind, meta) =>
  definePlugin({
    ...meta,
    category: "rpg",
    access: { group: true },
    async run(env) {
      const { ctx, user, db } = env;
      const r = game.getRpg(user), spec = game.TRIPS[kind];
      const left = game.cooldownLeft(r, kind, game.CD[kind]);
      if (left) return ctx.reply(wait(left));
      if (r.stamina < spec.cost) return ctx.reply(tr(`😴 Stamina kurang. Butuh ${spec.cost} stamina (punya ${r.stamina}).`, `😴 Not enough stamina. Needs ${spec.cost} stamina (you have ${r.stamina}).`));
      if (r.lvl < spec.minLv) return ctx.reply(tr(`🔒 Butuh level ${spec.minLv}+.`, `🔒 Requires level ${spec.minLv}+.`));
      const res = game.trip(r, kind);
      db.save("users");
      await sendResult(env, r, res);
    },
  });
