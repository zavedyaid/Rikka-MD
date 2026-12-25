import { definePlugin } from "../../lib/core/plugins.js";

import { t } from "../../lib/i18n/i18n.js";

import { isRegistered, sendCard, startRegister, statusOf } from "../../lib/group/register.js";

import { db } from "../../lib/core/database.js";

import { registerAtm } from "../../lib/rpg/atmflow.js";

const unregister = definePlugin({
  name: "unregister",
  aliases: ["unreg", "hapusakun"],
  category: "general",
  description: "Delete your registration",
  usage: "unreg yes",
  exp: 0,
  async run({ ctx, user }) {
    if (!isRegistered(user)) return ctx.reply(t("reg.unregNone"));
    if (!/^(ya|yes|y)$/i.test(ctx.args[0] ?? "")) {
      return ctx.reply(t("reg.unregConfirm", { name: user.reg.name, sn: user.reg.sn, p: ctx.pfx }));
    }
    user.reg = null;
    db.save("users");
    await ctx.reply(t("reg.unregDone", { p: ctx.pfx }));
  },
});

export default unregister;
