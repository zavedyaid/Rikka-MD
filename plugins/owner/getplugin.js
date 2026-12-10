import fs from "node:fs";
import path from "node:path";
import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { locate, parseRef, rel } from "./_shared.js";

const TEXT_MAX = 60_000; // batas aman teks caption WhatsApp; di atas ini caption dipotong

export default definePlugin({
  name: "getplugin",
  aliases: ["gp"],
  category: "owner",
  description: "Kirim kode plugin (satu pesan: file dengan kode sebagai caption; --text/--file untuk pisah)",
  usage: "getplugin <nama | kategori/nama> [--text | --file]",
  access: { owner: true },
  async run({ ctx }) {
    const onlyFile = ctx.args.includes("--file");
    const onlyText = ctx.args.includes("--text");
    const name = ctx.args.find((a) => !a.startsWith("--"));
    const ref = parseRef(name);
    if (!ref) return ctx.reply(tl("own.plugin.13", { prefix: ctx.pfx }));
    const file = locate(ref);
    if (!file) return ctx.reply(tl("own.plugin.14", { v: name, prefix: ctx.pfx }));

    const code = fs.readFileSync(file, "utf8");
    const head = `📄 plugins/${rel(file)}`;
    const text = `${head}\n\n\`\`\`\n${code}\n\`\`\``;

    if (onlyText && code.length <= TEXT_MAX) return ctx.reply(text, { preview: {} });
    // Default & --file: SATU pesan — file dengan teksnya sebagai caption (di bawah file).
    return ctx.reply({
      document: Buffer.from(code),
      mimetype: "text/javascript",
      fileName: path.basename(file),
      caption: onlyFile || text.length > TEXT_MAX ? head : text,
    });
  },
});
