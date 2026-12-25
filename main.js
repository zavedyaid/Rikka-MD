/*
 * Rikka-MD — WhatsApp bot (Baileys)
 * Author  : ZavedyaID
 * GitHub  : https://github.com/zavedyaid/Rikka-MD
 * License : MIT
 *
 * Jalankan dengan: npm start
 */

import {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  makeCacheableSignalKeyStore,
  makeWASocket,
  useMultiFileAuthState,
} from "./lib/core/baileys.js";
import fs from "node:fs";
import readline from "node:readline/promises";
import path from "node:path";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { attachEvents } from "./events.js";
import { patchChannel } from "./lib/messaging/channel.js";
import { startAutoBackup } from "./lib/core/backup.js";
import { rememberSock } from "./lib/core/sched.js";
import { checkCards } from "./lib/cards/cards.js";
import { config } from "./lib/core/config.js";
import { db } from "./lib/core/database.js";
import { groups } from "./lib/group/groups.js";
import { logger } from "./lib/core/logger.js";
import { registry } from "./lib/core/plugins.js";
import { dayKey, messageCache } from "./lib/core/utils.js";

// File sementara (media Baileys *-enc, konversi plugin) wajib di tmp bot sendiri, bukan
// TMPDIR warisan dari shell/pm2 yang memulai proses: dulu nilainya menunjuk scratch sesi
// agent yang dipangkas otomatis, dan pangkas itu menghapus file *-enc di tengah dekripsi
// → "ENOENT ... -enc" di log. config.paths.tmp selalu ada dan tidak pernah dipangkas.
process.env.TMPDIR = config.paths.tmp;
fs.mkdirSync(config.paths.tmp, { recursive: true });

const FATAL = new Set([DisconnectReason.loggedOut, DisconnectReason.multideviceMismatch]);
const STOP = new Set([DisconnectReason.connectionReplaced, DisconnectReason.forbidden]);
const silent = pino({ level: process.env.LOGLEVEL || "silent" });
const login = { mode: null, number: null };
let attempts = 0;
let badSession = 0; // code 500 beruntun saat sesi masih "terdaftar" (bukan logout) — batasi biar tidak pairing terus
let browserTry = 0; // naik tiap code 405 beruntun: ganti identitas browser bila server menolak yang ini
let connectGen = 0; // penanda connect() aktif: interval/watchdog dari connect() lama harus mati
let watchdog = null;
const BROWSERS = [() => Browsers.ubuntu("Chrome"), () => Browsers.macOS("Desktop"), () => Browsers.windows?.("Chrome") ?? Browsers.ubuntu("Firefox")];

// WhatsApp membatasi permintaan pairing code (error "rate-overlimit"). Setiap percobaan baru
// saat masih diblokir hanya memperpanjang blokirnya, jadi cooldown disimpan di disk:
// proses yang start (termasuk restart PM2) akan menunggu sampai waktunya habis.
const COOLDOWN_MS = 60 * 60_000;
const cooldownFile = path.join(config.paths.database, "login-cooldown.json");
const cooldownLeft = () => {
  try {
    const { until } = JSON.parse(fs.readFileSync(cooldownFile, "utf8"));
    return Math.max(0, Number(until) - Date.now());
  } catch {
    return 0;
  }
};
const startCooldown = (reason, ms = COOLDOWN_MS) => {
  fs.mkdirSync(config.paths.database, { recursive: true });
  fs.writeFileSync(cooldownFile, JSON.stringify({ until: Date.now() + ms, reason }));
  return ms;
};

const ask = async (question) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(logger.chalk.cyan("? ") + question)).trim();
  } finally {
    rl.close();
  }
};

const chooseLogin = async () => {
  if (login.mode) return;
  // Headless (pm2/dll): stdin bukan TTY → otomatis pairing code (nomor & kode dari config.json)
  login.mode = !process.stdin?.isTTY
    ? "pair"
    : /^(y|yes|ya)$/i.test(await ask("Login pakai pairing code? [y/N] ")) ? "pair" : "qr";
  if (login.mode === "pair") {
    const number = config.number || (await ask("Nomor WhatsApp bot (contoh 62812xxxx, tanpa +): "));
    login.number = number.replace(/\D/g, "");
  }
};

// Versi WA yang usang = server WhatsApp menolak handshake (disconnect code 405, QR tak pernah muncul).
// Urutan: config.json → "waVersion": [2,3000,xxxxxxxx] (manual) → scrape WA Web → daftar versi Baileys → bawaan library.
// Cadangan mandiri (tanpa bergantung pada export library): ambil client_revision dari WA Web.
const scrapeWaWeb = async () => {
  const res = await fetch("https://web.whatsapp.com/sw.js", { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" }, signal: AbortSignal.timeout(10_000) });
  const rev = (await res.text()).match(/\\?"client_revision\\?":\s*(\d+)/)?.[1];
  if (!rev) throw new Error(`client_revision tidak ditemukan (HTTP ${res.status})`);
  return { version: [2, 3000, Number(rev)], isLatest: true };
};

const cmpVersion = (a, b) => {
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
};

const latestVersion = async () => {
  const manual = Array.isArray(config.waVersion) && config.waVersion.length === 3 ? config.waVersion.map(Number) : null;
  for (const [name, fn] of [["WA Web", fetchLatestWaWebVersion], ["WA Web (mandiri)", scrapeWaWeb], ["Baileys", fetchLatestBaileysVersion]]) {
    if (typeof fn !== "function") continue;
    try {
      const res = await fn();
      if (!res?.version || res.isLatest === false) {
        logger.warn(`${name}: gagal mengambil versi terbaru (${res?.error?.message ?? "pakai versi cadangan"})`);
        continue;
      }
      const online = res.version.map(Number);
      // Pin config.waVersion yang sudah usang BUKAN pengaman: server WhatsApp melempar sesi yang
      // memakai versi WA Web lama (disconnect 500/405 berulang) sampai harus pairing ulang terus.
      // Jadi versi online selalu menang; pin hanya dipakai bila benar-benar >= versi online.
      if (manual && cmpVersion(manual, online) < 0) {
        logger.warn(`config.waVersion ${manual.join(".")} lebih lama dari versi WA Web terbaru ${online.join(".")} — memakai yang terbaru. Perbarui/hapus pin di config.json supaya tidak berulang.`);
      }
      return online;
    } catch (err) {
      logger.warn(`${name}: gagal mengambil versi (${err.message})`);
    }
  }
  if (manual) {
    logger.warn(`Versi WA terbaru tidak terambil — memakai pin config.waVersion ${manual.join(".")}`);
    return manual;
  }
  logger.warn("Versi WA terbaru tidak terambil — memakai versi bawaan Baileys (bisa memicu code 405)");
};

const connect = async () => {
  const gen = ++connectGen;
  if (watchdog) { clearInterval(watchdog); watchdog = null; } // matikan watchdog connect() sebelumnya
  const wait = cooldownLeft();
  if (wait > 0) {
    logger.warn(`WhatsApp masih membatasi login (rate-overlimit) — menunggu ${Math.ceil(wait / 60_000)} menit sebelum minta pairing code lagi. Jangan restart berulang, itu memperpanjang blokir.`);
    await new Promise((r) => setTimeout(r, wait));
  }
  let { state, saveCreds } = await useMultiFileAuthState(config.paths.session);

  // Kredensial "setengah jadi": library menulis creds.me + pairingCode walau kode pairing tidak pernah
  // dipakai. Koneksi berikutnya dengan creds itu selalu ditolak 401 loggedOut dan sempat memicu cooldown
  // palsu — buang dulu, baru login dari nol.
  if (!state.creds.registered && (state.creds.me || state.creds.pairingCode)) {
    logger.warn("Sesi pairing sebelumnya tidak selesai (kode tidak pernah dimasukkan) — dibuang, mulai login baru.");
    fs.rmSync(config.paths.session, { recursive: true, force: true });
    ({ state, saveCreds } = await useMultiFileAuthState(config.paths.session));
  }
  if (!state.creds.registered) await chooseLogin();

  const version = await latestVersion();
  if (version) logger.info(`WA version ${version.join(".")}`);
  const sock = makeWASocket({
    ...(version && { version }),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, silent) },
    browser: (BROWSERS[browserTry % BROWSERS.length] ?? BROWSERS[0])(),
    logger: silent,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    keepAliveIntervalMs: 30_000,
    cachedGroupMetadata: async (jid) => groups.peek(jid),
    getMessage: async (key) => messageCache.get(key.id)?.message,
  });

  patchChannel(sock);
  attachEvents(sock);
  sock.ev.on("creds.update", saveCreds);

  // Watchdog: kalau koneksi stuck (Connecting lama tanpa kelanjutan / diam total),
  // exit → PM2 restart → reconnect pakai session yang masih ada (tanpa pairing ulang).
  let linkState = "idle"; // idle | connecting | open
  let lastEvent = Date.now();
  sock.ev.on("connection.update", ({ connection }) => {
    lastEvent = Date.now();
    if (connection === "open") linkState = "open";
    else if (connection === "connecting" || connection) linkState = connection === "open" ? "open" : "connecting";
  });
  sock.ev.on("creds.update", () => (lastEvent = Date.now()));
  watchdog = setInterval(() => {
    if (gen !== connectGen) { clearInterval(watchdog); return; } // interval sisa dari connect() lama
    if (linkState === "open") return;
    // Belum terdaftar = sedang menunggu pairing code diketik (bisa >10 menit). Jangan dibunuh:
    // tiap restart membuat socket baru sehingga minta pairing code baru lagi → kuota login habis.
    if (!state.creds.registered) return;
    if (Date.now() - lastEvent > 10 * 60_000) {
      logger.error(`Watchdog: koneksi stuck (${linkState}) >10 menit — restart otomatis.`);
      process.exit(1);
    }
  }, 5 * 60_000);
  watchdog.unref();

  let codeRequested = false;

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr && login.mode === "pair" && !codeRequested) {
      codeRequested = true;
      try {
        const code = await sock.requestPairingCode(login.number, config.pairingCode || undefined);
        logger.conn(`Pairing code: ${logger.chalk.bgGreen.black.bold(` ${code.match(/.{1,4}/g).join("-")} `)}`);
        logger.info("Open WhatsApp → Linked devices → Link with phone number.");
      } catch (err) {
        logger.error(`Failed to request the pairing code: ${err.message}`);
        // library sudah menulis creds.me sebelum server menerima; kalau gagal, sesi ini membuat
        // koneksi berikutnya langsung dianggap 401 loggedOut — buang supaya percobaan baru bersih.
        fs.rmSync(config.paths.session, { recursive: true, force: true });
        if (/rate-?overlimit|overlimit/i.test(err.message ?? "")) {
          const ms = startCooldown("rate-overlimit");
          logger.error(`WhatsApp menolak permintaan pairing code (rate-overlimit). Cooldown ${ms / 60_000} menit disimpan ke ${cooldownFile}; login berikutnya menunggu otomatis.`);
          try { sock.ev.removeAllListeners(); sock.end?.(undefined); } catch {}
          setTimeout(() => process.exit(1), 1000);
        }
      }
    } else if (qr && login.mode !== "pair") {
      logger.conn("Scan this QR code with WhatsApp:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "connecting") logger.conn("Connecting…");

    if (connection === "open") {
      attempts = 0;
      badSession = 0;
      browserTry = 0;
      logger.ok(`Connected as ${logger.chalk.bold(sock.user?.id?.split(/[:@]/)[0])} (${sock.user?.name ?? "-"})`);
      startAutoBackup(sock);
      rememberSock(sock); // dipakai penjadwal (ucapan ulang tahun, hasil game)
    }

    if (connection !== "close") return;

    const code = lastDisconnect?.error?.output?.statusCode;

    // Code 500 (badSession) sering cuma penutupan stream dari server, bukan logout: sesi di disk masih
    // valid. Dulu 500 langsung menghapus sesi → wajib pairing ulang terus tiap ~1 jam. Sekarang reconnect
    // dulu tanpa hapus; baru buang + pairing kalau 500 terjadi 3x beruntun.
    if (code === DisconnectReason.badSession && state.creds.registered && badSession < 3) {
      badSession++;
      logger.warn(`Server menutup sesi (code 500) — reconnect pakai sesi yang ada (percobaan ${badSession}/3, tidak pairing ulang).`);
      try { sock.ev.removeAllListeners(); sock.end?.(undefined); } catch {}
      if (watchdog) { clearInterval(watchdog); watchdog = null; }
      const retry = Math.min(30_000, 1000 * 2 ** attempts++);
      setTimeout(() => connect().catch((err) => logger.error(`reconnect: ${err.message}`)), retry);
      return;
    }

    if (FATAL.has(code) || code === DisconnectReason.badSession) {
      logger.warn(`Invalid session (code ${code}) — deleting the session and logging in again`);
      try { sock.ev.removeAllListeners(); sock.end?.(undefined); } catch {}
      if (watchdog) { clearInterval(watchdog); watchdog = null; }
      fs.rmSync(config.paths.session, { recursive: true, force: true });
      if (!state.creds.registered) {
        startCooldown("401 saat login baru");
        logger.error("Ditolak WhatsApp (401) saat login baru. Login baru ditunda 60 menit (cooldown tersimpan) agar tidak menambah rate-overlimit — jangan restart berulang.");
        process.exit(1);
      }
      login.mode = null;
      await new Promise((r) => setTimeout(r, 60_000));
      return connect();
    }

    if (STOP.has(code)) {
      logger.error(`Connection stopped (code ${code}). The session is used on another device or the account is restricted.`);
      process.exit(1);
    }

    logger.warn(`Alasan: ${lastDisconnect?.error?.message ?? "?"}`);
    if (code === 405) browserTry++;
    if (code === 405) logger.warn("Code 405 = WhatsApp menolak versi/klien — mencoba versi WA terbaru + identitas browser lain otomatis.");
    try { sock.ev.removeAllListeners(); sock.end?.(undefined); } catch {}
    // Belum pernah login: JANGAN reconnect otomatis — tiap socket baru = kode pairing baru,
    // jadi kode yang sedang diketik pengguna keburu kedaluwarsa. Tunggu sampai di-restart manual.
    if (!state.creds.registered) {
      // Kode pairing kedaluwarsa/terputus: buang creds setengah jadi supaya start berikutnya tidak
      // kena 401 loggedOut (dan tidak memicu cooldown yang tidak perlu).
      fs.rmSync(config.paths.session, { recursive: true, force: true });
      if (watchdog) { clearInterval(watchdog); watchdog = null; } // jangan biarkan watchdog membunuh proses yang sedang menunggu pairing
      logger.warn("Belum terdaftar — pairing code di atas masih berlaku. Bot berhenti mencoba ulang supaya kodenya tidak berganti; restart untuk kode baru.");
      return;
    }
    const delay = Math.min(30_000, 1000 * 2 ** attempts++);
    logger.conn(`Disconnected (code ${code ?? "?"}) — retrying in ${delay / 1000} s`);
    setTimeout(() => connect().catch((err) => logger.error(`reconnect: ${err.message}`)), delay);
  });
};

const startScheduler = () => {
  const every = (ms, task) => setInterval(task, ms).unref();

  const resetLimits = () => {
    const today = dayKey(config.timezone);
    if (db.settings.lastReset === today) return;

    const base = config.limit?.default ?? 25;
    const stale = Object.values(db.users).filter((user) => (user.limit ?? 0) < base);
    for (const user of stale) user.limit = base;

    db.settings.lastReset = today;
    db.save("users", "settings");
    if (stale.length) logger.ok(`Daily limit reset for ${stale.length} users`);
  };

  // Temp media (unduhan Baileys, hasil .rvo, konversi ffmpeg) menumpuk di tmp → buang yang kedaluwarsa.
  // Hanya file, bukan folder (cardbg, card-preview, menu tetap hidup); TTL longgar supaya tidak
  // menghapus file yang masih dipakai unduhan besar yang sedang berjalan.
  const TMP_TTL = 30 * 60_000;
  const cleanTmp = () => {
    if (!fs.existsSync(config.paths.tmp)) return;
    for (const name of fs.readdirSync(config.paths.tmp)) {
      try {
        const file = path.join(config.paths.tmp, name);
        const stat = fs.statSync(file);
        if (!stat.isFile()) continue;
        if (Date.now() - stat.mtimeMs > TMP_TTL) fs.rmSync(file, { force: true });
      } catch {}
    }
  };

  resetLimits();
  cleanTmp();
  every(60_000, resetLimits);
  every(60_000, () => db.flush());
  every(5 * 60_000, cleanTmp);
};

const shutdown = (signal) => {
  logger.info(`${signal} received — saving the database…`);
  db.flush();
  process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("exit", () => db.flush());
process.on("unhandledRejection", (err) => logger.error(`unhandledRejection: ${err?.stack ?? err}`));
process.on("uncaughtException", (err) => logger.error(`uncaughtException: ${err?.stack ?? err}`));

logger.banner({ name: config.name, version: config.version, node: process.versions.node });

db.load();
Object.assign((config.features ??= {}), db.settings.features); // toggle fitur dari .on owner
await registry.loadAll();
checkCards().then((r) => !r.ok && logger.warn(`Welcome/goodbye/level-up cards disabled: ${r.reason}`)); // warning only, the bot keeps running
registry.watch();
startScheduler();
await connect();
