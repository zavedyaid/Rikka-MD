import { isAdminIn, botIdentities } from "./groups.js";
import { bare } from "../core/utils.js";

/*
 * Pemilihan grup tujuan untuk .swgc (status grup) ke banyak grup sekaligus.
 *
 *   .swgc all <teks / media>          → semua grup yang diikuti bot
 *   .swgc 1,3,5 <teks / media>        → pilih nomor dari daftar .swgc list
 *   .swgc list                       → daftar grup bernomor
 *   .swgc <teks / media>             → hanya grup tempat perintah dikirim (default)
 *
 * Daftar grup = irisan "grup yang dikenal bot" dengan "grup yang benar-benar punya status
 * kelompok di store sinyal (status@broadcast / groupStatusMessageV2)". Store itu diisi dari
 * pesan masuk, jadi grup yang belum pernah ramai bisa belum muncul → pakai all atau kirim manual.
 */

const SELECTION = /^(all|semua|\d+(?:\s*[,+&\s]\s*\d+)*)$/i;

export const isSelection = (token = "") => SELECTION.test(String(token).trim());

const parseIndexes = (token, max) =>
  [...new Set(String(token).split(/[^0-9]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= max))];

// Grup yang punya status kelompok (dinormalisasi): jid → nama pengirim.
const groupStatusMap = (sock) => {
  const out = new Map();
  for (const item of sock.store?.messages?.["status@broadcast"]?.array ?? []) {
    const msg = item?.message;
    const inner = msg?.groupStatusMessageV2?.message ?? msg?.groupStatusMessage?.message;
    const group = inner?.contextInfo?.statusAttributions?.find((a) => a?.groupStatus)?.groupStatus?.groupJid;
    if (group) out.set(bare(group), item.participant ?? item.key?.participant ?? null);
  }
  return out;
};

/**
 * Daftar grup yang bisa dipakai swgc.
 * @returns {{ jid: string, subject: string, botAdmin: boolean }[]}
 */
export const swgcGroups = async (sock, { includeAll = false } = {}) => {
  const hinted = new Set(groupStatusMap(sock).keys());
  const known = new Map();

  try {
    for (const [jid, meta] of Object.entries(await sock.groupFetchAllParticipating())) known.set(bare(jid), meta);
  } catch {
    /* jaringan gagal → pakai store saja */
  }
  for (const chat of (sock.store?.chats?.array ?? []).filter((c) => String(c?.id ?? "").endsWith("@g.us"))) {
    const jid = bare(chat.id);
    if (!known.has(jid)) known.set(jid, { id: jid, subject: chat.name || chat.subject || jid, participants: chat.participants ?? [] });
  }

  const botIds = botIdentities(sock);
  const rows = [...known.entries()]
    .filter(([jid]) => includeAll || hinted.has(jid))
    .map(([jid, meta]) => ({ jid, subject: meta.subject || jid, botAdmin: isAdminIn(meta, ...botIds) }))
    .sort((a, b) => a.subject.localeCompare(b.subject));

  // Grup yang punya status tapi metadatanya tak terbaca tetap ditampilkan.
  for (const jid of hinted) if (!known.has(jid)) rows.push({ jid, subject: jid, botAdmin: false });
  return rows;
};

export const formatGroupList = (rows) => {
  if (!rows.length) return "📋 Belum ada grup bertarget.\nGunakan *.swgc all <teks>* atau kirim status di grup dulu, lalu *.swgc list* lagi.";
  const lines = [`📋 *Grup status* (${rows.filter((r) => r.botAdmin).length}/${rows.length} bot admin)`, ""];
  rows.forEach((row, i) => lines.push(`${i + 1}. ${row.botAdmin ? "✅" : "⚠️"} ${row.subject}`));
  lines.push("", "✅ bot admin · ⚠️ bot bukan admin (kirim tetap dicoba)", "Kirim: *.swgc all <teks>* atau *.swgc <nomor,nomor> <teks>*");
  return lines.join("\n");
};

export const resolveTargets = async ({ ctx, role }, rows, selection) => {
  if (/^(all|semua)$/i.test(selection)) {
    if (!role?.owner && !ctx.fromMe) return { error: "🔒 *swgc all* hanya untuk owner. Admin grup bisa pakai *.swgc <nomor>* dari *.swgc list*." };
    const picked = rows.filter((r) => r.botAdmin);
    if (!picked.length) return { error: "❌ Tidak ada grup dengan status aktif." };
    return { targets: picked.map((r) => r.jid), skipped: rows.length - picked.length };
  }

  const picked = parseIndexes(selection, rows.length).map((n) => rows[n - 1]).filter(Boolean);
  if (!picked.length) return { error: `❌ Nomor tidak ada di daftar (1–${rows.length}). Lihat *.swgc list*.` };
  // Di dalam grup, memilih grup LAIN hanya untuk owner. Admin/anggota lain tetap di grup ini.
  if (ctx.isGroup && !role?.owner) return { targets: [ctx.chatId], skipped: 0 };
  return { targets: picked.map((r) => r.jid), skipped: picked.filter((r) => !r.botAdmin).length };
};
