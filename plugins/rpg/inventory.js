import { definePlugin } from "../../lib/core/plugins.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { sendInventory } from "../../lib/rpg/rpgui.js";

export default definePlugin({
  name: "inventory",
  aliases: ["inv", "tas", "bag"],
  category: "rpg",
  access: { group: true },
  description: "View your RPG bag (card)",
  usage: "inv [halaman]",
  async run(env) {
    const { ctx, user, db: store } = env;
    const r = getRpg(user);
    await sendInventory(env, r, Number(ctx.args[0]) || 1);
    store.save("users");
  },
});
