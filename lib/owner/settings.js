import { db as store } from "../../lib/core/database.js";
import { bare, numberOf, truncate } from "../../lib/core/utils.js";
import { AI_MODELS } from "../../lib/ai/autoai.js";
import { ownerGender, petNames, setPetNames } from "../../lib/ai/owner.js";
import { MAX_LEVEL } from "../../lib/rpg/levels.js";
import { parseAmount, parseDuration } from "../../lib/rpg/redeem.js";
import { STAMINA_MAX, getRpg, statsOf } from "../../lib/rpg/rpg.js";
import { currentLang, tr } from "../../lib/i18n/i18n.js";

/*
 * Opsi milik owner untuk `.set owner <opsi> …` (dan singkatannya `.set <opsi> …`).
 * Dipakai plugins/owner/set.js; grup punya daftarnya sendiri di lib/group/settings.js.
 */

/* ── panggilan sayang: parser bersama untuk owner (.set owner) dan grup (.set group) ── */
const PET_LANGS = { id: "id", indo: "id", indonesia: "id", en: "en", eng: "en", english: "en", inggris: "en" };
const GENDER_WORDS = {
  cowok: "male", laki: "male", "laki-laki": "male", pria: "male", male: "male",
  cewek: "female", perempuan: "female", wanita: "female", female: "female",
};

// "id cowok sayangkuh, sayang" → { lang, gender, list, show }
export const parsePetname = (value) => {
  const tokens = String(value ?? "").trim().split(/\s+/).filter(Boolean);
  let lang = null;
  let gender = null;
  const rest = [];
  for (const tok of tokens) {
    const key = tok.toLowerCase();
    if (!lang && PET_LANGS[key]) { lang = PET_LANGS[key]; continue; }
    if (!gender && GENDER_WORDS[key]) { gender = GENDER_WORDS[key]; continue; }
    rest.push(tok);
  }
  const raw = rest.join(" ").trim();
  const reset = /^(reset|default|bawaan)$/i.test(raw);
  const list = reset ? [] : raw.split(",").map((x) => x.trim()).filter(Boolean);
  return { lang, gender, list, reset, show: !raw };
};

export const petnameSummary = (pfx = ".", source = store.settings, scope = "owner") => {
  const gender = ownerGender();
  const cmd = scope === "group" ? `${pfx}set group petname` : `${pfx}setowner petname`;
  const lines = [`💞 ${tr("Panggilan sayang owner", "Owner pet names")} (${gender === "female" ? "cewek" : "cowok"})`];
  for (const [code, label] of [["id", "Indonesia"], ["en", "English"]]) {
    for (const g of ["male", "female"]) {
      lines.push(`• ${label} ${g === "female" ? "cewek" : "cowok"}: ${petNames(code, g, source.petNames).join(", ")}`);
    }
  }
  lines.push(tr(`Ubah: ${cmd} [id|en] [cowok|cewek] <kata1, kata2> · ${cmd} reset`, `Change: ${cmd} [id|en] [cowok|cewek] <word1, word2> · ${cmd} reset`));
  if (scope !== "group") lines.push(tr(`Gender owner: ${pfx}setowner gender <cowok|cewek>`, `Owner gender: ${pfx}setowner gender <cowok|cewek>`));
  return lines.join("\n");
};

// Terapkan hasil parsePetname ke sebuah wadah (db.settings / record grup) lalu balas ringkasannya.
export const applyPetname = ({ value, source, pfx, scope = "owner" }) => {
  const parsed = parsePetname(value);
  if (parsed.show) return petnameSummary(pfx, source, scope);
  const gender = parsed.gender ?? ownerGender();
  const lang = parsed.lang ?? currentLang();
  setPetNames(source, gender, lang, parsed.list);
  const list = petNames(lang, gender, source.petNames).join(", ");
  const label = `${lang}${lang === "id" ? " (Indonesia)" : " (English)"}, ${gender === "female" ? "cewek" : "cowok"}`;
  return parsed.list.length
    ? tr(`✅ Panggilan sayang owner (${label}): ${list}`, `✅ Owner pet names (${label}): ${list}`)
    : tr(`✅ Panggilan sayang owner (${label}) kembali ke bawaan: ${list}`, `✅ Owner pet names (${label}) reset to default: ${list}`);
};

/* ── opsi owner: profil, AutoAI, perilaku bot ─────────────────────────── */
export const OWNER = {
  name: {
    aliases: ["nama"],
    help: "name <teks> — ganti nama profil bot",
    async run({ sock }, value) {
      if (!value) throw new Error(tr("Nama tidak boleh kosong.", "Name can't be empty."));
      await sock.updateProfileName(value);
      return tr(`✅ Nama profil bot: *${value}*`, `✅ Bot profile name: *${value}*`);
    },
  },
  bio: {
    aliases: ["status", "about", "info"],
    help: "bio <teks> — ganti info/bio bot (maks 139 karakter)",
    async run({ sock }, value) {
      const text = value.replace(/\s+/g, " ").trim();
      if (!text) throw new Error(tr("Bio tidak boleh kosong.", "Bio can't be empty."));
      if (text.length > 139) throw new Error(tr(`Bio maks 139 karakter (sekarang ${text.length}).`, `Bio is 139 chars max (now ${text.length}).`));
      try {
        await sock.updateProfileStatus(text);
      } catch (err) {
        throw new Error(tr(`Gagal mengganti bio: ${err.message || "tidak diketahui"}`, `Couldn't change bio: ${err.message || "unknown"}`));
      }
      return tr(`✅ Bio bot: ${text}`, `✅ Bot bio: ${text}`);
    },
  },
  pp: {
    aliases: ["foto"],
    help: "pp — kirim / reply gambar (pp hapus untuk menghapus)",
    async run({ sock, ctx }, value) {
      const me = bare(sock.user?.id);
      if (/^(hapus|remove|delete)$/i.test(value)) {
        await sock.removeProfilePicture(me);
        return tr("✅ Foto profil bot dihapus.", "✅ Bot profile picture removed.");
      }
      const media = await ctx.fetchMedia().catch(() => null);
      const buffer = media?.kind === "image" ? media.buffer : null;
      if (!buffer) throw new Error(tr("Kirim atau reply gambar.", "Send or reply to an image."));
      await sock.updateProfilePicture(me, buffer);
      return tr("✅ Foto profil bot diperbarui.", "✅ Bot profile picture updated.");
    },
  },

  /* ── AutoAI ── */
  persona: {
    aliases: ["aipersona", "karakter"],
    help: "persona <teks|reset> — karakter AutoAI (kosong = lihat saat ini)",
    async run({ db }, value) {
      if (!value) return `🎭 *Persona AutoAI*\n${db.settings.autoAiPersona ? truncate(db.settings.autoAiPersona, 1200) : tr("(bawaan: Rikka Takanashi)", "(default: Rikka Takanashi)")}`;
      if (/^(reset|default)$/i.test(value)) delete db.settings.autoAiPersona;
      else db.settings.autoAiPersona = value;
      db.save("settings");
      return /^(reset|default)$/i.test(value) ? tr("✅ Persona AutoAI kembali ke Rikka (bawaan).", "✅ AutoAI persona reset to Rikka (default).") : tr("✅ Persona AutoAI diganti.", "✅ AutoAI persona changed.");
    },
  },
  aimodel: {
    aliases: ["ai", "modelai"],
    get help() {
      return `aimodel <${AI_MODELS.join("|")}> — AI yang dipakai AutoAI`;
    },
    async run({ db }, value) {
      const name = value.toLowerCase();
      if (!name) return `🤖 AI AutoAI saat ini: *${db.settings.autoAiModel ?? "bansos"}*\nPilihan: ${AI_MODELS.join(", ")}`;
      if (!AI_MODELS.includes(name)) throw new Error(tr(`Pilih salah satu: ${AI_MODELS.join(", ")}`, `Pick one: ${AI_MODELS.join(", ")}`));
      db.settings.autoAiModel = name;
      db.save("settings");
      return tr(`✅ AutoAI sekarang memakai *${name}*.`, `✅ AutoAI now uses *${name}*.`);
    },
  },

  /* ── panggilan untuk owner (AutoAI) ── */
  gender: {
    aliases: ["kelamin", "jantina"],
    help: "gender <cowok|cewek> — gender owner, menentukan panggilan sayang (ganteng/cantik, handsome/beautiful)",
    async run({ db }, value) {
      const map = GENDER_WORDS;
      const pick = map[String(value ?? "").toLowerCase().trim()];
      if (!pick) {
        const now = ownerGender();
        return tr(`👤 Gender owner: *${now === "female" ? "cewek" : "cowok"}* (panggilan: ${petNames(undefined, now).join(", ")})\nUbah: gender cowok | gender cewek`, `👤 Owner gender: *${now}* (pet names: ${petNames(undefined, now).join(", ")})\nChange: gender male | gender female`);
      }
      db.settings.ownerGender = pick;
      db.save("settings");
      return tr(`✅ Gender owner: *${pick === "female" ? "cewek" : "cowok"}* (panggilan: ${petNames(undefined, pick).join(", ")})`, `✅ Owner gender: *${pick}* (pet names: ${petNames(undefined, pick).join(", ")})`);
    },
  },
  petname: {
    aliases: ["panggilan", "petnames", "sayang"],
    help: "petname [id|en] [cowok|cewek] <kata1, kata2|reset> — panggilan sayang owner",
    async run({ db, ctx }, value) {
      const out = applyPetname({ value, source: db.settings, pfx: ctx?.pfx });
      db.save("settings");
      return out;
    },
  },
  callname: {
    aliases: ["nickname"],
    help: "callname <nama|reset> — nama panggilan owner untuk AutoAI",
    async run({ db, config }, value) {
      if (!value) return tr(`📛 Nama panggilan owner: *${db.settings.ownerName || config.owner || "Owner"}*`, `📛 Owner call name: *${db.settings.ownerName || config.owner || "Owner"}*`);
      if (/^(reset|default)$/i.test(value)) delete db.settings.ownerName;
      else db.settings.ownerName = value.trim();
      db.save("settings");
      return tr(`✅ Nama panggilan owner: *${db.settings.ownerName || config.owner || "Owner"}*`, `✅ Owner call name: *${db.settings.ownerName || config.owner || "Owner"}*`);
    },
  },

  /* ── perilaku bot ── */
  autoread: {
    aliases: ["autobaca", "read"],
    help: "autoread <all|group|private|off> — tandai pesan masuk sudah dibaca",
    async run({ db, config }, value) {
      const choice = { all: "all", semua: "all", on: "all", group: "group", grup: "group", private: "private", pribadi: "private", off: false, mati: false }[value.toLowerCase()];
      if (choice === undefined) return `👀 Auto-read saat ini: *${config.features?.autoRead || "off"}* (all, group, private, off)`;
      (config.features ??= {}).autoRead = choice;
      (db.settings.features ??= {}).autoRead = choice;
      db.save("settings");
      return choice ? tr(`✅ Auto-read: *${choice}*`, `✅ Auto-read: *${choice}*`) : tr("✅ Auto-read dimatikan.", "✅ Auto-read off.");
    },
  },
  cardstyle: {
    aliases: ["gayakartu", "card"],
    help: "cardstyle <preview|image> — kartu sebagai link preview (bawaan) atau gambar biasa",
    async run({ db }, value) {
      const style = value.toLowerCase();
      if (!["preview", "image"].includes(style)) return tr(`🖼️ Gaya kartu saat ini: *${db.settings.cardStyle ?? "preview"}*\nPilihan: preview, image`, `🖼️ Current card style: *${db.settings.cardStyle ?? "preview"}*\nOptions: preview, image`);
      db.settings.cardStyle = style;
      db.save("settings");
      return tr(`✅ Kartu sekarang dikirim sebagai *${style === "preview" ? "link preview besar" : "gambar biasa"}*.`, `✅ Cards are now sent as *${style}*.`);
    },
  },
  mode: {
    aliases: [],
    help: "mode <self|public> — self = hanya owner yang bisa pakai bot",
    async run({ db }, value) {
      const mode = String(value).toLowerCase();
      if (!["self", "public"].includes(mode)) throw new Error(tr("Pilih: self atau public.", "Choose: self or public."));
      db.settings.selfMode = mode === "self";
      db.save("settings");
      return tr(`✅ Mode bot: *${mode.toUpperCase()}*`, `✅ Bot mode: *${mode.toUpperCase()}*`);
    },
  },
};

/* ── set nilai pemain (owner): .set owner <limit|gold|diamond|bank|level|rpglevel|exp|xp|hp|stamina|premium> [@tag] <angka|+n|-n|max> ── */
const RPG_MAX = 100;
// field: [ambil nilai, tulis nilai, batas bawah, batas atas]
const FIELDS = {
  limit: { aliases: ["limitku"], get: (u) => u.limit ?? 0, put: (u, v) => (u.limit = v), min: 0, max: 999_999_999 },
  gold: { aliases: ["koin", "dompet"], get: (u) => getRpg(u).gold, put: (u, v) => (getRpg(u).gold = v), min: 0, max: 999_999_999_999 },
  diamond: { aliases: ["berlian", "dm"], get: (u) => getRpg(u).diamond, put: (u, v) => (getRpg(u).diamond = v), min: 0, max: 999_999_999 },
  bank: { aliases: ["saldo", "tabungan"], get: (u) => getRpg(u).bank, put: (u, v) => (getRpg(u).bank = v), min: 0, max: 999_999_999_999 },
  level: { aliases: ["lvl", "levelbot"], get: (u) => u.level ?? 1, put: (u, v) => { u.level = v; u.exp = 0; }, min: 1, max: MAX_LEVEL },
  rpglevel: { aliases: ["rpglvl", "levelrpg"], get: (u) => getRpg(u).lvl, put: (u, v) => { const r = getRpg(u); r.lvl = v; r.xp = 0; r.hp = statsOf(r).maxHp; }, min: 1, max: RPG_MAX },
  exp: { aliases: ["expbot"], get: (u) => u.exp ?? 0, put: (u, v) => (u.exp = v), min: 0, max: 999_999_999 },
  xp: { aliases: ["rpgxp"], get: (u) => getRpg(u).xp, put: (u, v) => (getRpg(u).xp = v), min: 0, max: 999_999_999 },
  hp: { aliases: ["darah"], get: (u) => getRpg(u).hp, put: (u, v) => (getRpg(u).hp = v), min: 1, max: 999_999 },
  stamina: { aliases: ["energi"], get: (u) => getRpg(u).stamina, put: (u, v) => { const r = getRpg(u); r.stamina = v; r.t = Date.now(); }, min: 0, max: STAMINA_MAX },
};
const playerField = (name, field) => ({
  aliases: field.aliases,
  help: `${name} [@tag] <angka|+n|-n|max> — ubah ${name} pemain (tanpa tag = dirimu)`,
  async run({ ctx }, value) {
    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
    const token = value.split(/\s+/).find((x) => x && !x.startsWith("@"));
    if (!token) throw new Error(tr(`Format: .set ${name} [@tag] <angka|+n|-n|max>`, `Usage: .set ${name} [@tag] <number|+n|-n|max>`));
    const user = store.user(targetId), before = field.get(user);
    let next;
    if (/^(max|maks|full)$/i.test(token)) next = field.max;
    else {
      const sign = /^[+-]/.test(token) ? token[0] : "", n = parseAmount(token.replace(/^[+-]/, ""));
      if (n === null) throw new Error(tr("Angka tidak valid.", "Invalid number."));
      next = sign === "+" ? before + n : sign === "-" ? before - n : n;
    }
    next = Math.min(field.max, Math.max(field.min, Math.round(next)));
    field.put(user, next);
    store.save("users");
    return tr(`✅ ${name} @${numberOf(targetId)}: ${before} → *${next}*`, `✅ ${name} for @${numberOf(targetId)}: ${before} → *${next}*`);
  },
});
export const PLAYER_OPTIONS = Object.fromEntries(Object.entries(FIELDS).map(([name, f]) => [name, playerField(name, f)]));
PLAYER_OPTIONS.premium = {
  aliases: ["prem", "vip"],
  help: "premium [@tag] <hari|perm|off> — atur premium pemain",
  async run({ ctx }, value) {
    const targetId = ctx.mentionedJid[0] ?? ctx.quotedSender ?? ctx.senderId;
    const token = value.split(/\s+/).find((x) => x && !x.startsWith("@"));
    if (!token) throw new Error(tr("Format: .set premium [@tag] <hari|perm|off>", "Usage: .set premium [@tag] <days|perm|off>"));
    const user = store.user(targetId);
    if (/^(off|mati|0)$/i.test(token)) user.premium = { on: false, expiredAt: 0 };
    else {
      const ms = parseDuration(token);
      if (ms === null) throw new Error(tr("Durasi tidak valid.", "Invalid duration."));
      user.premium = { on: true, expiredAt: ms < 0 ? 0 : Date.now() + ms };
    }
    store.save("users");
    return tr(`✅ Premium @${numberOf(targetId)}: ${user.premium.on ? (user.premium.expiredAt ? "aktif" : "permanen") : "mati"}`, `✅ Premium for @${numberOf(targetId)}: ${user.premium.on ? (user.premium.expiredAt ? "active" : "permanent") : "off"}`);
  },
};

// Cari opsi berdasarkan nama atau alias.
export const findOwnerOption = (name) => {
  const key = String(name ?? "").toLowerCase();
  return Object.entries(OWNER).find(([k, v]) => k === key || v.aliases.includes(key))?.[1];
};

export const findPlayerOption = (name) => {
  const key = String(name ?? "").toLowerCase();
  return Object.entries(PLAYER_OPTIONS).find(([k, v]) => k === key || v.aliases.includes(key))?.[1];
};

export const findOwnerSetting = (name) => findOwnerOption(name) ?? findPlayerOption(name);

export const ownerHelp = (pfx) =>
  [
    tr(`👑 *Setelan owner* — ${pfx}setowner <opsi> <nilai>`, `👑 *Owner settings* — ${pfx}setowner <option> <value>`),
    "",
    ...Object.values(OWNER).map((o) => `• ${pfx}setowner ${o.help}`),
    ...Object.values(PLAYER_OPTIONS).map((o) => `• ${pfx}setowner ${o.help}`),
  ].join("\n");
