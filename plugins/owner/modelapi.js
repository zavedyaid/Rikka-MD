import { definePlugin } from "../../lib/core/plugins.js";
import { apiList } from "../../lib/net/api.js";
import { db } from "../../lib/core/database.js";

/*
 * .modelapi — arahkan model AI tertentu ke API tertentu (multi-API).
 *   .modelapi                 → daftar pemetaan model → API
 *   .modelapi <model> <api>   → set (mis. .modelapi gemini custom)
 *   .modelapi <model> reset   → kembali ke API default
 * Disimpan di database/settings.json → modelApis. Dipakai lib/vision.js (askAI & AutoAI).
 */
const modelapi = definePlugin({
  name: "modelapi",
  aliases: ["maapi"],
  category: "owner",
  description: "Arahkan model AI tertentu ke API tertentu",
  usage: "modelapi [<model> <api|reset>]",
  access: { owner: true },
  async run({ ctx, args }) {
    db.settings.modelApis ??= {};

    if (!args.length) {
      const entries = Object.entries(db.settings.modelApis);
      return ctx.reply(
        entries.length
          ? `🧭 *Pemetaan model → API*\n${entries.map(([m, a]) => `• ${m} → ${a}`).join("\n")}\n\nUbah: *${ctx.pfx}modelapi <model> <api>* · hapus: *${ctx.pfx}modelapi <model> reset*`
          : `🧭 Semua model AI masih pakai API default.\nSet: *${ctx.pfx}modelapi <model> <api>* — contoh *${ctx.pfx}modelapi gemini custom*`,
        { preview: {} },
      );
    }

    const [rawModel, rawApi] = args;
    const model = String(rawModel).toLowerCase().trim();
    const target = String(rawApi ?? "").toLowerCase().trim();
    if (!model) return ctx.reply(`❌ Format: *${ctx.pfx}modelapi <model> <api|reset>*`, { preview: {} });

    if (target === "reset" || target === "hapus" || target === "off") {
      if (!db.settings.modelApis[model]) return ctx.reply(`ℹ️ Model *${model}* memang belum dipetakan.`, { preview: {} });
      delete db.settings.modelApis[model];
      db.save("settings");
      return ctx.reply(`✅ Model *${model}* kembali pakai API default.`, { preview: {} });
    }

    const { apis } = await apiList();
    if (!apis[target]) return ctx.reply(`❌ API *${target}* tidak terdaftar.\n${ctx.pfx}listapi untuk lihat daftar, atau *${ctx.pfx}addapi ${target} <url>* dulu.`, { preview: {} });

    db.settings.modelApis[model] = target;
    db.save("settings");
    await ctx.reply(`✅ Model *${model}* sekarang ditanyakan ke API *${target}* → ${apis[target]}\nBerlaku untuk semua command AI & AutoAI.`, { preview: {} });
  },
});

export default modelapi;
