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

const move = definePlugin({
  name: "move",
  ownHelp: true,
  aliases: ["mv", "langkah"],
  category: "game",
  hidden: true,
  access: { group: true },
  description: "Play a chess move (same as typing it in chat)",
  usage: "move <e4|Nf3|O-O|e2e4>",
  async run(env) {
    const { ctx } = env, g = chessStore.playing(ctx.chatId, ctx);
    if (!g) return ctx.reply(t("chess.noGame"));
    if (!ctx.args.length) return ctx.reply(t("chess.unclear") + t("chess.help", { p: ctx.pfx, n: MIN_MOVES }));
    return playMove(env, g, ctx.args.join(" "));
  },
});

export default move;
