// Jalankan dari root bot: node patch-401.mjs
import fs from "node:fs";
const f = "main.js";
let s = fs.readFileSync(f, "utf8");
const old = `      fs.rmSync(config.paths.session, { recursive: true, force: true });
      login.mode = null;
      return connect();`;
const neu = `      fs.rmSync(config.paths.session, { recursive: true, force: true });
      if (!state.creds.registered) {
        logger.error("Ditolak WhatsApp (401) saat login baru. Berhenti agar tidak kena rate-overlimit. Tunggu 30-60 menit lalu jalankan ulang.");
        process.exit(1);
      }
      login.mode = null;
      await new Promise((r) => setTimeout(r, 60_000));
      return connect();`;
if (!s.includes(old)) { console.log("Blok tidak ditemukan, main.js sudah beda."); process.exit(1); }
fs.writeFileSync(f, s.replace(old, neu));
console.log("OK: main.js dipatch");
