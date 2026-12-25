import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { nameOf, targetOf, wait } from "./_shared.js";

export default definePlugin({
  name: "rampok",
  aliases: ["rob", "curi"],
  category: "rpg",
  access: { group: true },
  description: "Rampok dompet pemain lain (uang di bank aman, jeda 1 jam)",
  usage: "rampok @tag",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user), t = targetOf(ctx);
    if (!t) return ctx.reply(tl("rpg.social.2", { prefix: ctx.pfx }));
    const left = game.cooldownLeft(r, "rampok", game.CD.rampok);
    if (left) return ctx.reply(wait(left));
    const tr = game.getRpg(t.user);
    if (tr.rp < 100_000) return ctx.reply(tl("rpg.social.3"));
    if (r.rp < 100_000) return ctx.reply(tl("rpg.social.4"));
    const awal = tr.rp, res = game.rob(r, tr, nameOf(t.user, t.id));
    if (tr.rp < awal) tr.korban = { pelaku: ctx.senderId, rp: awal - tr.rp, at: Date.now() }; // bahan untuk .lapor
    db.save("users");
    await sendResult(env, r, res, [t.id]);
  },
});
