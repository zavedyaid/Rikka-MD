import { definePlugin } from "../../lib/core/plugins.js";
import { botIdentities, groups } from "../../lib/group/groups.js";
import { PARTICIPANT_STATUS, findParticipant, identitiesOf, isOwnerParticipant, normalizeNumber, tag, targetsOf } from "../../lib/rpg/targets.js";
import { toPn } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { apply, usage } from "./_shared.js";

const promote = definePlugin({
  name: "promote",
  aliases: ["admin", "jadiadmin"],
  category: "group",
  description: "Jadikan anggota sebagai admin",
  usage: "promote @user",
  access: { group: true, admin: true, botAdmin: true },
  async run(env) {
    const { ctx, group } = env;
    const targets = targetsOf(ctx);
    if (!targets.length) return usage(ctx, "promote");

    const { meta } = await group();
    const skipped = [];
    const todo = [];
    for (const jid of targets) {
      const p = findParticipant(meta, jid);
      if (!p) skipped.push({ jid, reason: "bukan anggota grup" });
      else if (p.admin) skipped.push({ jid, reason: "sudah admin" });
      else todo.push(p.id);
    }
    await apply(env, "promote", todo, skipped, "sekarang admin");
  },
});

export default promote;
