import { definePlugin } from "../../lib/core/plugins.js";

import { t } from "../../lib/i18n/i18n.js";

import { isRegistered, sendCard, startRegister, statusOf } from "../../lib/group/register.js";

import { db } from "../../lib/core/database.js";

import { registerAtm } from "../../lib/rpg/atmflow.js";

const register = definePlugin({
  name: "register",
  aliases: ["daftar", "reg"],
  category: "general",
  description: "Register to use the bot (name, age, gender)",
  usage: "register",
  exp: 0,
  run: (env) => (/^atm$/i.test(env.ctx.args[0] ?? "") ? registerAtm(env) : startRegister(env)),
});

export default register;
