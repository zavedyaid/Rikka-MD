# Struktur Proyek Rikka-MD

Peta singkat isi repo. Aturan: **kode runtime** ada di `lib/` (modul) + `plugins/` (perintah),
**titik masuk** di root, **aset** di `assets/` + `config/`, **data runtime** di `database/`
+ `session/` + `tmp/` (semuanya di-gitignore).

```
main.js          Titik masuk: koneksi Baileys, login/pairing, watchdog, scheduler.
handler.js       Alur pesan masuk (identity → gate → antispam → registrasi → command).
events.js        Event non-pesan: sambutan grup, revoke/antidelete, tolak panggilan.

lib/             Modul runtime (diimpor oleh root + plugins).
  core/          Baileys, config, database, logger, exec, plugins, antispam, utils, dll.
  ai/            Auto-AI, intents, vision.
  cards/         Renderer kartu (cards.js = tata letak, svg.js/ffmpeg, cardbg, banner-art).
  games/         Catur, 2048, UNO, suit (logika + gambar).
  group/         Manajemen grup, register, sambutan owner.
  i18n/          i18n.js (id/en). tr.js lama sudah dilebur ke sini.
  messaging/     Kirim pesan/media/stiker, link preview, channel, upload.
  net/           HTTP/curl/ekstrak/YouTube helper.
  rpg/           Ekonomi, level, market, casino, clan, raid, UI.

plugins/         Perintah (.cmd), satu berkas per perintah. Dimuat oleh lib/core/plugins.js.
  ai/ downloader/ game/ general/ group/ maker/ owner/ rpg/ tools/

assets/          Aset statis yang ikut repo (fonts, thumbnail, sprite catur, menu).
config/          config.json + levels.json + lang/{en,id}.json. Runtime, di-gitignore.
database/        JSON DB runtime (users, groups, settings, stats, clans, redeem).
session/         Sesi Baileys (kredensial login). Jangan diedit.
tmp/             Berkas sementara; dibersihkan otomatis oleh scheduler.

scripts/
  assets/        Generator aset (Python): banner, sprite catur, ikon RPG, thumbnail game.
  dev/           Skrip dev (Node .mjs): card-preview (npm run cards), upload-cdn.
  maintenance/   Skrip sekali-pakai bersejarah: fix-imports, patch-401 (sudah diterapkan).
  apply-baileys-patches.mjs  Patch idempotent library Baileys (jalan otomatis saat npm install).
  endpoint-audit.py          Audit cakupan endpoint API (npm run endpoints).

README.md        Dokumentasi lengkap.
```

## Menjalankan

```
npm start                       # atau: bash start.sh
pm2 restart rikka               # produksi (PM2, cwd /root/bot)
npm run cards                   # render semua kartu ke tmp/card-preview/*.jpg
```
