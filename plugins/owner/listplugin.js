import { definePlugin } from "../../lib/core/plugins.js";
import { truncate } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { ROOT, rel, walk } from "./_shared.js";

export default definePlugin({
  name: "listplugin",
  aliases: ["lp", "plugins"],
  category: "owner",
  description: "Daftar file plugin",
  usage: "listplugin [kategori]",
  access: { owner: true },
  async run({ ctx }) {
    const only = ctx.args[0]?.toLowerCase();
    const byDir = new Map();
    for (const file of walk(ROOT)) {
      const [dir, ...rest] = rel(file).split("/");
      if (only && dir.toLowerCase() !== only) continue;
      if (!byDir.has(dir)) byDir.set(dir, []);
      byDir.get(dir).push(rest.join("/").replace(/\.js$/, ""));
    }
    if (!byDir.size) return ctx.reply(tl("own.plugin.19"));

    const lines = [...byDir].sort(([a], [b]) => a.localeCompare(b)).map(([dir, names]) => `📁 *${dir}* (${names.length})\n${names.sort().join(", ")}`);
    await ctx.reply(truncate(lines.join("\n\n"), 3500), { preview: {} });
  },
});
