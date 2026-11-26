import { t } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { choose } from "./_shared.js";

// Tombol pilihan di chat pribadi: .suitpick <id> <ronde> <batu|gunting|kertas>
export default definePlugin({
  name: "suitpick",
  category: "rpg",
  hidden: true,
  access: { private: true },
  description: "Pick rock / paper / scissors (sent automatically by the buttons)",
  usage: "suitpick <rock|scissors|paper>",
  async run(env) {
    const { ctx } = env, args = ctx.args;
    const choice = game.parseSuit(args.at(-1));
    if (!choice) return ctx.reply(t("sp.pickHint"));
    const gid = args.length > 1 && /^[0-9a-f]{4}$/i.test(args[0]) ? args[0] : null;
    const round = args.length > 2 ? Number(args[1]) || null : null;
    await choose(env, choice, { gid, round });
  },
});
