import { lex } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { toggle } from "./_shared.js";

const off = definePlugin({
  name: "off",
  ownHelp: true,
  aliases: ["disable", "matikan"],
  category: "group",
  description: "Matikan fitur grup (off …) atau fitur bot (off owner …)",
  usage: "off <fitur> | off owner <fitur>",
  run: toggle(false),
});

export default off;
