import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import * as game from "../../lib/rpg/rpg.js";
import { teksKondisi } from "../../lib/rpg/kondisi.js";

// aktivitas → [biaya stamina, tambah kepintaran, tambah kesehatan]
const AKSI = { belajar: [15, 8, 0], olahraga: [20, 0, 25], kondisi: [0, 0, 0] };

export default definePlugin({
  name: "belajar",
  aliases: ["olahraga", "kondisi"],
  category: "rpg",
  access: { group: true },
  description: "Belajar (kepintaran), olahraga (kesehatan), atau cek kondisi",
  usage: "belajar | olahraga | kondisi",
  async run({ ctx, user, command }) {
    const r = game.getRpg(user), maxHp = game.statsOf(r).maxHp;
    const kata = String(command ?? ctx.command ?? "belajar").toLowerCase();
    const [stamina, pintar, hp] = AKSI[kata] ?? AKSI.belajar;
    if (stamina) {
      if (r.stamina < stamina) return ctx.reply(`😴 Butuh ${stamina} stamina (punya ${r.stamina}).`);
      const tunggu = game.cooldownLeft(r, kata, 5 * 60_000);
      if (tunggu) return ctx.reply(`⏳ Tunggu ${Math.ceil(tunggu / 60_000)} menit lagi.`);
      r.stamina -= stamina;
      r.pintar = Math.min(100, r.pintar + pintar);
      r.hp = Math.min(maxHp, r.hp + hp);
      game.startCooldown(r, kata);
      db.save("users");
    }
    return ctx.reply(teksKondisi(r, maxHp));
  },
});
