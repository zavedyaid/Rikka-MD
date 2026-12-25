import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { jawabKuis } from "../../lib/rpg/kuis.js";

export default definePlugin({
  name: "jawab",
  category: "rpg",
  access: { group: true },
  description: "Jawab soal ujian pembuatan dokumen",
  usage: "jawab <a|b|c>",
  async run({ ctx, user }) {
    const teks = jawabKuis(getRpg(user), String(ctx.args[0] ?? "").toLowerCase(), ctx.pfx);
    db.save("users");
    return ctx.reply(teks);
  },
});
