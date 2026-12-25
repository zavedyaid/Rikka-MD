import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows, sendMedia, nf } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (kalkulator) — https://api.zavedya.id/playground
 *   GET /tools/age      → .calc age <YYYY-MM-DD>
 *   GET /tools/bmi      → .calc bmi <berat-kg> <tinggi-cm>
 *   GET /tools/currency → .calc currency <jumlah> <dari> <ke>
 *   GET /tools/color    → .calc color <#hex|random>
 */
const HELP = (pfx) =>
  [
    "🧮 *Calc*",
    `• *${pfx}calc age* <1998-05-17> — hitung umur`,
    `• *${pfx}calc bmi* <70> <175> — berat(kg) tinggi(cm)`,
    `• *${pfx}calc currency* <10> <USD> <IDR>`,
    `• *${pfx}calc color* <#ff8800|random>`,
  ].join("\n");

export default definePlugin({
  name: "calc",
  aliases: ["hitung"],
  category: "tools",
  description: "Kalkulator: umur, BMI, kurs, warna",
  usage: "calc <age|bmi|currency|color> ...",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "age": {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(rest[0] ?? "")) throw new Error(`Format: *${ctx.pfx}calc age* 1998-05-17`);
          const d = await zapi("/tools/age", { birthdate: rest[0] });
          return ctx.reply([`🎂 *Umur*`, rows([["Lahir", d.birthdate], ["Sekarang", d.to], ["Umur", `${d.years} tahun ${d.months} bulan ${d.days} hari`], ["Total hari", nf(d.totalDays)], ["Ultah berikutnya", `${d.nextBirthdayInDays} hari lagi`]])].join("\n"), { preview: {} });
        }
        case "bmi": {
          const [weight, height] = rest;
          if (!weight || !height) throw new Error(`Format: *${ctx.pfx}calc bmi* 70 175`);
          const d = await zapi("/tools/bmi", { weight, height });
          return ctx.reply(`⚖️ *BMI*: ${d.bmi}\n📊 Kategori: ${d.category}`, { preview: {} });
        }
        case "currency": {
          const [amount, from, to] = rest;
          if (!amount || !from || !to) throw new Error(`Format: *${ctx.pfx}calc currency* 10 USD IDR`);
          const d = await zapi("/tools/currency", { amount, from, to });
          return ctx.reply(`💱 *Kurs* (${d.updated})\n${nf(d.amount)} ${d.from} = *${nf(d.result)}* ${d.to}\n1 ${d.from} = ${nf(d.rate)} ${d.to}`, { preview: {} });
        }
        case "color": {
          const hex = /^random$/i.test(rest[0] ?? "") || !rest[0] ? undefined : rest[0];
          const d = await zapi("/tools/color", hex ? { hex } : { random: "true" });
          const text = [`🎨 *Warna ${d.name}*`, rows([["HEX", d.hex], ["RGB", d.rgb ? `rgb(${d.rgb.r}, ${d.rgb.g}, ${d.rgb.b})` : null], ["HSL", d.hsl ? `hsl(${d.hsl.h}, ${d.hsl.s}%, ${d.hsl.l}%)` : null], ["Luminance", d.luminance], ["Palet", (d.palette ?? []).join(", ")]])].join("\n");
          return sendMedia(ctx, d.image ?? d.thumbnail, { caption: text }).catch(() => ctx.reply(text, { preview: {} }));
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
