import { hasPending, submitPin } from "../../lib/rpg/atmflow.js";
import { definePlugin } from "../../lib/core/plugins.js";

export default definePlugin({
  name: "atmpin",
  aliases: ["kodepin"],
  category: "rpg",
  hidden: true,
  access: { private: true },
  description: "Masukkan PIN ATM (opsional — PIN cukup diketik langsung di chat pribadi)",
  usage: "atmpin <PIN>",
  run: (env) => submitPin(env),
  async passive(env) {
    const { ctx } = env;
    if (ctx.isGroup || ctx.fromMe || ctx.isCmd || !/^\d{4,6}$/.test((ctx.text ?? "").trim())) return;
    if (!hasPending(env)) return;
    return submitPin(env, ctx.text.trim());
  },
});
