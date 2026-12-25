import { config } from "../core/config.js";
import { db } from "../core/database.js";
import { logger } from "../core/logger.js";
import { t, translate, validLang } from "../i18n/i18n.js";
import { numberOf } from "../core/utils.js";

/*
 * Profil pengguna: ubah data diri lewat `.profile set <opsi> <nilai>` dan ucapan ulang tahun.
 *
 * Data tersimpan di user.reg (sama dengan hasil .register):
 *   name, age, gender, sn, no, at   → dari .register
 *   birthday                        → "MM-DD" (tanggal & bulan; tahun opsional di reg.birthYear)
 *   bio                             → teks singkat bebas (maks 120 huruf)
 *
 * Ucapan ulang tahun: scheduler (main.js) memanggil announceBirthdays() tiap menit;
 * hanya terkirim sekali per tahun per pengguna (db.settings.birthdayGreeted).
 */

const MAX_BIO = 120;
const MAX_NAME = 24;

// "17-08", "17/08/2001", "2001-08-17", "17 Agustus 2001", "17 agustus" → { month, day, year? }
const MONTHS = {
  januari: 1, january: 1, jan: 1,
  februari: 2, february: 2, feb: 2,
  maret: 3, march: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, june: 6, jun: 6,
  juli: 7, july: 7, jul: 7,
  agustus: 8, august: 8, agu: 8, ags: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, october: 10, okt: 10, oct: 10,
  november: 11, nopember: 11, nov: 11,
  desember: 12, december: 12, des: 12, dec: 12,
};

const validDate = (month, day, year) => {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (year !== undefined) {
    if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) return false;
    const d = new Date(Date.UTC(year, month - 1, day));
    return d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
  }
  // tanpa tahun: pakai tahun kabisat supaya 29 Februari diterima
  const d = new Date(Date.UTC(2024, month - 1, day));
  return d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
};

export const parseBirthday = (input) => {
  const raw = String(input ?? "").trim().toLowerCase();
  if (!raw) return null;

  // 17-08-2001 / 17/8/2001 / 17.08.2001
  let m = raw.match(/^(\d{1,2})[\s./-]+(\d{1,2})(?:[\s./-]+(\d{4}))?$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = m[3] ? Number(m[3]) : undefined;
    return validDate(month, day, year) ? { month, day, ...(year ? { year } : {}) } : null;
  }

  // 2001-08-17 (ISO)
  m = raw.match(/^(\d{4})[\s./-]+(\d{1,2})[\s./-]+(\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    return validDate(month, day, year) ? { month, day, year } : null;
  }

  // 17 agustus 2001 / 17 agustus
  m = raw.match(/^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/);
  if (m && MONTHS[m[2]]) {
    const day = Number(m[1]);
    const month = MONTHS[m[2]];
    const year = m[3] ? Number(m[3]) : undefined;
    return validDate(month, day, year) ? { month, day, ...(year ? { year } : {}) } : null;
  }

  // 17-08 (tanpa tahun) sudah tertangani di regex pertama
  return null;
};

export const formatBirthday = (b) => {
  if (!b?.month || !b?.day) return "";
  const dd = String(b.day).padStart(2, "0");
  const mm = String(b.month).padStart(2, "0");
  return b.year ? `${dd}-${mm}-${b.year}` : `${dd}-${mm}`;
};

// Tanggal hari ini di zona waktu bot → { month, day, year }
export const todayParts = (timeZone = config.timezone) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
};

export const isBirthdayToday = (user, timeZone = config.timezone) => {
  const b = user?.reg?.birthday;
  if (!b?.month || !b?.day) return false;
  const today = todayParts(timeZone);
  return b.month === today.month && b.day === today.day;
};

// Umur dari tanggal lahir (kalau tahun diisi).
export const ageFromBirthday = (b, timeZone = config.timezone) => {
  if (!b?.year) return null;
  const today = todayParts(timeZone);
  let age = today.year - b.year;
  if (today.month < b.month || (today.month === b.month && today.day < b.day)) age -= 1;
  return age >= 0 ? age : null;
};

export const bioOf = (user) => String(user?.reg?.bio ?? "").trim();

/* ── opsi yang bisa diubah lewat .profile set ───────────────────────────── */
export const PROFILE_FIELDS = {
  name: {
    label: "Nama",
    parse: (value) => {
      const name = String(value ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
      if (name.length < 2 || name.length > MAX_NAME || !/[\p{L}\p{N}]/u.test(name)) return null;
      return name;
    },
    apply: (user, value) => {
      user.reg.name = value;
    },
    show: (user) => user.reg.name,
  },
  age: {
    label: "Umur",
    parse: (value) => {
      const n = Number(String(value ?? "").match(/\d{1,3}/)?.[0]);
      return Number.isInteger(n) && n >= 5 && n <= 99 ? n : null;
    },
    apply: (user, value) => {
      user.reg.age = value;
    },
    show: (user) => String(user.reg.age ?? "-"),
  },
  gender: {
    label: "Gender",
    parse: (value) => {
      const s = String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
      if (/^(male|m|l|laki|lakilaki|pria|cowok|cowo|cwo|boy)$/.test(s)) return "Male";
      if (/^(female|f|p|perempuan|wanita|cewek|cewe|cwe|girl)$/.test(s)) return "Female";
      return null;
    },
    apply: (user, value) => {
      user.reg.gender = value;
    },
    show: (user) => user.reg.gender,
  },
  birthday: {
    label: "Tanggal lahir",
    parse: (value) => parseBirthday(value),
    apply: (user, value) => {
      user.reg.birthday = { month: value.month, day: value.day };
      if (value.year) user.reg.birthYear = value.year;
      else delete user.reg.birthYear;
    },
    show: (user) => formatBirthday({ ...user.reg.birthday, year: user.reg.birthYear }),
  },
  bio: {
    label: "Bio",
    parse: (value) => {
      const bio = String(value ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
      if (!bio) return null;
      return bio.slice(0, MAX_BIO);
    },
    apply: (user, value) => {
      user.reg.bio = value;
    },
    show: (user) => bioOf(user),
  },
};

export const profileHelp = (prefix) =>
  [
    `*Ubah profil* — ketik \`${prefix}profile set <opsi> <nilai>\``,
    "",
    ...Object.entries(PROFILE_FIELDS).map(([key, f]) => `• *${key}* — ${f.label}`),
    "",
    `Contoh: ${prefix}profile set birthday 17-08-2001`,
    `Contoh: ${prefix}profile set bio "suka kopi"`,
  ].join("\n");

// Terapkan satu perubahan. Mengembalikan { ok, message }.
export const setProfileField = (user, field, value) => {
  const key = String(field ?? "").toLowerCase();
  const spec = PROFILE_FIELDS[key];
  if (!spec) return { ok: false, message: t("pf.setUnknown", { field: key }) };
  const parsed = spec.parse(value);
  if (parsed === null || parsed === undefined) return { ok: false, message: t("pf.setBad", { field: key }) };
  spec.apply(user, parsed);
  db.save("users");
  return { ok: true, message: t("pf.setOk", { field: key, value: spec.show(user) }) };
};

/* ── ucapan ulang tahun ─────────────────────────────────────────────────── */
// Dipanggil scheduler tiap menit. Mengucapkan selamat ulang tahun:
//   • DM ke pengguna itu sendiri (bahasa: .lang pribadinya → default bot)
//   • di SETIAP grup tempat dia jadi anggota (bahasa: .lang grup itu)
// Sekali per tahun per pengguna (db.settings.birthdayGreeted[jid] = "2026").
// Mengembalikan jumlah pesan yang terkirim.

// Peta grup → anggota (jid ternormalisasi). Di-cache 10 menit: groupFetchAllParticipating
// memanggil server dan mengembalikan semua grup sekaligus.
let groupCache = { at: 0, map: null };
const GROUP_TTL = 10 * 60_000;

const groupsOfMember = async (sock) => {
  if (groupCache.map && Date.now() - groupCache.at < GROUP_TTL) return groupCache.map;
  try {
    const all = await sock.groupFetchAllParticipating();
    const map = new Map(); // jid anggota → Set<groupJid>
    for (const [gid, meta] of Object.entries(all ?? {})) {
      for (const p of meta?.participants ?? []) {
        for (const id of [p.id, p.phoneNumber, p.lid]) {
          if (!id) continue;
          const key = String(id).split("@")[0];
          if (!map.has(key)) map.set(key, new Set());
          map.get(key).add(gid);
        }
      }
    }
    groupCache = { at: Date.now(), map };
    return map;
  } catch (err) {
    logger.warn(`birthday: groupFetchAllParticipating gagal — ${err.message}`);
    return groupCache.map ?? new Map();
  }
};

export const announceBirthdays = async (sock) => {
  if (!sock) return 0;
  const today = todayParts();
  const year = String(today.year);
  const greeted = (db.settings.birthdayGreeted ??= {});
  const memberGroups = await groupsOfMember(sock);
  let sent = 0;

  for (const [jid, user] of Object.entries(db.users)) {
    if (!isBirthdayToday(user)) continue;
    if (greeted[jid] === year) continue;

    const name = user.reg?.name || user.name || numberOf(jid);
    const age = ageFromBirthday({ ...user.reg.birthday, year: user.reg.birthYear });
    const vars = { name, age: age ? ` (${age})` : "", p: "." };
    const number = String(jid).split("@")[0];
    let delivered = false;

    // 1) DM — bahasa pribadi pengguna.
    try {
      const lang = validLang(user.lang) ?? undefined;
      const text = translate(lang ?? "en", "pf.birthdayGreet", vars);
      await sock.sendMessage(jid, { text });
      delivered = true;
    } catch (err) {
      logger.warn(`birthday DM ${jid}: ${err.message}`);
    }

    // 2) Setiap grup tempat dia jadi anggota — bahasa grup itu.
    for (const gid of memberGroups.get(number) ?? []) {
      const chat = db.groups[gid];
      if (!chat || chat.isBanned) continue;
      try {
        const lang = validLang(chat.lang) ?? undefined;
        const text = translate(lang ?? "en", "pf.birthdayGreet", vars);
        await sock.sendMessage(gid, { text, mentions: [jid] });
        delivered = true;
      } catch (err) {
        logger.warn(`birthday grup ${gid} untuk ${jid}: ${err.message}`);
      }
    }

    if (delivered) {
      greeted[jid] = year;
      sent++;
    }
  }
  if (sent) db.save("settings");
  return sent;
};
