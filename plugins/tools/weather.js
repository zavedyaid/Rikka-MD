import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (utilitas) — https://api.zavedya.id/playground
 *   GET /tools/weather → .weather <kota>
 */
export default definePlugin({
  name: "weather",
  aliases: ["cuaca"],
  category: "tools",
  description: "Info cuaca & prakiraan 3 hari",
  usage: "weather <kota>",
  async run({ ctx }) {
    const city = ctx.argsStr.trim();
    if (!city) return ctx.reply(`🌤️ *Cuaca*\nContoh: *${ctx.pfx}weather Jakarta*`, { preview: {} });
    ctx.react("🌤️");
    try {
      const d = await zapi("/tools/weather", { city });
      const fc = (d.forecast ?? []).map((f) => `• ${f.date}: ${f.minTemp}-${f.maxTemp}° ${f.description}`);
      await ctx.reply([`🌤️ *${d.city}, ${d.region ?? d.country}*`, rows([["Suhu", `${d.temp}°${d.unit === "celsius" ? "C" : ""}`], ["Terasa", `${d.feelsLike}°`], ["Kelembapan", `${d.humidity}%`], ["Angin", `${d.windSpeed} ${d.windDir ?? ""}`], ["Kondisi", d.description]]), fc.length ? `\n📅 *Prakiraan:*\n${fc.join("\n")}` : null].filter(Boolean).join("\n"), { preview: {} });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
