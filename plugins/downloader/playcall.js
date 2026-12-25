import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { definePlugin } from "../../lib/core/plugins.js";
import { config } from "../../lib/core/config.js";
import { logger } from "../../lib/core/logger.js";
import { bare } from "../../lib/core/utils.js";
import {
  createAudioPlayer,
  createAudioResource,
  createCallManager,
  entersState,
  AudioPlayerStatus,
  CallStatus,
} from "baileys-voip";

/*
 * PLAYCALL VOIP — panggilan suara WhatsApp yang memutar lagu.
 *   .playcall <judul / link YouTube>        → panggil pengirim sendiri (di grup: panggilan grup)
 *   .playcall <nomor>|<judul>               → panggil nomor lain (1:1)
 *   .stopcall [nomor]                       → hentikan panggilan
 *
 * Di grup, tanpa "nomor|" perintah ini memulai PANGGILAN GRUP ke grup itu (placeGroupCall),
 * jadi semua anggota yang mengangkat ikut mendengar lagunya.
 *
 * Suara dikirim lewat baileys-voip (whatsapp-rust calling stack, WASM).
 * Audio diambil dari YouTube: savetube / ytmp3.ing (paralel), cadangan azbry.
 * Kredit plugin asal: Mommy Kyuu — jangan di-claim asu.
 */

const YT_URL_RE = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/i;
const SAVETUBE_AES_KEY = "C5D58EF67A7584E4A29F6C35BBC4EB12";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const managerMap = new WeakMap();
const activeCalls = new Map(); // targetJid → { call, cleanup }
const callerTargets = new Map(); // senderId → Set<targetJid>

async function fetchWithTimeout(url, opts = {}, timeoutMs = 15_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (opts.signal) opts.signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    return await fetch(url, {
      ...opts,
      signal: controller.signal,
      headers: { "user-agent": UA, ...(opts.headers || {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function searchYoutube(query, signal) {
  const directId = query.match(YT_URL_RE)?.[1];
  if (directId) return { id: directId, url: `https://www.youtube.com/watch?v=${directId}`, title: null };

  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US`;
  const res = await fetchWithTimeout(
    url,
    {
      signal,
      headers: {
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        cookie: "CONSENT=YES+1; PREF=hl=en&gl=US;",
      },
    },
    12_000,
  );
  if (!res.ok) throw new Error(`YouTube search HTTP ${res.status}`);
  const html = await res.text();
  const match =
    html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) ||
    html.match(/var ytInitialData\s*=\s*(\{.+?\});/s) ||
    html.match(/window\["ytInitialData"\]\s*=\s*(\{.+?\});/s);
  if (!match) throw new Error("YouTube search results not found");

  const json = JSON.parse(match[1]);
  const contents =
    json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer
      ?.contents || [];
  for (const item of contents) {
    const v = item?.videoRenderer;
    if (!v?.videoId) continue;
    const title = v.title?.runs?.map((r) => r.text).join("") || v.title?.simpleText || null;
    return { id: v.videoId, url: `https://www.youtube.com/watch?v=${v.videoId}`, title };
  }
  throw new Error("No YouTube video found");
}

function decryptSavetube(base64) {
  const raw = Buffer.from(base64, "base64");
  const iv = raw.subarray(0, 16);
  const encrypted = raw.subarray(16);
  const key = Buffer.from(SAVETUBE_AES_KEY, "hex");
  const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
  return JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8"));
}

async function savetubeProvider(videoUrl, signal) {
  const cdnRes = await fetchWithTimeout("https://media.savetube.vip/api/random-cdn", { signal }, 10_000);
  const cdnData = await cdnRes.json();
  const cdn = cdnData?.cdn;
  if (!cdn) throw new Error("No savetube CDN");

  const infoRes = await fetchWithTimeout(
    `https://${cdn}/v2/info`,
    {
      method: "POST",
      signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: videoUrl }),
    },
    20_000,
  );
  const infoJson = await infoRes.json();
  if (!infoJson?.status) throw new Error(infoJson?.message || "savetube info failed");

  const info = decryptSavetube(infoJson.data);
  const dlRes = await fetchWithTimeout(
    `https://${cdn}/download`,
    {
      method: "POST",
      signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ downloadType: "audio", quality: "128", key: info.key }),
    },
    25_000,
  );
  const dl = await dlRes.json();
  const downloadUrl = dl?.data?.downloadUrl;
  if (!downloadUrl) throw new Error("savetube empty downloadUrl");
  return { title: info.title || null, downloadUrl };
}

async function ytmp3ingProvider(videoUrl, signal) {
  const homeRes = await fetchWithTimeout("https://ytmp3.ing/", { signal }, 10_000);
  if (homeRes.status !== 200) throw new Error(`ytmp3ing status ${homeRes.status}`);
  const html = await homeRes.text();
  const cookie = (homeRes.headers.getSetCookie?.() || [homeRes.headers.get("set-cookie")].filter(Boolean)).join("; ");
  const csrf = html.match(/value="([^"]+)"/)?.[1];
  if (!csrf) throw new Error("ytmp3ing CSRF not found");

  const boundary = "----WebKitFormBoundaryPlayCall";
  const body = `--${boundary}\r\nContent-Disposition: form-data; name="url"\r\n\r\n${videoUrl}\r\n--${boundary}--\r\n`;
  const audioRes = await fetchWithTimeout(
    "https://ytmp3.ing/audio",
    {
      method: "POST",
      signal,
      headers: {
        "content-type": `multipart/form-data; boundary=${boundary}`,
        "x-csrftoken": csrf,
        cookie,
      },
      body,
    },
    25_000,
  );
  if (audioRes.status !== 200) throw new Error(`ytmp3ing /audio ${audioRes.status}`);
  const res = await audioRes.json();
  if (!res?.url) throw new Error("ytmp3ing empty url");
  return { title: res.filename || null, downloadUrl: Buffer.from(res.url, "base64").toString("utf8") };
}

async function azbryProvider(query, signal) {
  const url = `https://api.azbry.com/api/download/ytplay2?q=${encodeURIComponent(query)}`;
  // azbry bisa makan ~20 detik; timeout 20s terlalu mepet (pernah putus di 19,3s).
  // Coba 2x dengan batas 60s sebelum menyerah.
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchWithTimeout(url, { signal }, 60_000);
      const json = await res.json();
      if (!json?.status || !json?.result?.download) {
        throw new Error(json?.result?.message || json?.message || "azbry no result");
      }
      return { title: json.result.title || null, downloadUrl: json.result.download };
    } catch (err) {
      lastErr = err;
      if (signal?.aborted) break;
      if (attempt < 2) await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
  throw lastErr;
}

async function resolveAudioTrack(query) {
  let found = null;
  try {
    found = await searchYoutube(query);
  } catch {}

  if (found?.url) {
    const controllers = [new AbortController(), new AbortController()];
    try {
      const result = await Promise.any([
        savetubeProvider(found.url, controllers[0].signal).then((r) => {
          controllers[1].abort();
          return r;
        }),
        ytmp3ingProvider(found.url, controllers[1].signal).then((r) => {
          controllers[0].abort();
          return r;
        }),
      ]);
      return { title: found.title || result.title || query, downloadUrl: result.downloadUrl };
    } catch {}
  }

  // Cadangan terakhir: azbry menerima judul maupun link YouTube.
  // (savetube & ytmp3.ing bisa menolak/mengembalikan HTML dari IP server ini.)
  const fallback = await azbryProvider(found?.url || query);
  return { title: found?.title || fallback.title || query, downloadUrl: fallback.downloadUrl };
}

async function downloadAudioBuffer(url) {
  const res = await fetchWithTimeout(url, {}, 90_000);
  if (!res.ok) throw new Error(`Download audio HTTP ${res.status}`);
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("text/html")) throw new Error("Provider returned HTML instead of audio");
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error("Audio buffer kosong");
  return buf;
}

function getCallManager(sock) {
  if (managerMap.has(sock)) return managerMap.get(sock);
  const origRepo = sock.signalRepository;
  const wrappedRepo = origRepo
    ? new Proxy(origRepo, {
        get(target, prop) {
          if (prop === "encryptMessage") {
            return async ({ jid, data }) => {
              try {
                return await target.encryptMessage({ jid, data: Buffer.isBuffer(data) ? data : Buffer.from(data) });
              } catch (err) {
                logger.warn(`[playcall] encrypt err ${jid}: ${err?.message || err}`);
                throw err;
              }
            };
          }
          const val = target[prop];
          return typeof val === "function" ? val.bind(target) : val;
        },
      })
    : origRepo;

  const wrappedSock = new Proxy(sock, {
    get(target, prop) {
      if (prop === "getStatus") return () => (target.ws?.isOpen ? "open" : "close");
      if (prop === "signalRepository") return wrappedRepo;
      if (prop === "onUnexpectedError") {
        return (err, ctx) => {
          logger.warn(`[playcall] unexpected err (${ctx}): ${err?.message || err}`);
          return target.onUnexpectedError?.(err, ctx);
        };
      }
      const val = target[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
  const manager = createCallManager(wrappedSock);
  managerMap.set(sock, manager);
  return manager;
}

// Batas keras dari whatsapp-rust: panggilan group-bound hanya menerima 1..=31 remote user.
const MAX_GROUP_TARGETS = 31;

// hangup() di baileys-voip menunggu lock internal wasm. Kalau lock itu dipegang
// operasi yang macet, await-nya tidak pernah selesai dan seluruh blok catch ikut
// menggantung: tidak ada log, tidak ada balasan, bot terlihat diam. Jangan pernah
// menunggunya tanpa batas.
const withTimeout = (promise, ms, label) =>
  Promise.race([
    Promise.resolve(promise).catch(() => {}),
    new Promise((resolve) => setTimeout(() => {
      logger.warn(`[playcall] ${label} timeout ${ms}ms — dilanjutkan`);
      resolve();
    }, ms)),
  ]);

// Ambil daftar anggota grup yang bisa diring, tanpa bot sendiri, unik, maksimal 31.
// Pengirim diprioritaskan supaya dia yang pertama diangkat.
async function groupRemoteTargets(sock, groupJid, sender) {
  let meta = null;
  try {
    meta = await sock.groupMetadata(groupJid);
  } catch (err) {
    logger.warn(`[playcall] groupMetadata gagal: ${err?.message || err}`);
  }
  const parts = meta?.participants ?? [];
  const selfIds = new Set([sock.user?.id, sock.user?.lid].filter(Boolean).map(bare));
  const seen = new Set();
  const targets = [];
  const push = (jid) => {
    const clean = bare(jid);
    if (!clean || selfIds.has(clean) || seen.has(clean)) return;
    seen.add(clean);
    targets.push(clean);
  };
  if (sender) push(sender);
  for (const p of parts) push(p.phoneNumber ?? p.id ?? p.lid);
  return { total: parts.length, targets: targets.slice(0, MAX_GROUP_TARGETS) };
}

function normalizeTargetJid(raw, fallbackSender) {
  if (!raw) return fallbackSender;
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return fallbackSender;
  const normalized = digits.startsWith("0") ? "62" + digits.slice(1) : digits;
  return `${normalized}@s.whatsapp.net`;
}

function trackCallerTarget(sender, targetJid) {
  if (!callerTargets.has(sender)) callerTargets.set(sender, new Set());
  callerTargets.get(sender).add(targetJid);
}

function untrackCallerTarget(sender, targetJid) {
  const set = callerTargets.get(sender);
  if (!set) return;
  set.delete(targetJid);
  if (!set.size) callerTargets.delete(sender);
}

export default definePlugin({
  name: "playcall",
  aliases: ["calllagu", "stopcall", "endcall"],
  category: "downloader",
  description: "Panggil WhatsApp lalu putar lagu lewat voice call (baileys-voip) — 1:1 atau panggilan grup",
  usage: "playcall <judul|link> · playcall <nomor>|<judul> · stopcall",
  // stopcall/endcall tidak punya argumen; tanpa ownHelp usageNeeded() membalas kartu
  // cara pakai dan cabang stopcall tidak pernah dijalankan.
  ownHelp: true,
  limit: 5,
  async run({ ctx, sock }) {
    const cmd = String(ctx.command || "").toLowerCase();
    const rawInput = (ctx.argsStr || ctx.quotedText || "").trim();
    const sender = ctx.senderId;

    if (cmd === "stopcall" || cmd === "endcall") {
      const targets = [];
      if (rawInput && /\d{8,15}/.test(rawInput)) {
        targets.push(normalizeTargetJid(rawInput, sender));
      } else {
        // Di grup: panggilan grup memakai chatId sebagai kunci.
        if (ctx.isGroup && activeCalls.has(ctx.chatId)) targets.push(ctx.chatId);
        if (activeCalls.has(sender)) targets.push(sender);
        for (const jid of callerTargets.get(sender) || []) {
          if (!targets.includes(jid) && activeCalls.has(jid)) targets.push(jid);
        }
      }
      if (!targets.length) return ctx.reply("Tidak ada panggilan aktif.");
      for (const jid of targets) {
        const entry = activeCalls.get(jid);
        if (!entry) continue;
        // hangup() bisa menggantung; cleanup() tetap harus jalan supaya entri
        // activeCalls hilang dan .playcall berikutnya tidak ditolak "masih ada panggilan aktif".
        await withTimeout(entry.call?.hangup(), 5_000, "hangup stopcall");
        await entry.cleanup();
      }
      return ctx.reply("Panggilan dihentikan.");
    }

    if (!rawInput || /^(help|\?|bantuan)$/i.test(rawInput)) {
      return ctx.reply(
        `*Play Call*\n\n` +
          `• ${ctx.pfx}${ctx.command} <judul / link YouTube>\n` +
          `• ${ctx.pfx}${ctx.command} <nomor>|<judul>\n` +
          `• ${ctx.pfx}stopcall\n\n` +
          `Di grup: ${ctx.pfx}${ctx.command} <judul> memulai panggilan grup.\n` +
          `Contoh: ${ctx.pfx}${ctx.command} Evaluasi - Hindia`,
        { preview: {} },
      );
    }

    let targetJid = ctx.isGroup ? ctx.chatId : sender;
    let isGroupCall = Boolean(ctx.isGroup);
    let query = rawInput;
    if (rawInput.includes("|")) {
      const [numPart, ...rest] = rawInput.split("|");
      const qPart = rest.join("|").trim();
      if (qPart && /\d{8,15}/.test(numPart)) {
        targetJid = normalizeTargetJid(numPart, sender);
        isGroupCall = false;
        query = qPart;
      }
    }

    if (activeCalls.has(targetJid)) {
      return ctx.reply(`Masih ada panggilan aktif ke ${isGroupCall ? "grup ini" : "nomor itu"}. Ketik ${ctx.pfx}stopcall dulu.`);
    }

    await ctx.react("⏳").catch(() => {});

    fs.mkdirSync(config.paths.tmp, { recursive: true });
    const audioPath = path.join(config.paths.tmp, `playcall-${process.pid}-${Date.now()}.mp3`);
    let call = null;
    let player = null;
    let cleaned = false;

    const cleanup = async () => {
      if (cleaned) return;
      cleaned = true;
      activeCalls.delete(targetJid);
      untrackCallerTarget(sender, targetJid);
      try {
        player?.stop();
      } catch {}
      await fs.promises.unlink(audioPath).catch(() => {});
    };

    try {
      let groupTargets = null;
      if (isGroupCall) {
        logger.info(`[playcall] langkah 1: ambil anggota grup ${targetJid}`);
        const resolved = await groupRemoteTargets(sock, targetJid, sender);
        logger.info(`[playcall] langkah 1 selesai: ${resolved.targets.length}/${resolved.total} target`);
        if (!resolved.targets.length) {
          await ctx.react("❌").catch(() => {});
          return ctx.reply(
            "Gagal: tidak ada anggota grup yang bisa dipanggil (metadata grup kosong / bot tidak melihat anggota).",
          );
        }
        groupTargets = resolved.targets;
      }

      logger.info(`[playcall] langkah 2: cari audio "${query}"`);
      const track = await resolveAudioTrack(query);
      logger.info(`[playcall] langkah 2 selesai: ${track.title || "?"}`);
      const audioBuffer = await downloadAudioBuffer(track.downloadUrl);
      await fs.promises.writeFile(audioPath, audioBuffer);
      logger.info(`[playcall] langkah 3: audio ${audioBuffer.length} byte tersimpan`);

      const calls = getCallManager(sock);
      await calls.ready;
      logger.info(`[playcall] langkah 4: engine siap, mulai panggilan`);

      call = isGroupCall
        ? await calls.placeGroupCall(groupTargets, { group: targetJid })
        : await calls.place(targetJid);
      logger.info(`[playcall] langkah 5: offer terkirim (call ${call?.id || "?"})`);
      activeCalls.set(targetJid, { call, cleanup });
      trackCallerTarget(sender, targetJid);

      await ctx.reply(
        isGroupCall
          ? `Memulai panggilan grup...\nLagu: ${track.title}\nTarget: ${groupTargets.length} anggota (maks 31).\nAngkat panggilan di grup ini dalam 60 detik.`
          : `Memanggil @${targetJid.split("@")[0]}...\nLagu: ${track.title}\nAngkat dalam 45 detik.`,
        isGroupCall ? { preview: {} } : { mentions: [targetJid], preview: {} },
      );

      // Player dipasang SEBELUM menunggu Active. Kalau dipasang sesudahnya, player
      // sempat AutoPaused (belum ada sink ready) dan tidak ada yang membangunkan lagi
      // saat panggilan benar-benar tersambung — hasilnya panggilan tersambung tanpa suara.
      player = createAudioPlayer();
      const resource = createAudioResource(audioPath);
      call.subscribe(player);
      player.play(resource);

      call.on("stateChange", (_from, to) => {
        if (to.status === CallStatus.Active && player?.state.status === AudioPlayerStatus.AutoPaused) player.unpause();
      });

      logger.info(`[playcall] langkah 6: menunggu panggilan diangkat`);
      await entersState(call, CallStatus.Active, isGroupCall ? 60_000 : 45_000);
      logger.info(`[playcall] langkah 7: panggilan aktif`);
      if (player.state.status === AudioPlayerStatus.AutoPaused) player.unpause();

      await ctx.react("✅").catch(() => {});

      player.once(AudioPlayerStatus.Idle, async () => {
        await withTimeout(call?.hangup(), 5_000, "hangup idle");
        await cleanup();
      });

      call.on("stateChange", async (_from, to) => {
        if (to.status === CallStatus.Ended) await cleanup();
      });
    } catch (e) {
      // Log dulu sebelum hangup: kalau hangup menggantung, setidaknya alasannya tercatat.
      logger.error(`[playcall] ${e?.message || e}`);
      await withTimeout(call?.hangup(), 5_000, "hangup");
      await cleanup();
      await ctx.react("❌").catch(() => {});
      const msg = String(e?.message || e);
      // Timeout entersState: panggilan tidak pernah diangkat. Jelaskan, jangan cuma "aborted".
      const friendly = /aborted|timeout/i.test(msg)
        ? "Panggilan tidak diangkat dalam batas waktu (tidak ada yang menerima)."
        : msg;
      return ctx.reply(`Gagal: ${friendly}`);
    }
  },
});
