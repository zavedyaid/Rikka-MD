import { db } from "../../lib/core/database.js";
import * as K from "../../lib/rpg/casino.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { rememberSock } from "../../lib/core/sched.js";
import { fmt, tr } from "../../lib/i18n/i18n.js";
import { numberOf, bare } from "../../lib/core/utils.js";
import { readable } from "../../lib/cards/cards.js";
import { apply, looksLikeMove, material, newGame, parseMove, statusOf, toSan } from "../../lib/games/chess.js";
import { renderBoard, textBoard } from "../../lib/games/chessboard.js";
import { config } from "../../lib/core/config.js";
import { IDLE_MS, PENDING_MS, chessStore } from "../../lib/games/chessgames.js";
import { botIdentities } from "../../lib/group/groups.js";
import { t } from "../../lib/i18n/i18n.js";
import { logger } from "../../lib/core/logger.js";
import { suitStore } from "../../lib/games/suit.js";

export const who = (ctx) => ctx.mentionedJid?.[0] ?? ctx.quotedSender ?? null;

export const nameOf = (env) => env.user.reg?.name ?? env.ctx.pushName ?? numberOf(env.ctx.senderId);

export const wallet = (r) => `💰 ${tr("Dompet", "Wallet")}: ${fmt(r.gold)} Gold`;

export const sign = (n) => (n > 0 ? `+${fmt(n)}` : fmt(n));

export const BET_ERR = {
  min: (e) => tr(`❌ Taruhan minimal ${fmt(e.min)} Gold.`, `❌ Minimum bet is ${fmt(e.min)} Gold.`),
  max: (e) => tr(`❌ Taruhan maksimal ${fmt(e.max)} Gold.`, `❌ Maximum bet is ${fmt(e.max)} Gold.`),
  gold: () => tr("💸 Gold di dompetmu tidak cukup. (Tarik dari bank: *.tarik*)", "💸 Not enough Gold in your wallet. (Withdraw from the bank: *.tarik*)"),
  closing: () => tr("⏳ Pot sedang diundi — tunggu putaran berikutnya.", "⏳ The pot is being drawn — wait for the next round."),
  full: () => tr(`👥 Pot penuh (${K.POT_MAX_PLAYERS} pemain).`, `👥 The pot is full (${K.POT_MAX_PLAYERS} players).`),
};

export const betErr = (e) => (BET_ERR[e.error] ?? (() => `❌ ${e.error}`)) (e);

export const takeBet = async (env, raw) => {
  const { ctx } = env, r = game.getRpg(env.user);
  const wait = K.throttle(ctx.senderId);
  if (wait) { await ctx.reply(tr("⏳ Pelan-pelan, tunggu sebentar.", "⏳ Easy there, wait a moment.")); return null; }
  const bet = K.parseBet(raw, r.gold);
  if (bet === null) { await ctx.reply(tr(`❓ Tulis jumlah taruhan: *${ctx.pfx}${ctx.command} <jumlah>* (contoh 500, 2k, 1jt, half, all)`, `❓ Enter a bet: *${ctx.pfx}${ctx.command} <amount>* (e.g. 500, 2k, 1m, half, all)`)); return null; }
  const chk = K.checkBet(r, bet);
  if (chk.error) { await ctx.reply(betErr(chk)); return null; }
  return { bet, r };
};

export const resultLine = (net, bet, mult) => (net > 0 ? tr(`✅ MENANG ${sign(net)} Gold${mult ? ` (×${mult})` : ""}`, `✅ WIN ${sign(net)} Gold${mult ? ` (×${mult})` : ""}`) : net === 0 ? tr("🤝 Seri — taruhan kembali", "🤝 Push — bet returned") : tr(`❌ KALAH -${fmt(bet)} Gold`, `❌ LOST -${fmt(bet)} Gold`));

export const settle = (env, r, bet, payout) => { r.gold += payout; return K.record(env.user, bet, payout); };

export const pending = K.state.duels;

export const DUEL_MS = 60_000;

export const DUEL_NAME = { dice: () => tr("Duel Dadu 🎲", "Dice Duel 🎲"), coin: () => tr("Duel Koin 🪙", "Coin Duel 🪙"), card: () => tr("Duel Kartu 🃏", "Card Duel 🃏") };

export const challenge = async (env, kind, targetId, rawBet) => {
  const { ctx, sock } = env, me = ctx.senderId;
  if (!ctx.isGroup) return ctx.reply(tr("🆚 Duel dimainkan di grup.", "🆚 Duels are played in groups."));
  if (targetId === me) return ctx.reply(tr("😅 Tidak bisa melawan diri sendiri.", "😅 You can't challenge yourself."));
  const t = await takeBet(env, rawBet); if (!t) return;
  const key = `${ctx.chatId}|${targetId}`, old = pending.get(key);
  if (old && old.until > Date.now()) return ctx.reply(tr("⏳ Lawanmu masih punya tantangan lain yang menunggu.", "⏳ Your opponent already has a pending challenge."));
  pending.set(key, { kind, from: me, fromName: nameOf(env), to: targetId, bet: t.bet, until: Date.now() + DUEL_MS, sock, chat: ctx.chatId });
  await ctx.reply(tr(
    `🆚 *${DUEL_NAME[kind]()}*\n@${numberOf(me)} menantang @${numberOf(targetId)}!\n💵 Taruhan: *${fmt(t.bet)}* Gold masing-masing · pemenang bawa ${fmt(K.duelPayout(t.bet))} (biaya ${K.FEE_PVP * 100}%)\n\nJawab dalam ${DUEL_MS / 1000} detik:\n✅ *y* / *gas* / *oke* · ❌ *n* / *gamau*`,
    `🆚 *${DUEL_NAME[kind]()}*\n@${numberOf(me)} challenges @${numberOf(targetId)}!\n💵 Bet: *${fmt(t.bet)}* Gold each · winner takes ${fmt(K.duelPayout(t.bet))} (${K.FEE_PVP * 100}% fee)\n\nAnswer within ${DUEL_MS / 1000}s:\n✅ *y* / *gas* / *oke* · ❌ *n* / *gamau*`,
  ), { mentions: [me, targetId] });
  void sock;
};

export const resolveDuel = async (env, ch) => {
  const { ctx } = env, a = db.users[ch.from], b = db.users[ch.to];
  if (!a || !b) return ctx.reply(tr("❌ Salah satu pemain belum terdaftar.", "❌ One of the players isn't registered."));
  const ra = game.getRpg(a), rb = game.getRpg(b);
  if (ra.gold < ch.bet || rb.gold < ch.bet) return ctx.reply(tr("💸 Gold di dompet salah satu pemain kurang — duel dibatalkan.", "💸 One player's wallet is short — duel cancelled."));
  ra.gold -= ch.bet; rb.gold -= ch.bet;
  let body, winner;
  if (ch.kind === "dice") { const d = K.duelRoll(); winner = d.winner; body = `🎲 @${numberOf(ch.from)}: ${K.DICE_FACE[d.a[0]]} ${K.DICE_FACE[d.a[1]]} = *${d.a[0] + d.a[1]}*\n🎲 @${numberOf(ch.to)}: ${K.DICE_FACE[d.b[0]]} ${K.DICE_FACE[d.b[1]]} = *${d.b[0] + d.b[1]}*`; }
  else if (ch.kind === "coin") { const c = K.duelCoin(); winner = c.winner; body = tr(`🪙 Koin dilempar… *${winner === 0 ? "kepala" : "ekor"}*! (@${numberOf(ch.from)} = kepala · @${numberOf(ch.to)} = ekor)`, `🪙 The coin spins… *${winner === 0 ? "heads" : "tails"}*! (@${numberOf(ch.from)} = heads · @${numberOf(ch.to)} = tails)`); }
  else { const c = K.duelCard(); winner = c.winner; body = `🃏 @${numberOf(ch.from)}: *${K.cardText(c.a)}*\n🃏 @${numberOf(ch.to)}: *${K.cardText(c.b)}*`; }
  const win = winner === 0 ? ch.from : ch.to, lose = winner === 0 ? ch.to : ch.from, prize = K.duelPayout(ch.bet);
  game.getRpg(db.users[win]).gold += prize;
  K.record(db.users[win], ch.bet, prize); K.record(db.users[lose], ch.bet, 0);
  await ctx.reply(`🆚 *${DUEL_NAME[ch.kind]()}* — ${fmt(ch.bet)} Gold\n${body}\n\n🏆 @${numberOf(win)} ${tr("menang", "wins")} *${fmt(prize)}* Gold!`, { mentions: [ch.from, ch.to] });
};

export const duelPassive = async (env) => {
  const { ctx } = env;
  if (ctx.fromMe || ctx.isCmd || !ctx.isGroup || !ctx.text || ctx.text.length > 10) return false;
  const key = `${ctx.chatId}|${ctx.senderId}`, ch = pending.get(key);
  if (!ch) return false;
  if (ch.until < Date.now()) { pending.delete(key); return false; }
  const w = ctx.text.trim().toLowerCase().replace(/[.!?\s]+$/g, "");
  if (/^(y|gas|yes|oke)$/.test(w)) { pending.delete(key); await resolveDuel(env, ch); return true; }
  if (/^(n|gak|no|gamau)$/.test(w)) { pending.delete(key); await ctx.reply(tr(`❌ @${numberOf(ch.to)} menolak duel dari @${numberOf(ch.from)}.`, `❌ @${numberOf(ch.to)} declined @${numberOf(ch.from)}'s duel.`), { mentions: [ch.to, ch.from] }); return true; }
  return false;
};


// Shared helpers from chess.js
export const MIN_MOVES = 10;

export const tag = (p) => `@${numberOf(p.id)}`;

export const short = (p) => readable(p.name, "Player") .slice(0, 16);

export const mentionsOf = (g) => (g.state === "pending" ? [g.a.id, g.b.id] : [g.white.id, g.black.id]);

export const say = (g, text, extra = {}) => g.sock.sendMessage(g.chat, { text, mentions: mentionsOf(g), ...extra }) .catch((err) => logger.warn(`Chess: failed to send (${err.message})`));

export const tidy = async (env, text, ms = 6000) => {
  const { ctx, sock } = env;
  const sent = await ctx.reply(text, { preview: {} }).catch(() => null);
  if (config.features?.chessCleanChat === false) return sent;
  const wipe = () => {
    if (ctx.raw?.key) sock.sendMessage(ctx.chatId, { delete: ctx.raw.key }).catch(() => {});
    if (sent?.key) sock.sendMessage(ctx.chatId, { delete: sent.key }).catch(() => {});
  };
  setTimeout(wipe, ms).unref?.();
  return sent;
};

export const arm = (g, ms, fn) => {
  clearTimeout(g.timer);
  g.timer = setTimeout(() => fn(g).catch((err) => logger.error(`Chess: ${err.stack ?? err.message}`)), ms);
  g.timer.unref?.();
};

export const turnLine = (g) => t(g.st.turn === "w" ? "chess.turnW" : "chess.turnB", { name: tag(g.st.turn === "w" ? g.white : g.black) });

export const statusLabel = (g, stat) =>
  stat.result === "checkmate" ? [t("chess.sMate"), "0x6fdc8c"] : stat.over ? [t("chess.sDraw"), "0xffd566"] : stat.check ? [t("chess.sCheck"), "0xff7a8a"] : [t(g.st.turn === "w" ? "chess.sWhite" : "chess.sBlack"), "0xffd566"];

export const sendBoard = async (g, caption, { stat, label, over = false } = {}) => {
  const state = stat ?? statusOf(g.st);
  const [statusText, statusColor] = label ?? statusLabel(g, state);
  Object.assign(g, { names: { w: short(g.white), b: short(g.black) }, statusText, over, version: (g.version ?? 0) + 1 });

  const mat = material(g.st);
  let image = null;
  try {
    image = await renderBoard(g.st, {
      names: { w: short(g.white), b: short(g.black) },
      sub: { w: mat.diff > 0 ? `+${mat.diff}` : "", b: mat.diff < 0 ? `+${-mat.diff}` : "" },
      headRight: t("chess.move", { n: g.st.full }),
      status: statusText, statusColor,
      lastSan: g.st.san.length ? t("chess.lastShort", { san: g.st.san.at(-1) }) : "",
      last: g.last, check: state.check, over,
    });
  } catch (err) {
    logger.warn(`Chess: board image failed (${err.message})`);
  }

  const tip = over ? "" : `\n\n♟️ ${t("chess.tip", { p: g.prefix })}`;
  const prev = g.boardKey;
  let sent = null;
  try {
    sent = image
      ? await g.sock.sendMessage(g.chat, { image, caption: `${caption}${tip}`, mentions: mentionsOf(g) })
      : await g.sock.sendMessage(g.chat, { text: `${caption}${tip}\n\n${t("chess.renderFail")}\n${textBoard(g.st)}`, mentions: mentionsOf(g) });
  } catch (err) {
    logger.warn(`Chess: failed to send board (${err.message})`);
  }
  g.boardKey = over || !sent?.key ? null : sent.key;
  if (prev && sent?.key) g.sock.sendMessage(g.chat, { delete: prev }).catch(() => {});
  return !!sent?.key;
};

export const record = (id, name, key) => {
  const u = db.user(id, name);
  u.chess ??= { win: 0, loss: 0, draw: 0 };
  u.chess[key]++;
  return u;
};

export const finish = async (g, { winner = null, text, label }) => {
  chessStore.remove(g);
  const win = winner ? (winner === "w" ? g.white : g.black) : null, lose = winner ? (winner === "w" ? g.black : g.white) : null;
  const lines = [text];

  const enough = g.st.san.length >= MIN_MOVES * 2;
  const recs = [];
  if (win) { recs.push([win, "win"], [lose, "loss"]); } else { recs.push([g.white, "draw"], [g.black, "draw"]); }
  for (const [p, key] of recs) {
    const u = record(p.id, p.name, key);
    if (enough && (key === "win" || key === "draw")) {
      const r = rpg.chessReward(rpg.getRpg(u), key === "win");
      lines.push(t("chess.reward", { name: tag(p), gold: r.gold, xp: r.xp }) + (r.item ? ` · 🎁 ${rpg.ITEMS[r.item].name}` : ""));
    }
  }
  if (!enough) lines.push(t("chess.noReward", { n: MIN_MOVES }));
  db.save("users");
  await sendBoard(g, lines.join("\n"), { label, over: true });
};

export const abandon = async (g) => {
  if (g.state === "pending") {
    chessStore.remove(g);
    return say(g, t("chess.timeout", { a: tag(g.a), b: tag(g.b) }));
  }
  chessStore.remove(g);
  return say(g, t("chess.abandoned", { a: tag(g.white), b: tag(g.black), min: IDLE_MS / 60_000 }));
};

export const RESULT_TEXT = { stalemate: "chess.stalemate", fifty: "chess.fifty", material: "chess.material", repetition: "chess.repetition" };

export const commit = async (g, side, input) => {
  if (g.st.turn !== side) return { error: t("chess.notTurn") };
  const parsed = parseMove(g.st, input);
  if (!parsed.move) return { error: t(parsed.error === "ambiguous" ? "chess.ambiguous" : "chess.illegal", { move: String(input).trim().slice(0, 20) }) };

  const move = parsed.move, san = toSan(g.st, move);
  const next = apply(g.st, move);
  next.san = [...g.st.san, san];
  g.st = next; g.last = move; g.drawOffer = null;
  arm(g, IDLE_MS, abandon);

  const stat = statusOf(g.st);
  if (stat.result === "checkmate") {
    const winner = stat.winner, who = winner === "w" ? g.white : g.black;
    await finish(g, { winner, text: t("chess.mate", { winner: tag(who), san }), label: [t("chess.sMate"), "0x6fdc8c"] });
  } else if (stat.over) {
    await finish(g, { text: t(RESULT_TEXT[stat.result]), label: [t("chess.sDraw"), "0xffd566"] });
  } else {
    await sendBoard(g, `${turnLine(g)}\n${t("chess.last", { san })}`, { stat });
  }
  return {};
};

export const playMove = async (env, g, input, { quiet = false } = {}) => {
  const { ctx, sock } = env, side = chessStore.sideOf(g, ctx);
  if (g.st.turn !== side) return quiet ? undefined : tidy(env, t("chess.notTurn"));
  const out = await commit(g, side, input);
  if (out.error) return tidy(env, out.error);
  // Anti-spam: pesan langkah pemain dihapus (perlu bot admin) supaya chat tidak penuh; matikan: features.chessCleanChat = false
  if (config.features?.chessCleanChat !== false && ctx.raw?.key) sock.sendMessage(ctx.chatId, { delete: ctx.raw.key }).catch(() => {});
};
