import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const crate = definePlugin({
  name: "peti",
  aliases: ["crate", "bukapeti"],
  category: "rpg",
  access: { group: true },
  description: "Buka peti dari tasmu",
  usage: "peti <petikayu|petiemas|petidiamond> [jumlah]",
  async run(env) {
    const { ctx, user } = env;
    const r = game.getRpg(user);
    const id = game.findItem(ctx.args[0] ?? "");
    if (!id || !game.isCrate(id)) return ctx.reply(tl("rpg.reward.3", { prefix: ctx.pfx, v: ["petikayu", "petiemas", "petidiamond"].filter((x) => game.count(r, x)).map((x) => `${x} x${game.count(r, x)}`).join(", ") || "-" }));
    const n = Math.min(Math.max(1, Number(ctx.args[1]) || 1), 10);
    if (game.count(r, id) < n) return ctx.reply(tl("rpg.reward.4", { v: game.ITEMS[id].name, v1: game.count(r, id) }));
    const outs = [];
    for (let i = 0; i < n; i++) { game.takeItem(r, id, 1); outs.push(game.openCrate(r, id)); }
    env.db.save("users");
    const rows = game.crateRows(outs);
    await sendResult(env, r, { title: tl("rpg2.reward.1"), subtitle: `${game.ITEMS[id].name} x${n}`, badge: "TERBUKA", accent: "0xffd566", rows, ok: true });
  },
});

export default crate;
