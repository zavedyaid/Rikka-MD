import { definePlugin } from "../../lib/core/plugins.js";
import { groups, botIdentities } from "../../lib/group/groups.js";
import { mentionJid, PARTICIPANT_STATUS, findParticipant, identitiesOf, isOwnerParticipant, normalizeNumber, tag, targetsOf } from "../../lib/rpg/targets.js";
import { numberOf, toPn } from "../../lib/core/utils.js";
import { t as tl, lex } from "../../lib/i18n/i18n.js";

export const INVITE = "https://chat.whatsapp.com/";


// Shared helpers from member.js
export const isBot = (sock, participant) => {
  const mine = botIdentities(sock);
  return identitiesOf(participant).some((id) => mine.includes(id));
};

export const statusOf = (entry) => String(entry?.status ?? "200");

export const okStatus = (entry) => statusOf(entry) === "200";

export const apply = async ({ sock, ctx }, action, jids, skipped, doneText) => {
  const mentions = [...jids, ...skipped.map((s) => s.jid)];
  const lines = [];
  let done = 0;

  if (jids.length) {
    const result = await sock.groupParticipantsUpdate(ctx.chatId, jids, action);
    for (const [i, jid] of jids.entries()) {
      const entry = result?.find((r) => [r.jid, r.content?.attrs?.jid].includes(jid)) ?? result?.[i];
      if (okStatus(entry)) {
        done++;
        lines.push(`✅ ${tag(jid)} ${doneText}`);
      } else {
        lines.push(`❌ ${tag(jid)} — ${PARTICIPANT_STATUS[statusOf(entry)] ?? tl("ps.unknown", { code: statusOf(entry) })}`);
      }
    }
    groups.forget(ctx.chatId);
  }
  for (const { jid, reason } of skipped) lines.push(`⚠️ ${tag(jid)} — ${reason}`);

  await ctx.reply(lines.join("\n"), { mentions, quoted: false, preview: {} });
  return done;
};

export const usage = (ctx, name, extra = "") =>
  ctx.reply(tl("grp.member.1", { prefix: ctx.pfx, name, extra }));


// Shared helpers from toggle.js
export const GROUP_FEATURES = {
  welcome: {
    aliases: ["sambutan"],
    help: "Sambutan anggota masuk (teks: .set group welcome)",
    get: (chat) => chat.welcome,
    set: (chat, on) => (chat.welcome = on),
  },
  goodbye: {
    aliases: ["bye", "perpisahan"],
    help: "Pesan anggota keluar / dikeluarkan (teks: .set group goodbye)",
    get: (chat) => chat.goodbye,
    set: (chat, on) => (chat.goodbye = on),
  },
  adminnotif: {
    aliases: ["promote", "demote", "notifadmin", "notif"],
    help: "Notif saat ada yang dijadikan / dicabut admin",
    get: (chat) => chat.adminNotif,
    set: (chat, on) => (chat.adminNotif = on),
  },
  ownergreet: {
    aliases: ["sapaowner", "sapaanowner"],
    help: "Bot menyapa saat owner chat di grup ini",
    get: (chat) => chat.ownerGreet !== false,
    set: (chat, on) => (chat.ownerGreet = on),
  },
  autoai: {
    aliases: ["ai"],
    help: "AutoAI Rikka membalas otomatis di grup ini (khusus owner)",
    ownerOnly: true,
    get: (chat) => chat.autoAi,
    set: (chat, on) => (chat.autoAi = on),
  },
  antilink: {
    aliases: ["anti-link"],
    help: "Hapus link & keluarkan setelah 3x peringatan (bot harus admin)",
    needsBotAdmin: true,
    get: (chat) => chat.antiLink,
    set: (chat, on) => (chat.antiLink = on),
  },
  antispam: {
    aliases: ["anti-spam", "spam"],
    help: "Hapus pesan banjir (spam) otomatis & keluarkan setelah 3x peringatan (bot harus admin)",
    needsBotAdmin: true,
    get: (chat) => chat.antiSpam,
    set: (chat, on) => (chat.antiSpam = on),
  },
  delete: {
    aliases: ["antidelete", "antihapus"],
    help: "Tampilkan pesan yang dihapus anggota",
    get: (chat) => chat.delete,
    set: (chat, on) => (chat.delete = on),
  },
  bot: {
    aliases: ["botaktif"],
    help: "Bot merespons di grup ini (khusus owner)",
    ownerOnly: true,
    get: (chat) => !chat.isBanned,
    set: (chat, on) => (chat.isBanned = !on),
  },
};

export const OWNER_FEATURES = {
  selfmode: {
    aliases: ["self"],
    help: "Hanya owner yang bisa memakai bot",
    get: ({ db, config }) => db.settings.selfMode ?? config.features?.selfMode ?? false,
    set: ({ db }, on) => {
      db.settings.selfMode = on;
      db.save("settings");
    },
  },
  autoai: {
    aliases: ["ai"],
    help: "AutoAI Rikka membalas otomatis di chat pribadi",
    get: ({ db }) => Boolean(db.settings.autoAi),
    set: ({ db }, on) => {
      db.settings.autoAi = on;
      db.save("settings");
    },
  },
  autoread: {
    aliases: ["read", "autobaca"],
    help: "Tandai pesan masuk sudah dibaca (grup & pribadi). Atur cakupan: .set owner autoread <all|group|private>",
    get: ({ config }) => Boolean(config.features?.autoRead),
    set: ({ db, config }, on) => {
      const value = on ? (config.features?.autoRead || "all") : false;
      (config.features ??= {}).autoRead = value;
      (db.settings.features ??= {}).autoRead = value;
      db.save("settings");
    },
  },
  anticall: {
    aliases: [],
    help: "Tolak panggilan masuk",
    key: "antiCall",
  },
  statusreact: {
    aliases: ["reactstatus"],
    help: "Lihat & beri reaksi otomatis ke status",
    key: "statusReact",
  },
  cmdsuggest: {
    aliases: ["suggest"],
    help: "Saran command bila salah ketik",
    key: "cmdSuggest",
  },
  limitnotice: {
    aliases: ["limitinfo", "pesanlimit"],
    help: "Kabari sisa limit setiap kali limit terpakai",
    key: "limitNotice",
  },
  levelup: {
    aliases: ["levelupnotif"],
    help: "Notifikasi naik level",
    key: "levelUpNotif",
  },
};

export const mark = (on) => (on ? "✅" : "❌");

export const listing = (env) => {
  const { ctx, chat, role, config } = env;
  const out = [];
  if (ctx.isGroup && chat) {
    out.push(tl("tg4.1"));
    for (const [name, f] of Object.entries(GROUP_FEATURES)) {
      out.push(`${mark(f.get(chat))} ${name} — ${lex(f.help)}`);
    }
    out.push(tl("tg4.2", { pfx: ctx.pfx, pfx1: ctx.pfx }));
  }
  if (role.owner) {
    if (out.length) out.push("");
    out.push(tl("tg4.3"));
    for (const [name, f] of Object.entries(OWNER_FEATURES)) {
      out.push(`${mark(f.get ? f.get(env) : Boolean(config?.features?.[f.key]))} ${name} — ${lex(f.help)}`);
    }
    out.push(tl("tg4.4", { pfx: ctx.pfx, pfx1: ctx.pfx }));
  }
  if (!out.length) out.push(tl("tg3.1"));
  return out.join("\n");
};

// Cari fitur di tabel FEATURES berdasarkan nama atau alias → [nama, definisi] atau null.
const find = (features, name) => {
  const key = String(name ?? "").toLowerCase().trim();
  for (const [k, f] of Object.entries(features)) {
    if (k === key || f.aliases?.some((a) => a === key)) return [k, f];
  }
  return null;
};

export const toggle = (on) => async (env) => {
  const { ctx, chat, role, db, group } = env;
  let args = [...ctx.args];
  const scope = ["owner", "group", "grup"].includes(args[0]?.toLowerCase()) ? args.shift().toLowerCase() : null;
  const name = args[0];

  if (!name) return ctx.reply(tl("tg3.2", { v: on ? "ON" : "OFF", v1: listing(env) }));

  // Fitur owner: eksplisit (`owner`), di chat pribadi, atau owner menyebut fitur bot di dalam grup
  const asOwner =
    scope === "owner" ||
    (!scope && !ctx.isGroup) ||
    (!scope && role.owner && !find(GROUP_FEATURES, name) && find(OWNER_FEATURES, name));
  if (asOwner) {
    if (!role.owner) return ctx.reply(tl("tg3.3"));
    const hit = find(OWNER_FEATURES, name);
    if (!hit) return ctx.reply(tl("grp.toggle.1", { name, v: listing(env) }));
    const [label, feature] = hit;
    // Fitur berbasis config.features (key): dibaca/ditulis langsung ke config (berlaku runtime).
    if (feature.key) {
      const cur = Boolean(env.config?.features?.[feature.key]);
      if (cur === on) return ctx.reply(tl("grp.toggle.4", { label, v: on ? tl("grp.toggle.2") : tl("grp.toggle.3") }));
      config.features ??= {};
      config.features[feature.key] = on;
      return ctx.reply(tl("grp2.toggle.1", { v: mark(on), label, v1: on ? tl("grp.toggle.5") : tl("grp.toggle.6") }));
    }
    if (feature.get(env) === on) return ctx.reply(tl("grp.toggle.4", { label, v: on ? tl("grp.toggle.2") : tl("grp.toggle.3") }));
    feature.set(env, on);
    return ctx.reply(tl("grp2.toggle.1", { v: mark(on), label, v1: on ? tl("grp.toggle.5") : tl("grp.toggle.6") }));
  }

  // Fitur grup
  if (!ctx.isGroup) return ctx.reply(tl("grp.toggle.7"));
  const hit = find(GROUP_FEATURES, name);
  if (!hit) return ctx.reply(tl("grp.toggle.8", { name, v: listing(env) }));

  const [label, feature] = hit;
  const { isAdmin, isBotAdmin } = await group();
  if (feature.ownerOnly ? !role.owner : !isAdmin && !role.owner) {
    return ctx.reply(feature.ownerOnly ? tl("grp.toggle.9") : tl("grp.toggle.10"));
  }
  if (feature.get(chat) === on) return ctx.reply(tl("grp.toggle.13", { label, v: on ? tl("grp.toggle.11") : tl("grp.toggle.12") }));

  feature.set(chat, on);
  db.save("groups");

  const warn = on && feature.needsBotAdmin && !isBotAdmin ? tl("tg4.5") : "";
  await ctx.reply(tl("grp2.toggle.2", { v: mark(on), label, v1: on ? tl("grp.toggle.14") : tl("grp.toggle.15"), warn }));
};
