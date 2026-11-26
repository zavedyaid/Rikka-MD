import { db } from "../../lib/core/database.js";
import { t } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { nameOf, targetOf, wait } from "./_shared.js";

export default definePlugin({
  name: "balap",
  aliases: ["race", "balapan"],
  category: "rpg",
  access: { group: true },
  description: "Motorbike race against another player with a Gold bet (5 min cooldown)",
  usage: "balap @tag [taruhan]",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user), tg = targetOf(ctx);
    if (!tg) return ctx.reply(t("race.noTarget", { p: ctx.pfx }));
    const left = game.cooldownLeft(r, "balap", game.CD.balap);
    if (left) return ctx.reply(wait(left));
    const tr = game.getRpg(tg.user), bet = game.parseAmount(ctx.args.find((a) => /^\d/.test(a)), Math.min(r.gold, tr.gold));
    const res = game.race(r, tr, bet, nameOf(tg.user, tg.id));
    db.save("users");
    await sendResult(env, r, res, [tg.id]);
  },
});
