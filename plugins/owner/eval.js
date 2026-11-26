import util from "node:util";
import sharp from "sharp"
import { createRequire } from "node:module";
import { definePlugin } from "../../lib/core/plugins.js";
import { truncate } from "../../lib/core/utils.js";

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const require = createRequire(import.meta.url);

export default definePlugin({
  name: "eval",
  aliases: ["ev", ">"],
  category: "owner",
  description: "Jalankan kode JavaScript",
  usage: "eval <kode>",
  access: { owner: true },
  async run(env) {
    const { ctx } = env;
    if (!ctx.argsStr) return ctx.reply("❌ Masukkan kode.");

    const body = /\breturn\b|\n|;/.test(ctx.argsStr) ? ctx.argsStr : `return (${ctx.argsStr})`;
    const scope = { ...env, env, require };

    try {
      let result = await new AsyncFunction(...Object.keys(scope), body)(...Object.values(scope));
      if (typeof result !== "string") result = util.inspect(result, { depth: 3 });
      await ctx.reply(`\`\`\`\n${truncate(result)}\n\`\`\``);
    } catch (err) {
      await ctx.reply(`❌ ${err.message}`);
    }
  },
});
