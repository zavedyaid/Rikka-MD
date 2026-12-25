import { definePlugin } from "../../lib/core/plugins.js";
import { botIdentities, groups } from "../../lib/group/groups.js";
import { PARTICIPANT_STATUS, findParticipant, identitiesOf, isOwnerParticipant, normalizeNumber, tag, targetsOf } from "../../lib/rpg/targets.js";
import { toPn } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { apply, isBot, usage } from "./_shared.js";

const kick = definePlugin({
  name: "kick",
  aliases: ["dor", "remove", "tendang"],
  category: "group",
  description: "Keluarkan anggota dari grup",
  usage: "kick @user",
  access: { group: true, admin: true, botAdmin: true },
  async run(env) {
    const { sock, ctx, group, role } = env;
    const targets = targetsOf(ctx);
    if (!targets.length) return usage(ctx, "kick");

    const { meta } = await group();
    const skipped = [];
    const todo = [];

    for (const jid of targets) {
      const p = findParticipant(meta, jid);
      if (!p) skipped.push({ jid, reason: "bukan anggota grup" });
      else if (isBot(sock, p)) skipped.push({ jid, reason: "itu aku sendiri 🥲" });
      else if (isOwnerParticipant(p) && !role.owner) skipped.push({ jid, reason: "owner bot tidak bisa dikeluarkan" });
      else if (p.admin) skipped.push({ jid, reason: `admin grup — turunkan dulu dengan ${ctx.pfx}demote` });
      else todo.push(p.id);
    }
    await apply(env, "remove", todo, skipped, "dikeluarkan");
  },
});

export default kick;
