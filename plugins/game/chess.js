import { readable } from "../../lib/cards/cards.js";

import { apply, looksLikeMove, material, newGame, parseMove, statusOf, toSan } from "../../lib/games/chess.js";

import { renderBoard, textBoard } from "../../lib/games/chessboard.js";

import { config } from "../../lib/core/config.js";

import { IDLE_MS, PENDING_MS, chessStore } from "../../lib/games/chessgames.js";

import { db } from "../../lib/core/database.js";

import { botIdentities } from "../../lib/group/groups.js";

import { t } from "../../lib/i18n/i18n.js";

import { logger } from "../../lib/core/logger.js";

import { definePlugin } from "../../lib/core/plugins.js";

import * as rpg from "../../lib/rpg/rpg.js";

import { suitStore } from "../../lib/games/suit.js";

import { tr } from "../../lib/i18n/i18n.js";

import { bare, numberOf } from "../../lib/core/utils.js";

import { MIN_MOVES, tag, short, mentionsOf, say, tidy, arm, turnLine, statusLabel, sendBoard, record, finish, abandon, RESULT_TEXT, commit, playMove } from "./_shared.js";

const ACCEPT = /^(y|gas|yes|oke)$/;

const DECLINE = /^(n|gak|no|gamau)$/;

const nameFor = (id, fallback) => { const u = db.users[id]; return u?.reg?.name ?? u?.name ?? fallback ?? numberOf(id); };

const accept = async (env, g) => {
  const { ctx } = env;
  Object.assign(g.b, { id: ctx.senderId, pn: ctx.senderPn, lid: ctx.senderLid, name: nameFor(ctx.senderId, ctx.pushName) });
  clearTimeout(g.timer);
  const [white, black] = Math.random() < 0.5 ? [g.a, g.b] : [g.b, g.a];
  Object.assign(g, { state: "playing", white, black, st: newGame() });
  g.st.san = [];
  arm(g, IDLE_MS, abandon);
  await sendBoard(g, [t("chess.start", { w: tag(white), b: tag(black) }), "", turnLine(g)].join("\n"));
};

const decline = async (g) => {
  chessStore.remove(g);
  await say(g, t("chess.declined", { a: tag(g.a), b: tag(g.b) }));
};

const chess = definePlugin({
  name: "chess",
  ownHelp: true,
  aliases: ["catur", "ch"],
  category: "game",
  access: { group: true },
  description: "Play real chess against a tagged player (moves typed in chat, board card)",
  usage: "chess @tag  ·  chess resign|draw|board|abort|stats",
  async run(env) {
    const { ctx, sock } = env, p = ctx.pfx;
    const sub = (ctx.args[0] ?? "").toLowerCase();
    const mine = chessStore.ofPlayer(ctx);
    const here = mine && mine.chat === ctx.chatId && mine.state === "playing" ? mine : null;

    if (sub === "help") return ctx.reply(t("chess.help", { p, n: MIN_MOVES }));

    if (sub === "stats" || sub === "rekor") {
      const id = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
      const u = db.users[id], c = u?.chess ?? { win: 0, loss: 0, draw: 0 };
      return ctx.reply(t("chess.stats", { name: `@${numberOf(id)}`, w: c.win, d: c.draw, l: c.loss }), { mentions: [id] });
    }

    if (["abort", "cancel", "batal"].includes(sub)) {
      if (!mine) return ctx.reply(t("chess.noGame"));
      if (mine.state === "playing" && mine.st.san.length >= 2) return ctx.reply(t("chess.cantAbort", { p }));
      chessStore.remove(mine);
      return say(mine, t("chess.aborted"));
    }

    if (["resign", "surrender", "menyerah"].includes(sub)) {
      if (!here) return ctx.reply(t("chess.noGame"));
      const side = chessStore.sideOf(here, ctx), winner = side === "w" ? "b" : "w";
      const [loser, victor] = side === "w" ? [here.white, here.black] : [here.black, here.white];
      return finish(here, { winner, text: t("chess.resigned", { loser: tag(loser), winner: tag(victor) }), label: [t("chess.sResign"), "0xff7a8a"] });
    }

    if (sub === "draw" || sub === "remis") {
      if (!here) return ctx.reply(t("chess.noGame"));
      const side = chessStore.sideOf(here, ctx);
      if (here.drawOffer && here.drawOffer !== side) return finish(here, { text: t("chess.drawAgreed"), label: [t("chess.sDraw"), "0xffd566"] });
      if (here.drawOffer === side) return ctx.reply(t("chess.drawSent"));
      here.drawOffer = side;
      const [a, b] = side === "w" ? [here.white, here.black] : [here.black, here.white];
      return say(here, t("chess.drawOffer", { a: tag(a), b: tag(b), p }));
    }

    if (sub === "board" || sub === "show") {
      if (!here) return ctx.reply(t("chess.noGame"));
      if (Date.now() - (here.boardCmdAt ?? 0) < 15_000) return tidy(env, tr("⏳ Papan baru saja dikirim — tunggu sebentar.", "⏳ The board was just sent — wait a moment."), 4000);
      here.boardCmdAt = Date.now();
      return sendBoard(here, `${turnLine(here)}${here.st.san.length ? `\n${t("chess.last", { san: here.st.san.at(-1) })}` : ""}`, {});
    }

    // ".chess e4" / ".chess move e4" → langkah
    const moveText = sub === "move" ? ctx.args.slice(1).join(" ") : ctx.args.join(" ");
    const targetId = ctx.mentionedJid[0] ?? (ctx.args.length ? null : ctx.quotedSender);
    if (!targetId && (sub === "move" || looksLikeMove(ctx.args.join("")))) {
      if (!here) return ctx.reply(t("chess.noGame"));
      return playMove(env, here, moveText);
    }

    // tantang pemain
    // Perintah tidak jelas / kosong / salah ketik → tampilkan SEMUA perintah catur.
    if (!targetId) return ctx.reply(t("chess.unclear") + t("chess.help", { p, n: MIN_MOVES }));
    if ([ctx.senderId, ctx.senderPn, ctx.senderLid].filter(Boolean).map(bare).includes(bare(targetId))) return ctx.reply(t("chess.self"));
    if (botIdentities(sock).includes(bare(targetId))) return ctx.reply(t("chess.bot"));
    if (mine) return ctx.reply(t("chess.busy", { p }));
    if (chessStore.ofJid(targetId) || suitStore.ofJid(targetId)) return ctx.reply(t("chess.oppBusy"));

    const g = chessStore.create({
      chat: ctx.chatId, sock, prefix: p,
      a: { id: ctx.senderId, pn: ctx.senderPn, lid: ctx.senderLid, name: nameFor(ctx.senderId, ctx.pushName) },
      b: { id: targetId, name: nameFor(targetId) },
    });
    arm(g, PENDING_MS, abandon);
    await ctx.reply(t("chess.challenge", { a: tag(g.a), b: tag(g.b), sec: PENDING_MS / 1000 }), { mentions: mentionsOf(g) });
  },

  // Jawaban tantangan + langkah yang diketik biasa di chat.
  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd || !ctx.text || !ctx.isGroup) return;
    const text = ctx.text.trim();

    const pending = chessStore.pendingFor(ctx.chatId, ctx);
    if (pending) {
      const word = text.toLowerCase().replace(/[.!?\s]+$/g, "");
      if (ACCEPT.test(word)) return accept(env, pending);
      if (DECLINE.test(word)) return decline(pending);
      return;
    }
    const g = chessStore.playing(ctx.chatId, ctx);
    if (!g || !looksLikeMove(text) || g.st.turn !== chessStore.sideOf(g, ctx)) return;
    return playMove(env, g, text, { quiet: true });
  },
});

export default chess;
