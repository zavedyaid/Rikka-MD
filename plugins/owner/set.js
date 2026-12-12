import { definePlugin } from "../../lib/core/plugins.js";
import { findOwnerSetting, ownerHelp } from "../../lib/owner/settings.js";
import { tr } from "../../lib/i18n/i18n.js";

/*
 * .setowner <opsi> <nilai>  (alias .ownerset, .setbot, .setbio)
 *   → setelan akun bot / owner: profil, AutoAI, panggilan owner, nilai pemain.
 * Opsi grup tetap di plugins/group/set.js (.set group …).
 */

const PRESETS = { setbio: "bio" };

export default definePlugin({
  name: "setowner",
  ownHelp: true,
  aliases: ["ownerset", "setbot", ...Object.keys(PRESETS)],
  category: "owner",
  access: { owner: true },
  description: "Atur profil bot, AutoAI, panggilan owner, dan nilai pemain",
  usage: "setowner <opsi> <nilai>",
  async run(env) {
    const { ctx } = env;
    const preset = PRESETS[ctx.command];

    let option, value;
    if (preset) {
      option = preset;
      value = ctx.argsStr.trim();
    } else {
      const match = ctx.argsStr.match(/^(\S+)(?:\s+([\s\S]*))?$/);
      option = match?.[1]?.toLowerCase();
      value = (match?.[2] ?? "").trim();
    }

    if (!option) return ctx.reply(ownerHelp(ctx.pfx));
    const entry = findOwnerSetting(option);
    if (!entry) return ctx.reply(tr(`❌ Opsi *${option}* tidak ada.\n\n${ownerHelp(ctx.pfx)}`, `❌ Unknown option *${option}*.\n\n${ownerHelp(ctx.pfx)}`));

    try {
      return await ctx.reply(await entry.run(env, value));
    } catch (err) {
      return ctx.reply(`❌ ${err.message}`);
    }
  },
});
