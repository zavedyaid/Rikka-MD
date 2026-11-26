import { definePlugin } from "../../lib/core/plugins.js";
import { apiList } from "../../lib/net/api.js";
import { db } from "../../lib/core/database.js";

import { normalize, saveList } from "./_shared.js";

/*
 * Semua API setara — tidak ada yang dilindungi. Kalau daftar jadi kosong total,
 * router otomatis seed ulang "zavedya" supaya bot tetap berfungsi (fresh-install safety).
 */
const delapi = definePlugin({
  name: "delapi",
  aliases: ["rmapi"],
  category: "owner",
  description: "Hapus API terdaftar",
  usage: "delapi <nama>",
  access: { owner: true },
  async run({ ctx, args }) {
    const name = normalize(args[0]);
    const list = (await apiList()).apis;
    if (!name || !list[name]) return ctx.reply(`❌ API *${name || "?"}* tidak ada.\n${ctx.pfx}listapi untuk lihat daftar.`, { preview: {} });

    delete db.settings.apis[name];
    let notice;
    if ((db.settings.defaultApi ?? "zavedya") === name) {
      const rest = Object.keys(db.settings.apis);
      if (rest.length) {
        db.settings.defaultApi = rest[0];
        notice = `Default pindah ke *${rest[0]}*`;
      } else {
        // Kosong total → seed ulang bawaan supaya plugin tidak mati.
        db.settings.defaultApi = "zavedya";
        db.settings.apis.zavedya = "https://api.zavedya.id";
        notice = "Daftar kosong → bawaan *zavedya* di-seed ulang sebagai default";
      }
    } else {
      notice = `Default tetap *${db.settings.defaultApi ?? "zavedya"}*`;
    }
    saveList();
    await ctx.reply(`✅ API *${name}* dihapus. ${notice}.`, { preview: {} });
  },
});

export default delapi;
