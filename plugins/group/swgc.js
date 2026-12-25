import { definePlugin } from "../../lib/core/plugins.js";
import { STATUS_MAX_SECONDS, audioToOpus, audioToVideo } from "../../lib/messaging/media.js";
import { sendGroupStatusMedia } from "../../lib/group/groupstatus.js";
import { formatGroupList, isSelection, resolveTargets, swgcGroups } from "../../lib/group/swgc.js";
import { t as tl } from "../../lib/i18n/i18n.js";

/*
 * Posting status grup (Group Status). Hanya admin grup & owner.
 *   .swgc <teks>                       → status teks
 *   kirim / reply gambar|video + .swgc [caption]
 *   kirim / reply audio + .swgc        → voice note UTUH (tanpa batas 60 detik)
 *   kirim / reply audio + .swgc -v     → cadangan: audio dibungkus video (maks 60 detik)
 *   tambah -s                          → jalur lama (sendMessage + groupStatus) bila jalur baru bermasalah
 *   .swgc all <teks/media>             → ke SEMUA grup (owner; hanya grup yang bot admin)
 *   .swgc 1,3 <teks/media>             → ke grup nomor 1 & 3 dari .swgc list
 *   .swgc list                        → daftar grup bernomor
 * Media dikirim lewat lib/groupstatus.js (relay manual) — lihat penjelasan di sana.
 */
export default definePlugin({
  name: "swgc",
  aliases: ["sgc", "statusgrup", "groupstatus"],
  category: "group",
  description: "Posting status grup (teks / gambar / video / audio) — bisa pilih grup / semua grup",
  usage: "swgc [all|list|1,3] <teks> (atau reply / kirim media)",
  access: { admin: true },
  async run({ sock, ctx, role }) {
    const args = ctx.argsStr.trim();
    const first = args.split(/\s+/)[0] ?? "";
    const owner = role?.owner || ctx.fromMe;
    if (!ctx.isGroup && !owner) return ctx.reply("🔒 Di chat pribadi hanya owner yang bisa memakai *.swgc*.");
    const selection = isSelection(first) && (args.length > first.length || ctx.hasMedia || ctx.isQuoted) ? first : "";
    const rest = selection ? args.slice(first.length).trim() : args;

    if (/^(list|daftar)$/i.test(first)) {
      const rows = await swgcGroups(sock, { includeAll: owner });
      return ctx.reply(formatGroupList(rows));
    }

    const media = ctx.hasMedia ? await ctx.fetchMedia().catch(() => null) : null;
    const flag = (name) => new RegExp(`(^|\\s)-${name}(\\s|$)`, "i").test(rest);
    const asVideo = flag("v");
    const legacy = flag("s");
    const text = rest.replace(/(^|\s)-[vs](?=\s|$)/gi, " ").trim() || ctx.quotedText || "";
    let spec = null; // media untuk relay manual
    let payload = null; // jalur teks / lama
    let note = "";

    if (media) {
      if (["image", "video"].includes(media.kind)) {
        spec = { kind: media.kind, buffer: media.buffer, mimetype: media.mimetype || (media.kind === "image" ? "image/jpeg" : "video/mp4"), caption: text };
      } else if (media.kind === "audio") {
        ctx.react("⏳");
        if (asVideo) {
          const video = await audioToVideo(media.buffer).catch(() => {
            throw new Error("Audio tidak bisa diubah jadi video status (file rusak atau format tidak didukung).");
          });
          spec = { kind: "video", buffer: video, mimetype: "video/mp4", caption: text };
          note = `\n🎵 Audio dikirim sebagai video status (maks ${STATUS_MAX_SECONDS} detik).`;
        } else {
          const opus = await audioToOpus(media.buffer).catch(() => {
            throw new Error("Audio tidak bisa diproses (file rusak atau format tidak didukung).");
          });
          spec = { kind: "audio", buffer: opus.buffer, mimetype: "audio/ogg; codecs=opus", ptt: true, seconds: opus.seconds || undefined };
          note = `\n🎵 Audio dikirim utuh sebagai voice note${opus.seconds ? ` (${Math.floor(opus.seconds / 60)}:${String(opus.seconds % 60).padStart(2, "0")})` : ""}.`;
        }
      } else {
        return ctx.reply(tl("grp.swgc.1"));
      }
    } else if (text && !(isSelection(text) && !selection)) {
      // ".swgc all" / ".swgc 1,3" tanpa isi = minta bantuan, bukan mengirim teks "all".
      payload = { text };
    } else {
      // Tanpa teks & media → tampilkan semua contoh perintah .swgc (bukan sekadar error).
      return ctx.reply(tl("grp.swgc.6", { prefix: ctx.pfx, alias: ctx.pfx + "sgc" }));
    }

    // Pilih tujuan: tanpa kata kunci → grup ini saja.
    let targets = [ctx.chatId];
    let skipped = 0;
    if (selection) {
      const rows = await swgcGroups(sock, { includeAll: owner });
      const picked = await resolveTargets({ ctx, role }, rows, selection);
      if (picked.error) return ctx.reply(picked.error);
      targets = picked.targets;
      skipped = picked.skipped ?? 0;
    } else if (!ctx.isGroup) {
      return ctx.reply("👥 Status grup hanya bisa dikirim dari dalam grup, atau pilih grup: *.swgc list* lalu *.swgc 1 <teks>*.");
    }

    ctx.react("⏳");
    const failures = [];
    let sent = 0;
    try {
      for (const [i, jid] of targets.entries()) {
        try {
          if (jid === ctx.chatId) {
            if (spec && !legacy) {
              await sendGroupStatusMedia(sock, jid, spec);
            } else {
              const legacyPayload = payload ?? { [spec.kind]: spec.buffer, ...(spec.mimetype && { mimetype: spec.mimetype }), ...(spec.ptt && { ptt: true }), ...(spec.seconds && { seconds: spec.seconds }), ...(spec.caption && spec.kind !== "audio" && { caption: spec.caption }) };
              await ctx.reply({ ...legacyPayload, groupStatus: true }, { quoted: false });
            }
          } else if (spec) {
            await sendGroupStatusMedia(sock, jid, spec);
          } else {
            await sock.sendMessage(jid, { text, groupStatus: true }, { quoted: false });
          }
          sent += 1;
        } catch (err) {
          failures.push(`${jid.split("@")[0]}: ${err.message}`);
        }
        if (i < targets.length - 1) await new Promise((r) => setTimeout(r, 800));
      }
    } finally {
      if (sent) ctx.react("✅");
      else ctx.react("❌");
    }

    if (sent && !failures.length) {
      return ctx.reply(!selection && targets.length === 1 ? tl("grp.swgc.3", { note, v: spec && legacy ? tl("grp2.swgc.1") : "" }) : tl("grp.swgc.4", { n: sent, skip: skipped ? `\n⏭️ ${skipped} grup dilewati.` : "", note }));
    }
    if (sent) return ctx.reply(tl("grp.swgc.4", { n: sent, skip: skipped ? `\n⏭️ ${skipped} grup dilewati.` : "", note }) + "\n" + tl("grp.swgc.5", { fail: failures.slice(0, 5).join("\n") }));
    return ctx.reply(tl("grp.swgc.5", { fail: failures.slice(0, 5).join("\n") }));
  },
});
