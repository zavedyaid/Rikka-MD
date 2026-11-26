import fs from "node:fs";
import path from "node:path";
import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { locate, parseRef, rel } from "./_shared.js";

export default definePlugin({
  name: "getplugin",
  aliases: ["gp"],
  category: "owner",
  description: "Kirim kode plugin sebagai file",
  usage: "getplugin <nama | kategori/nama>",
  access: { owner: true },
  async run({ ctx }) {
    const ref = parseRef(ctx.args[0]);
    if (!ref) return ctx.reply(tl("own.plugin.13", { prefix: ctx.pfx }));
    const file = locate(ref);
    if (!file) return ctx.reply(tl("own.plugin.14", { v: ctx.args[0], prefix: ctx.pfx }));
    await ctx.reply({ document: fs.readFileSync(file), mimetype: "text/javascript", fileName: path.basename(file), caption: `📄 plugins/${rel(file)}` });
  },
});
