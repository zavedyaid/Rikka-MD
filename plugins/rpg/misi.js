import { db } from "../../lib/core/database.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { sendResult } from "../../lib/rpg/rpgui.js";

export default definePlugin({
  name: "misi",
  aliases: ["quest", "tugas"],
  category: "rpg",
  access: { group: true },
  description: "Misi harian (selesaikan semua → hadiah). `.misi claim`",
  usage: "misi [claim]",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user);
    if (/^(claim|klaim|ambil)$/i.test(ctx.args[0] ?? "")) {
      const rows = game.claimQuests(r);
      if (!rows) return ctx.reply(game.questState(r).claimed ? tl("rpg.social.5") : tl("rpg.social.6"));
      db.save("users");
      return sendResult(env, r, { title: tl("rpg2.social.1"), subtitle: tl("rpg.social.7"), badge: "KLAIM", accent: "0xffd566", rows, ok: true });
    }
    const done = game.questDone(r), claimed = game.questState(r).claimed;
    db.save("users");
    await sendResult(env, r, {
      title: tl("rpg2.social.2"), subtitle: claimed ? tl("rpg.social.8") : done ? tl("rpg.social.9", { prefix: ctx.pfx }) : tl("rpg.social.10"), badge: claimed ? "DIKLAIM" : done ? tl("rpg2.social.3") : tl("rpg2.social.4"), accent: done ? "0xffd566" : "0x6fd7ff",
      rows: [...game.questRows(r), { icon: "crate", text: tl("rpg2.social.5"), sub: tl("rpg2.social.6") }], ok: true,
    });
  },
});
