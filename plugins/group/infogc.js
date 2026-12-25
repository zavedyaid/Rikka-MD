import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { mentionJid } from "../../lib/rpg/targets.js";
import { numberOf } from "../../lib/core/utils.js";
import { t as tl } from "../../lib/i18n/i18n.js";

const infogc = definePlugin({
  name: "infogc",
  aliases: ["groupinfo", "infogrup"],
  category: "group",
  description: "Info lengkap grup ini",
  access: { group: true },
  async run({ ctx, group, chat }) {
    const { meta, isBotAdmin } = await group();
    if (!meta) return ctx.reply(tl("grp.info.5"));

    const admins = meta.participants.filter((p) => p.admin);
    const owner = meta.owner ?? meta.subjectOwner;
    const created = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString("id-ID", { dateStyle: "long" }) : "-";
    const yes = (v) => (v ? "✅" : "❌");

    const text = [
      `👥 *${meta.subject}*`,
      meta.desc ? `\n${meta.desc}\n` : "",
      `🆔 ${meta.id}`,
      `👤 Anggota : ${meta.participants.length}`,
      `🛡️ Admin   : ${admins.length}`,
      owner ? `👑 Pembuat : @${numberOf(owner)}` : null,
      `📅 Dibuat  : ${created}`,
      "",
      `💬 Chat    : ${meta.announce ? "hanya admin" : "semua anggota"}`,
      `✏️ Edit info: ${meta.restrict ? "hanya admin" : "semua anggota"}`,
      `➕ Tambah  : ${meta.memberAddMode === false ? "hanya admin" : "semua anggota"}`,
      `📝 Persetujuan gabung: ${yes(meta.joinApprovalMode)}`,
      `⏳ Pesan sementara   : ${meta.ephemeralDuration ? `${meta.ephemeralDuration / 86400} hari` : "mati"}`,
      "",
      `🤖 Bot admin : ${yes(isBotAdmin)}`,
      `👋 Welcome ${yes(chat?.welcome)} • 🔗 Antilink ${yes(chat?.antiLink)} • 🗑️ Anti-delete ${yes(chat?.delete)}`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    await ctx.reply(text, { mentions: owner ? [owner] : [] });
  },
});

export default infogc;
