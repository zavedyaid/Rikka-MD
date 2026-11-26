import { db } from "../../lib/core/database.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { wait } from "./_shared.js";

export default definePlugin({
  name: "kerja",
  aliases: ["work", "bekerja"],
  category: "rpg",
  access: { group: true },
  description: "Bekerja untuk gaji gold + XP (jeda 20 menit)",
  usage: "kerja",
  async run(env) {
    const r = game.getRpg(env.user), left = game.cooldownLeft(r, "kerja", game.CD.kerja);
    if (left) return env.ctx.reply(wait(left));
    const res = game.work(r);
    db.save("users");
    await sendResult(env, r, res);
  },
});
