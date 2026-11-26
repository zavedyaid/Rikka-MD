import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendShop } from "../../lib/rpg/rpgui.js";

export default definePlugin({
  name: "toko",
  aliases: ["shop", "store"],
  category: "rpg",
  access: { group: true },
  description: "Lihat toko (kartu)",
  usage: "toko [halaman]",
  async run(env) { await sendShop(env, game.getRpg(env.user), Number(env.ctx.args[0]) || 1); },
});
