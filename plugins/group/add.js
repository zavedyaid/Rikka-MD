import { definePlugin } from "../../lib/core/plugins.js";
import { botIdentities, groups } from "../../lib/group/groups.js";
import { PARTICIPANT_STATUS, findParticipant, identitiesOf, isOwnerParticipant, normalizeNumber, tag, targetsOf } from "../../lib/rpg/targets.js";
import { toPn } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

import { apply, usage } from "./_shared.js";

const add = definePlugin({
  name: "add",
  aliases: ["tambah", "invite"],
  category: "group",
  description: "Tambah anggota lewat nomor / reply / mention",
  usage: "add <nomor>",
  access: { group: true, admin: true, botAdmin: true },
  async run(env) {
    const { ctx, group } = env;
    const targets = targetsOf(ctx).map((jid) => (jid.endsWith("@s.whatsapp.net") ? jid : null)).filter(Boolean);
    const numbers = ctx.args.map(normalizeNumber).filter(Boolean).map(toPn);
    const jids = [...new Set(targets.length ? targets : numbers)];
    if (!jids.length) return ctx.reply(tl("grp.member.2", { prefix: ctx.pfx }));
    if (jids.length > 10) return ctx.reply(tl("grp.member.3"));

    const { meta } = await group();
    const skipped = [];
    const todo = [];
    for (const jid of jids) {
      if (findParticipant(meta, jid)) skipped.push({ jid, reason: "sudah ada di grup" });
      else todo.push(jid);
    }
    await apply(env, "add", todo, skipped, "ditambahkan");
  },
});

export default add;
