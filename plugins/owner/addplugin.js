import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { definePlugin } from "../../lib/core/plugins.js";
import { truncate } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { ROOT, SELF, backup, locate, parseRef, rel } from "./_shared.js";

/*
 * Kelola plugin langsung dari WhatsApp (khusus owner):
 *   .addplugin / .sf <nama | kategori/nama>   (reply kode, kirim file .js, atau tulis kode setelah nama)
 *       → simpan plugin baru ATAU perbarui yang sudah ada. Langsung aktif (hot-reload).
 *
 * Aman-aman saja: sintaks dicek dulu (node --check), plugin yang gagal dimuat dikembalikan ke versi lama,
 * dan versi sebelumnya selalu dicadangkan di database/plugin-backup/.
 */
const run = promisify(execFile);
const DEFAULT_CATEGORY = "custom";
const MAX_BYTES = 300 * 1024;

const stripFences = (code) =>
  code
    .replace(/^\uFEFF/, "")
    .replace(/^\s*```[a-zA-Z]*\s*\n/, "")
    .replace(/\n```\s*$/, "")
    .replace(/\r\n/g, "\n")
    .trim();

// Ambil kode: file .js yang dikirim / di-reply → teks setelah nama → teks pesan yang di-reply
const readSource = async (ctx, inline) => {
  const media = ctx.hasMedia ? await ctx.fetchMedia().catch(() => null) : null;
  if (media?.kind === "document") return stripFences(media.buffer.toString("utf8"));
  if (inline.trim()) return stripFences(inline);
  return ctx.quotedText ? stripFences(ctx.quotedText) : "";
};

const checkSyntax = async (code) => {
  fs.mkdirSync(config.paths.tmp, { recursive: true });
  const file = path.join(config.paths.tmp, `check-${Date.now()}.mjs`);
  fs.writeFileSync(file, code);
  try {
    await run(process.execPath, ["--check", file], { timeout: 15_000 });
    return null;
  } catch (err) {
    return String(err.stderr || err.message).replaceAll(file, "plugin.js").trim();
  } finally {
    fs.rmSync(file, { force: true });
  }
};

export default definePlugin({
  name: "addplugin",
  aliases: ["sf", "saveplugin", "ap"],
  category: "owner",
  description: "Simpan / perbarui plugin dari kode (reply kode atau kirim file .js)",
  usage: "addplugin <nama | kategori/nama>",
  access: { owner: true },
  async run({ ctx, registry }) {
    const match = ctx.argsStr.match(/^(\S+)(?:\s+([\s\S]*))?$/);
    const ref = match ? parseRef(match[1]) : null;
    if (!ref) {
      return ctx.reply(
        [
          tl("own2.plugin.1"),
          tl("own.plugin.1", { prefix: ctx.pfx }),
          `• *${ctx.pfx}addplugin tools/halo* → ke folder plugins/tools/`,
          tl("own.plugin.2", { DEFAULT_CATEGORY }),
          tl("own.plugin.3"),
        ].join("\n"),
      );
    }

    const code = await readSource(ctx, match[2] ?? "");
    if (!code) return ctx.reply(tl("own.plugin.4"));
    if (Buffer.byteLength(code) > MAX_BYTES) return ctx.reply(tl("own.plugin.5", { v: MAX_BYTES / 1024 }));
    if (!/export\s+default/.test(code)) return ctx.reply(tl("own.plugin.6"));

    const existing = locate(ref);
    const file = existing ?? path.join(ROOT, (ref.category ?? DEFAULT_CATEGORY).toLowerCase(), `${ref.name}.js`);
    if (path.resolve(file) === SELF) return ctx.reply(tl("own.plugin.7"));
    if (!path.resolve(file).startsWith(ROOT + path.sep)) return ctx.reply(tl("own.plugin.8"));

    const problem = await checkSyntax(code);
    if (problem) return ctx.reply(tl("own.plugin.9", { v: truncate(problem, 1500) }));

    const previous = existing ? fs.readFileSync(file, "utf8") : null;
    if (existing) backup(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${code}\n`);

    // Muat sekarang supaya kegagalan impor langsung ketahuan (watcher memuat ulang juga, tidak masalah).
    const loaded = await registry.load(file);
    if (!loaded) {
      if (previous !== null) {
        fs.writeFileSync(file, previous);
        await registry.load(file);
      } else {
        fs.rmSync(file, { force: true });
        registry.unload(file);
      }
      return ctx.reply(tl("own.plugin.11", { v: previous !== null ? tl("own2.plugin.2") : tl("own.plugin.10") }));
    }

    const names = registry.plugins.length;
    await ctx.reply(tl("own.plugin.12", { v: existing ? "♻️ Diperbarui" : "✅ Ditambahkan", v1: rel(file), names }));
  },
});
