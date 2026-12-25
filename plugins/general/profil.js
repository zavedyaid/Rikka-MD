import { definePlugin } from "../../lib/core/plugins.js";
import { fetchAvatar } from "../../lib/cards/cards.js";
import { t } from "../../lib/i18n/i18n.js";
import { isMaxLevel, rankLabel, rankOf } from "../../lib/rpg/levels.js";
import { genderLabel, isRegistered, statusOf } from "../../lib/group/register.js";
import { bioOf, formatBirthday, profileHelp, setProfileField } from "../../lib/group/profile.js";
import { sendCard } from "../../lib/rpg/rpgui.js";
import { bufferThumbnail, expNeeded, formatNumber, getBuffer, numberOf } from "../../lib/core/utils.js";

// Bar EXP rapi untuk teks WhatsApp: ▰▰▰▱▱▱▱▱▱▱ 28%
const bar = (value, max, length = 10) => {
  const ratio = Math.min(1, Math.max(0, value / Math.max(max, 1)));
  const filled = Math.round(ratio * length);
  return `${"▰".repeat(filled)}${"▱".repeat(length - filled)} ${Math.round(ratio * 100)}%`;
};

export default definePlugin({
  name: "profile",
  aliases: ["profil", "me"],
  category: "general",
  description: "View your profile (or the tagged / replied person), or change it with .profile set",
  usage: "profile [@tag] · profile set <opsi> <nilai>",
  ownHelp: true,
  async run({ ctx, sock, db, config, user, role }) {
    // .profile set <opsi> <nilai> — ubah data diri (nama, umur, gender, tanggal lahir, bio)
    if ((ctx.args[0] ?? "").toLowerCase() === "set") {
      if (!isRegistered(user)) return ctx.reply(t("pf.setNeedReg", { p: ctx.pfx }));
      const rest = ctx.argsStr.replace(/^set\s*/i, "").trim();
      if (!rest) return ctx.reply(profileHelp(ctx.pfx));
      const match = rest.match(/^(\S+)\s+([\s\S]+)$/);
      if (!match) return ctx.reply(profileHelp(ctx.pfx));
      const result = setProfileField(user, match[1], match[2]);
      return ctx.reply(result.message);
    }

    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
    const self = targetId === ctx.senderId;
    const target = self ? user : db.user(targetId);
    const number = numberOf(targetId);
    const registered = isRegistered(target);
    const name = registered ? target.reg.name : self ? ctx.pushName : target.name || number;

    const isOwner = self ? role.owner : config.owners.has(number);
    const isPremium = self ? role.premium : isOwner || Boolean(target.premium?.on);
    const status = isOwner ? "👑 Owner" : isPremium ? "💎 Premium" : "📊 Free";
    const need = expNeeded(target.level);
    const limit = isPremium ? "Unlimited" : formatNumber(target.limit);
    const rp = formatNumber(target.rpg?.rp ?? 0);

    // Sudah terdaftar → profil tampil sebagai KARTU gambar (kartu register versi profil).
    if (registered) {
      const birthday = formatBirthday({ ...target.reg.birthday, year: target.reg.birthYear });
      const bio = bioOf(target);
      const caption = [
        `*${name}*`,
        `${status}  ·  Lv ${target.level}`,
        t("pf.rank", { rank: rankLabel(target.level) }),
        "",
        t("pf.demo", { age: target.reg.age, gender: genderLabel(target.reg.gender) }),
        birthday ? t("pf.birthdayLabel", { date: birthday }) : "",
        bio ? t("pf.bioLabel", { bio }) : "",
        `📱 +${number}`,
        `🔖 SN: ${target.reg.sn}`,
        `🎫 No. ${target.reg.no}`,
        "",
        `✨ EXP ${formatNumber(target.exp)} / ${formatNumber(need)}`,
        bar(target.exp, need),
        "",
        `📊 Limit: ${limit}`,
        `🪙 Uang: Rp${Number(rp).toLocaleString("id-ID")}`,
        "",
        t("pf.cardHint", { p: ctx.pfx, tag: self ? "" : " @tag" }),
      ].filter(Boolean).join("\n");
      return sendCard({ sock, ctx }, "profile", {
        name, fallbackName: number, avatar: await fetchAvatar(sock, targetId), age: target.reg.age, gender: genderLabel(target.reg.gender), number, rank: rankOf(target.level).name,
        status: statusOf(targetId, target, self ? role : null), level: target.level, exp: formatNumber(target.exp), need: formatNumber(need), ratio: isMaxLevel(target.level) ? 1 : target.exp / need,
        limit: isPremium ? "Unlimited" : target.limit, rp, sn: target.reg.sn, no: target.reg.no,
        birthday, bio,
      }, caption);
    }

    // Belum terdaftar: teks + pratinjau besar berisi foto profil. Tanpa foto (privat) → gambar acak config/reply.
    let thumbnail;
    try {
      const url = await sock.profilePictureUrl(targetId, "image");
      thumbnail = bufferThumbnail(await getBuffer(url), 640);
    } catch {}

    await ctx.reply(
      [
        `*${name}*`,
        `${status}  ·  Lv ${target.level}`,
        t("pf.rank", { rank: rankLabel(target.level) }),
        "",
        `📱 +${number}`,
        self ? t("pf.notRegSelf", { p: ctx.pfx }) : t("pf.notReg"),
        "",
        `✨ EXP ${formatNumber(target.exp)} / ${formatNumber(need)}`,
        bar(target.exp, need),
        "",
        `📊 Limit: ${limit}`,
      ].join("\n"),
      { preview: { large: true, title: name, body: t("pf.previewBody", { status }), ...(thumbnail && { thumbnail }) } },
    );
  },
});
