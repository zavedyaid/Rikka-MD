import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows, clip, truncate } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (konversi teks) — https://api.zavedya.id/playground
 *   GET /tools/base64       → .converter base64 [e|d] <teks>
 *   GET /tools/base-convert → .converter base <nilai> [dari] [ke]
 *   GET /tools/case-convert → .converter case <ke> <teks>
 *   GET /tools/slugify      → .converter slug <teks>
 *   GET /tools/hash         → .converter hash <teks> [algoritma]
 *   GET /tools/url-codec    → .converter url [e|d] <teks>
 *   GET /tools/json-format  → .converter json <json> [pretty|minify]
 *   GET /tools/dedupe       → .converter dedupe <daftar baris>
 *   GET /tools/word-count   → .converter word <teks>
 *   GET /tools/regex        → .converter regex <pola> <teks>
 */
const MODE = { e: "encode", encode: "encode", enkripsi: "encode", d: "decode", decode: "decode", dekripsi: "decode" };
const CASES = ["upper", "lower", "title", "sentence", "camel", "pascal", "snake", "kebab"];
const HASHES = ["md5", "sha1", "sha256", "sha512"];

const HELP = (pfx) =>
  [
    "🔧 *Converter*",
    `• *${pfx}converter base64* [e|d] <teks>`,
    `• *${pfx}converter base* <nilai> [decimal|binary|octal|hex]`,
    `• *${pfx}converter case* <${CASES.join("|")}> <teks>`,
    `• *${pfx}converter slug* <teks>`,
    `• *${pfx}converter hash* <teks> [${HASHES.join("|")}]`,
    `• *${pfx}converter url* [e|d] <teks>`,
    `• *${pfx}converter json* <json> [pretty|minify]`,
    `• *${pfx}converter dedupe* <daftar baris>`,
    `• *${pfx}converter word* <teks>`,
    `• *${pfx}converter regex* <pola> <teks>`,
  ].join("\n");

export default definePlugin({
  name: "converter",
  aliases: ["konversi", "conv"],
  category: "tools",
  description: "Konversi teks: base64, hash, case, slug, json, url, regex",
  usage: "converter <base64|base|case|slug|hash|url|json|dedupe|word|regex> ...",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    const raw = ctx.argsStr.slice(sub.length).trim();
    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    const need = (text, usage) => {
      if (!text) throw new Error(`Format: *${ctx.pfx}converter ${usage}*`);
      return text;
    };

    try {
      switch (key) {
        case "base64": {
          const mode = MODE[(rest[0] ?? "").toLowerCase()];
          const text = need(mode ? rest.slice(1).join(" ") : raw, "base64 [e|d] <teks>");
          const d = await zapi("/tools/base64", { text, mode: mode ?? "encode" });
          return ctx.reply(`🔐 *Base64 ${d.mode}*\n\`${clip(d.result, 1500)}\``, { preview: {} });
        }
        case "base": {
          const from = ["decimal", "binary", "octal", "hex", "desimal", "biner", "oktal"].includes((rest[1] ?? "").toLowerCase()) ? rest[1].toLowerCase().replace("desimal", "decimal").replace("biner", "binary").replace("oktal", "octal") : undefined;
          const value = need(rest[0], "base <nilai> [dari]");
          const d = await zapi("/tools/base-convert", { value, ...(from && { from }) });
          return ctx.reply([`🔢 *Base Convert* (\`${d.input}\` dari ${d.from})`, rows([["Desimal", d.decimal], ["Biner", d.binary], ["Oktal", d.octal], ["Hex", d.hex]])].join("\n"), { preview: {} });
        }
        case "case": {
          const to = (rest[0] ?? "").toLowerCase();
          if (!CASES.includes(to)) throw new Error(`Format: *${ctx.pfx}converter case* <${CASES.join("|")}> <teks>`);
          const d = await zapi("/tools/case-convert", { text: need(rest.slice(1).join(" "), "case <ke> <teks>"), to });
          return ctx.reply(`🔤 *${d.to}*\n${d.result}`, { preview: {} });
        }
        case "slug": {
          const d = await zapi("/tools/slugify", { text: need(raw, "slug <teks>") });
          return ctx.reply(`🐌 *Slug*\n${d.slug}`, { preview: {} });
        }
        case "hash": {
          const algo = HASHES.includes((rest.at(-1) ?? "").toLowerCase()) ? rest.pop().toLowerCase() : "sha256";
          const text = need(rest.join(" ") || raw, "hash <teks> [algoritma]");
          const d = await zapi("/tools/hash", { text, algorithm: algo });
          return ctx.reply(`#️⃣ *${d.algorithm}*\n\`${d.hash}\``, { preview: {} });
        }
        case "url": {
          const mode = MODE[(rest[0] ?? "").toLowerCase()];
          const d = await zapi("/tools/url-codec", { text: need(mode ? rest.slice(1).join(" ") : raw, "url [e|d] <teks>"), mode: mode ?? "encode" });
          return ctx.reply(`🔗 *URL ${d.mode}*\n\`${clip(d.result, 1500)}\``, { preview: {} });
        }
        case "json": {
          const mode = ["pretty", "minify", "min"].includes((rest.at(-1) ?? "").toLowerCase()) ? rest.pop().toLowerCase().replace("min", "minify") : "pretty";
          const json = need(raw.replace(/\s+(pretty|minify|min)$/i, ""), "json <json> [pretty|minify]");
          const d = await zapi("/tools/json-format", { json, mode });
          return ctx.reply(`🧾 *JSON ${d.mode}* (${d.keys} key)${d.valid ? "" : " ⚠️ tidak valid"}\n\`\`\`${truncate(d.formatted ?? "-", 2500)}\`\`\``, { preview: {} });
        }
        case "dedupe": {
          const d = await zapi("/tools/dedupe", { text: need(raw, "dedupe <daftar baris>"), ignoreCase: "true" });
          return ctx.reply([`🧹 *Dedupe* — ${d.input} → ${d.unique} unik (${d.duplicates} dobel)`, "", truncate((d.lines ?? []).join("\n"), 2500)].join("\n"), { preview: {} });
        }
        case "word": {
          const d = await zapi("/tools/word-count", { text: need(raw, "word <teks>") });
          return ctx.reply([`📝 *Word Count*`, rows([["Kata", d.words], ["Karakter", d.characters], ["Tanpa spasi", d.charactersNoSpaces], ["Kalimat", d.sentences], ["Baris", d.lines], ["Paragraf", d.paragraphs], ["Waktu baca", `${d.readingTimeSeconds}s`]])].join("\n"), { preview: {} });
        }
        case "regex": {
          const pattern = rest[0];
          const text = rest.slice(1).join(" ");
          if (!pattern || !text) throw new Error(`Format: *${ctx.pfx}converter regex* <pola> <teks>`);
          const d = await zapi("/tools/regex", { pattern, text, flags: "g" });
          return ctx.reply([`🔍 *Regex* \`/${d.pattern}/${d.flags}\` — ${d.count} cocok`, "", clip((d.matches ?? []).join(", "), 1500)].join("\n"), { preview: {} });
        }
        default:
          return ctx.reply(HELP(ctx.pfx), { preview: {} });
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
