import fs from "node:fs";
import path from "node:path";
import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { SELF, backup, locate, parseRef, rel } from "./_shared.js";

export default definePlugin({
  name: "delplugin",
  aliases: ["dp", "rmplugin"],
  category: "owner",
  description: "Hapus plugin (dicadangkan dulu)",
  usage: "delplugin <nama | kategori/nama>",
  access: { owner: true },
  async run({ ctx, registry }) {
    const ref = parseRef(ctx.args[0]);
    if (!ref) return ctx.reply(tl("own.plugin.15", { prefix: ctx.pfx }));
    const file = locate(ref);
    if (!file) return ctx.reply(tl("own.plugin.16", { v: ctx.args[0], prefix: ctx.pfx }));
    if (path.resolve(file) === SELF) return ctx.reply(tl("own.plugin.17"));

    backup(file);
    fs.rmSync(file, { force: true });
    registry.unload(file);
    await ctx.reply(tl("own.plugin.18", { v: rel(file) }));
  },
});
