import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows, clip, truncate } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (lain-lain) — https://api.zavedya.id/playground
 *   GET /tools/uuid      → .misc uuid [jumlah]
 *   GET /tools/password  → .misc password [panjang] [jumlah]
 *   GET /tools/lorem     → .misc lorem [jumlah] [unit]
 *   GET /tools/random    → .misc random <item,item,...> [jumlah] | .misc random <min> <maks> | .misc random coin
 *   GET /tools/paste     → .misc paste <teks>
 *   GET /tools/timestamp → .misc timestamp <unix|ISO>
 *   GET /tools/holidays  → .misc holidays <negara> [tahun]
 *   GET /tools/dictionary→ .misc dict <kata>
 */
const HELP = (pfx) =>
  [
    "🧰 *Misc Tools*",
    `• *${pfx}misc uuid* [jumlah]`,
    `• *${pfx}misc password* [panjang] [jumlah]`,
    `• *${pfx}misc lorem* [jumlah] [sentences|words|paragraphs]`,
    `• *${pfx}misc random* <a,b,c> | <min> <maks> | coin`,
    `• *${pfx}misc paste* <teks>`,
    `• *${pfx}misc timestamp* <unix|ISO>`,
    `• *${pfx}misc holidays* <kode-negara> [tahun]`,
    `• *${pfx}misc dict* <kata>`,
  ].join("\n");

export default definePlugin({
  name: "misc",
  aliases: ["xtools", "util"],
  category: "tools",
  description: "UUID, password, lorem, acak, paste, timestamp, hari libur, kamus",
  usage: "misc <uuid|password|lorem|random|paste|timestamp|holidays|dict> ...",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    const raw = ctx.argsStr.slice(sub.length).trim();
    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "uuid": {
          const count = Number(rest[0]) || 1;
          const d = await zapi("/tools/uuid", { count });
          return ctx.reply([`🆔 *UUID v4* (${d.count})`, ...d.uuids.map((u) => `• \`${u}\``)].join("\n"), { preview: {} });
        }
        case "password": {
          const length = Number(rest[0]) || 16;
          const count = Number(rest[1]) || 1;
          const d = await zapi("/tools/password", { length, count, symbols: "true" });
          return ctx.reply([`🔑 *Password* (${d.length} char)`, ...d.passwords.map((p) => `• \`${p}\``)].join("\n"), { preview: {} });
        }
        case "lorem": {
          const count = Number(rest[0]) || 3;
          const unit = ["sentences", "words", "paragraphs"].includes((rest[1] ?? "").toLowerCase()) ? rest[1].toLowerCase() : "sentences";
          const d = await zapi("/tools/lorem", { count, unit });
          return ctx.reply(`📄 *Lorem Ipsum*\n\n${truncate(d.text, 2500)}`, { preview: {} });
        }
        case "random": {
          if (!raw) throw new Error(`Format: *${ctx.pfx}misc random* <a,b,c> | <min> <maks> | coin`);
          const params = /^(coin|koin)$/i.test(raw) ? { items: "heads,tails" } : /^\d+\s+\d+$/.test(raw) ? { min: rest[0], max: rest[1] } : { items: raw.replace(/\s+/g, ""), count: Number(rest.at(-1)) || undefined };
          const d = await zapi("/tools/random", params);
          return ctx.reply(`🎲 *Random* (dari ${d.pool ?? "-"})\n${(d.picks ?? []).join(", ")}`, { preview: {} });
        }
        case "paste": {
          if (!raw) throw new Error(`Format: *${ctx.pfx}misc paste* <teks>`);
          const d = await zapi("/tools/paste", { text: raw, language: "text" });
          return ctx.reply(`📋 *Paste* (${d.bytes} byte)\n${d.url}`, { preview: {} });
        }
        case "timestamp": {
          if (!rest[0]) throw new Error(`Format: *${ctx.pfx}misc timestamp* 1700000000`);
          const d = await zapi("/tools/timestamp", { value: rest[0] });
          return ctx.reply([`🕒 *Timestamp*`, rows([["Unix", d.unix], ["Unix(ms)", d.unixMs], ["ISO", d.iso], ["UTC", d.utc], ["Relatif", d.relative]])].join("\n"), { preview: {} });
        }
        case "holidays": {
          if (!rest[0]) throw new Error(`Format: *${ctx.pfx}misc holidays* ID 2026`);
          const d = await zapi("/tools/holidays", { country: rest[0].toUpperCase(), ...(rest[1] && { year: rest[1] }) });
          const list = (d.holidays ?? []).slice(0, 20).map((h) => `• ${h.date} — ${h.localName ?? h.name}`);
          return ctx.reply([`🗓️ *Hari Libur ${d.country} ${d.year}* (${d.count})`, "", ...list].join("\n"), { preview: {} });
        }
        case "dict":
        case "dictionary": {
          const word = rest[0] || raw;
          if (!word) throw new Error(`Format: *${ctx.pfx}misc dict* hello`);
          const d = await zapi("/tools/dictionary", { word });
          const meanings = (d.meanings ?? []).slice(0, 4).map((m) => `• _${m.partOfSpeech}_: ${clip(m.definition, 200)}${m.example ? `\n   _${clip(m.example, 120)}_` : ""}`);
          return ctx.reply([`📖 *${d.word}*${d.phonetic ? ` ${d.phonetic}` : ""}`, "", ...meanings].join("\n"), { preview: {} });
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
