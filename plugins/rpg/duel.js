import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { nameOf, targetOf, wait } from "./_shared.js";

export default definePlugin({
  name: "duel",
  aliases: ["pvp", "tanding"],
  category: "rpg",
  access: { group: true },
  description: "Duel PvP dengan taruhan gold (jeda 5 menit)",
  usage: "duel @tag [taruhan]",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user), t = targetOf(ctx);
    if (!t) return ctx.reply(tl("rpg.social.1", { prefix: ctx.pfx }));
    const left = game.cooldownLeft(r, "duel", game.CD.duel);
    if (left) return ctx.reply(wait(left));
    const tr = game.getRpg(t.user), bet = game.parseAmount(ctx.args.find((a) => /^\d/.test(a)), Math.min(r.gold, tr.gold));
    const res = game.duel(r, tr, bet, nameOf(t.user, t.id));
    db.save("users");
    await sendResult(env, r, res, [t.id]);
  },
});
