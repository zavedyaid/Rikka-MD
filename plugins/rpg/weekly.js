import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { duration } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const weekly = definePlugin({
  name: "weekly",
  aliases: ["mingguan"],
  category: "rpg",
  access: { group: true },
  description: "Klaim hadiah mingguan (gold, berlian, peti emas)",
  usage: "weekly",
  async run(env) {
    const r = game.getRpg(env.user);
    const res = game.claimWeekly(r);
    if (!res) return env.ctx.reply(tl("rpg.reward.2", { v: duration(game.WEEK - (Date.now() - r.weekly)) }));
    env.db.save("users");
    await sendResult(env, r, res);
  },
});

export default weekly;
