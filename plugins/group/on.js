import { lex } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { toggle } from "./_shared.js";

const on = definePlugin({
  name: "on",
  ownHelp: true,
  aliases: ["enable", "aktifkan"],
  category: "group",
  description: "Aktifkan fitur grup (on …) atau fitur bot (on owner …)",
  usage: "on <fitur> | on owner <fitur>",
  run: toggle(true),
});

export default on;
