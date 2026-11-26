import { definePlugin } from "../../lib/core/plugins.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { sendHero } from "../../lib/rpg/rpgui.js";
import { db } from "../../lib/core/database.js";
import { t } from "../../lib/i18n/i18n.js";

export default definePlugin({
  name: "rpg",
  aliases: ["hero", "petualang"],
  category: "rpg",
  access: { group: true },
  description: "Your adventurer status card (or the tagged player). `.rpg help` = game guide",
  usage: "rpg [@tag | help]",
  async run(env) {
    const { ctx, user } = env;
    if (/^(help|bantuan|panduan)$/i.test(ctx.args[0] ?? "")) {
      return ctx.reply(t("rpg.help", { p: ctx.pfx }));
    }
    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
    const self = targetId === ctx.senderId;
    const target = self ? user : db.users[targetId];
    if (!target?.rpg && !self) return ctx.reply(t("rpg.noRpg"));
    const r = getRpg(target);
    await sendHero(env, r, targetId, self ? undefined : target.reg?.name ?? target.name ?? undefined);
    db.save("users");
  },
});
