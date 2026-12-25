import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const daily = definePlugin({
  name: "daily",
  aliases: ["hadiah", "claim", "harian"],
  category: "rpg",
  access: { group: true },
  description: "Klaim hadiah harian (streak = hadiah makin besar)",
  usage: "daily",
  async run(env) {
    const r = game.getRpg(env.user);
    const res = game.claimDaily(r);
    if (!res) return env.ctx.reply(tl("rpg.reward.1"));
    env.db.save("users");
    await sendResult(env, r, res);
  },
});

export default daily;
