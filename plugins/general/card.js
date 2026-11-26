import { definePlugin } from "../../lib/core/plugins.js";

import { t } from "../../lib/i18n/i18n.js";

import { isRegistered, sendCard, startRegister, statusOf } from "../../lib/group/register.js";

import { db } from "../../lib/core/database.js";

import { registerAtm } from "../../lib/rpg/atmflow.js";

const kartu = definePlugin({
  name: "card",
  aliases: ["kartu", "mycard", "cekreg", "idcard"],
  category: "general",
  description: "View a registration card (yours, or the tagged / replied person)",
  usage: "card [@tag]",
  async run(env) {
    const { ctx, user, role, config } = env;
    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
    const self = targetId === ctx.senderId;
    const target = self ? user : db.users[targetId];

    if (!isRegistered(target)) {
      return ctx.reply(self ? t("reg.cardSelfNone", { p: ctx.pfx }) : t("reg.cardOtherNone"));
    }
    ctx.react("⏳");
    await sendCard(env, targetId, target, self ? statusOf(targetId, target, role) : statusOf(targetId, target, null));
    ctx.react("✅");
  },
});

export default kartu;
