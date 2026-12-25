import { muat } from "../../lib/rpg/kalender.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { LIBUR, acara, mendatang } from "../../lib/rpg/kalender.js";
import { hariWib } from "../../lib/rpg/tahunbaru.js";

export default definePlugin({
  name: "peringati",
  category: "rpg",
  access: { group: true },
  description: "Rayakan hari libur / peringatan hari ini",
  usage: "peringati",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    await muat();
    const hari = hariWib(), nama = acara();
    if (!nama.length) return ctx.reply(`Hari ini tidak ada peringatan. Cek *${p}kalender*`);
    if (r.peringati === hari) return ctx.reply("Hari ini sudah kamu rayakan.");
    const hadiah = hari.endsWith("-08-17") ? 500_000 : LIBUR[hari] ? 200_000 : 75_000;
    r.peringati = hari;
    r.rp += hadiah;
    db.save("users");
    return ctx.reply(`🎊 Selamat ${nama.join(" & ")}! +Rp${fmt(hadiah)}`);
  },
});
