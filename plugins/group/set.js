import { definePlugin } from "../../lib/core/plugins.js";
import { groups } from "../../lib/group/groups.js";
import { applyPetname, findOwnerSetting, ownerHelp } from "../../lib/owner/settings.js";
import { t as tl, tr } from "../../lib/i18n/i18n.js";

/*
 * .set group <opsi> <nilai>  (+ singkatan .setwelcome / .setgoodbye / .setname / .setdesc / .setppgc …)
 *   → mengatur grup ini (admin grup; bot harus admin untuk opsi yang mengubah grup).
 * Opsi akun bot / owner dipisah ke plugins/owner/set.js (.set owner …).
 */

const LIMIT_SUBJECT = 100;
const LIMIT_DESC = 2048;
const EPHEMERAL = { off: 0, mati: 0, "24h": 86_400, "1d": 86_400, "7d": 604_800, "90d": 7_776_000 };

const choice = (value, map) => map[String(value ?? "").toLowerCase()];
const ADMIN_ALL = { admin: "admin", all: "all", semua: "all", member: "all" };
const ON_OFF = { on: true, off: false, aktif: true, mati: false };

const photoOf = async (ctx) => {
  const media = await ctx.fetchMedia().catch(() => null);
  return media?.kind === "image" ? media.buffer : null;
};

// bot: true = bot harus admin grup
const GROUP = {
  name: {
    aliases: ["nama", "subject", "judul"],
    bot: true,
    help: "name <teks> — ganti nama grup",
    async run({ sock, ctx }, value) {
      if (!value) throw new Error(tl("st4.1"));
      if (value.length > LIMIT_SUBJECT) throw new Error(tl("st4.2", { LIMIT_SUBJECT }));
      await sock.groupUpdateSubject(ctx.chatId, value);
      return tl("st4.3", { value });
    },
  },
  desc: {
    aliases: ["deskripsi", "description"],
    bot: true,
    help: "desc <teks|-> — ganti deskripsi (- untuk menghapus)",
    async run({ sock, ctx }, value) {
      if (!value) throw new Error(tl("st4.4"));
      if (value.length > LIMIT_DESC) throw new Error(tl("st4.5", { LIMIT_DESC }));
      await sock.groupUpdateDescription(ctx.chatId, value === "-" ? undefined : value);
      return value === "-" ? tl("st4.6") : tl("st4.7");
    },
  },
  pp: {
    aliases: ["foto", "icon", "ppgc"],
    bot: true,
    help: "pp — kirim / reply gambar (pp hapus untuk menghapus foto)",
    async run({ sock, ctx }, value) {
      if (/^(hapus|remove|delete)$/i.test(value)) {
        await sock.removeProfilePicture(ctx.chatId);
        return tl("st4.8");
      }
      const buffer = await photoOf(ctx);
      if (!buffer) throw new Error(tl("st4.9"));
      await sock.updateProfilePicture(ctx.chatId, buffer);
      return tl("st4.10");
    },
  },
  welcome: {
    aliases: ["sambutan"],
    help: "welcome <teks|reset> — pesan anggota masuk",
    async run({ ctx, chat, db }, value) {
      if (!value) return tl("st4.12", { v: chat.sWelcome || tl("st4.11"), pfx: ctx.pfx, pfx1: ctx.pfx });
      chat.sWelcome = /^(reset|default)$/i.test(value) ? "" : value;
      db.save("groups");
      return chat.sWelcome ? tl("st4.14", { v: chat.welcome ? "" : tl("st4.13", { pfx: ctx.pfx }) }) : tl("st4.15");
    },
  },
  goodbye: {
    aliases: ["bye", "perpisahan"],
    help: "goodbye <teks|reset> — pesan anggota keluar",
    async run({ ctx, chat, db }, value) {
      if (!value) return tl("st4.17", { v: chat.sBye || tl("st4.16"), pfx: ctx.pfx, pfx1: ctx.pfx });
      chat.sBye = /^(reset|default)$/i.test(value) ? "" : value;
      db.save("groups");
      return chat.sBye ? tl("st4.19", { v: chat.goodbye ? "" : tl("st4.18", { pfx: ctx.pfx }) }) : tl("st4.20");
    },
  },
  chat: {
    aliases: ["mode", "kirim"],
    bot: true,
    help: "chat <admin|all> — siapa yang boleh kirim pesan",
    async run({ sock, ctx }, value) {
      const mode = choice(value, ADMIN_ALL);
      if (!mode) throw new Error(tl("st4.21"));
      groups.silence(ctx.chatId);
      await sock.groupSettingUpdate(ctx.chatId, mode === "admin" ? "announcement" : "not_announcement");
      return mode === "admin" ? tl("st4.22") : tl("st4.23");
    },
  },
  edit: {
    aliases: ["info", "ubah"],
    bot: true,
    help: "edit <admin|all> — siapa yang boleh ubah info grup",
    async run({ sock, ctx }, value) {
      const mode = choice(value, ADMIN_ALL);
      if (!mode) throw new Error(tl("st4.24"));
      await sock.groupSettingUpdate(ctx.chatId, mode === "admin" ? "locked" : "unlocked");
      return mode === "admin" ? tl("st4.25") : tl("st4.26");
    },
  },
  add: {
    aliases: ["tambah", "member"],
    bot: true,
    help: "add <admin|all> — siapa yang boleh tambah anggota",
    async run({ sock, ctx }, value) {
      const mode = choice(value, ADMIN_ALL);
      if (!mode) throw new Error(tl("st4.27"));
      await sock.groupMemberAddMode(ctx.chatId, mode === "admin" ? "admin_add" : "all_member_add");
      return mode === "admin" ? tl("st4.28") : tl("st4.29");
    },
  },
  approval: {
    aliases: ["persetujuan", "join"],
    bot: true,
    help: "approval <on|off> — persetujuan admin untuk anggota baru",
    async run({ sock, ctx }, value) {
      const on = choice(value, ON_OFF);
      if (on === undefined) throw new Error(tl("st4.30"));
      await sock.groupJoinApprovalMode(ctx.chatId, on ? "on" : "off");
      return on ? tl("st4.31") : tl("st4.32");
    },
  },
  ephemeral: {
    aliases: ["sementara", "disappearing"],
    bot: true,
    help: "ephemeral <off|24h|7d|90d> — pesan sementara",
    async run({ sock, ctx }, value) {
      const seconds = choice(value, EPHEMERAL);
      if (seconds === undefined) throw new Error(tl("st4.33"));
      await sock.groupToggleEphemeral(ctx.chatId, seconds);
      return seconds ? tl("st4.34", { value }) : tl("st4.35");
    },
  },
  petname: {
    aliases: ["panggilansayang", "sayang"],
    help: "petname [id|en] [cowok|cewek] <kata1, kata2|reset> — panggilan sayang owner khusus grup ini",
    async run({ ctx, chat, db }, value) {
      const out = applyPetname({ value, source: chat, pfx: ctx.pfx, scope: "group" });
      db.save("groups");
      return out;
    },
  },
};

const PRESETS = {
  setwelcome: "group welcome",
  setgoodbye: "group goodbye",
  setbye: "group goodbye",
  setname: "group name",
  setnamegc: "group name",
  setdesc: "group desc",
  setdeskripsi: "group desc",
  setppgc: "group pp",
};

const find = (name) => {
  const key = String(name ?? "").toLowerCase();
  return Object.entries(GROUP).find(([k, v]) => k === key || v.aliases.includes(key))?.[1];
};

const helpText = (pfx) =>
  [
    tl("st3.1", { pfx }),
    "",
    tl("st3.2"),
    ...Object.values(GROUP).map((o) => tl("st3.3", { pfx, help: o.help })),
    "",
    tr(`👑 Setelan owner: ${pfx}set owner <opsi> <nilai> (atau ${pfx}setowner …)`, `👑 Owner settings: ${pfx}set owner <option> <value> (or ${pfx}setowner …)`),
    "",
    tl("st3.7", { pfx, pfx1: pfx, pfx2: pfx, pfx3: pfx, pfx4: pfx }),
    tl("st3.8", { pfx, pfx1: pfx }),
  ].join("\n");

export default definePlugin({
  name: "set",
  ownHelp: true,
  aliases: ["setting", "atur", ...Object.keys(PRESETS)],
  category: "group",
  description: "Atur grup ini (.set group …) — pengaturan bot/owner: .set owner …",
  usage: "set group <opsi> <nilai>",
  async run(env) {
    const { ctx, role, group } = env;

    // Singkatan: .setwelcome, .setgoodbye, .setname, .setdesc, .setppgc → ".set group <opsi> …"
    const preset = PRESETS[ctx.command];
    if (preset) ctx.argsStr = `${preset} ${ctx.argsStr}`.trim();

    const match = ctx.argsStr.match(/^(\S+)(?:\s+(\S+))?(?:\s+([\s\S]*))?$/);
    const [scope, option, value = ""] = match ? [match[1].toLowerCase(), match[2], (match[3] ?? "").trim()] : [];

    // .set owner … → setelan bot/owner (dipisah dari grup; sama dengan .setowner …)
    if (["owner", "bot"].includes(scope)) {
      if (!role.owner) return ctx.reply(tl("st4.65"));
      if (!option) return ctx.reply(ownerHelp(ctx.pfx));
      const entry = findOwnerSetting(option);
      if (!entry) return ctx.reply(tr(`❌ Opsi *${option}* tidak ada.\n\n${ownerHelp(ctx.pfx)}`, `❌ Unknown option *${option}*.\n\n${ownerHelp(ctx.pfx)}`));
      try {
        return await ctx.reply(await entry.run(env, value));
      } catch (err) {
        return ctx.reply(`❌ ${err.message}`);
      }
    }

    if (scope !== "group" && scope !== "grup") return ctx.reply(helpText(ctx.pfx));
    if (!option) return ctx.reply(helpText(ctx.pfx));

    if (!ctx.isGroup) return ctx.reply(tl("grp.set.2"));
    const entry = find(option);
    if (!entry) return ctx.reply(tl("grp.set.3", { option, v: helpText(ctx.pfx) }));

    const { isAdmin, isBotAdmin } = await group();
    if (!isAdmin && !role.owner) return ctx.reply(tl("grp.set.4"));
    if (entry.bot && !isBotAdmin) return ctx.reply(tl("grp.set.5"));

    try {
      await ctx.reply(await entry.run(env, value));
    } catch (err) {
      await ctx.reply(`❌ ${err.message}`);
    }
  },
});
