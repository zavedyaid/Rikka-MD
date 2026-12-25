# Rikka-MD

> Bot WhatsApp modular berbasis **plugin** di atas **[@zavedyaid/baileys](https://github.com/zavedyaid/baileys)** (fork Baileys v2), dengan hot-reload tanpa build-step, pesan interaktif (list, katalog, promo, forward dari channel), **router API multi-provider**, link preview asli, serta sistem limit, level, dan EXP bawaan.

---

## 📑 Daftar Isi

- [Fitur Utama](#-fitur-utama)
- [Arsitektur & Struktur Direktori](#-arsitektur--struktur-direktori)
- [Prasyarat Sistem](#-prasyarat-sistem)
- [Panduan Instalasi & Menjalankan Bot](#-panduan-instalasi--menjalankan-bot)
  - [Instalasi di Linux / VPS (Ubuntu/Debian)](#1-instalasi-di-linux--vps-ubuntudebian)
  - [Instalasi di Termux (Android)](#2-instalasi-di-termux-android)
  - [Konfigurasi Awal (`config.json`)](#3-konfigurasi-awal-configjson)
  - [Menghubungkan WhatsApp (Pairing / QR)](#4-menghubungkan-whatsapp-pairing--qr)
  - [Manajemen Proses (PM2)](#5-manajemen-proses-pm2)
- [Panduan Pengembangan Plugin (`definePlugin`)](#-panduan-pengembangan-plugin-defineplugin)
  - [Struktur & Opsi Plugin](#struktur--opsi-plugin)
  - [Payload Argumen `run()`](#payload-argumen-run)
  - [Helper `ctx`](#helper-ctx)
  - [Contoh Implementasi Plugin](#contoh-implementasi-plugin)
- [Pesan Interaktif (`sendInteractive`)](#-pesan-interaktif-sendinteractive)
- [Router API (`lib/api.js`)](#-router-api-libapijs)
- [Konfigurasi Bot (`config.json`)](#-konfigurasi-bot-configjson)
- [Daftar Fitur](#-daftar-fitur)
- [Registrasi Pengguna](#-registrasi-pengguna)
- [Game RPG](#-game-rpg)
- [Kartu Gambar](#-kartu-gambar)
- [Perintah Owner](#-perintah-owner)
- [Sistem Limit, Level & EXP](#-sistem-limit-level--exp)
- [Kredit & Lisensi](#-kredit--lisensi)

---

## ✨ Fitur Utama

- **Plugin Modular dengan Hot-Reload**: Setiap file di `plugins/<kategori>/` dipindai otomatis. Menambah atau mengubah plugin langsung aktif tanpa me-restart bot.
- **Pesan Interaktif Bawaan Fork**: Gambar header, baris promo, tombol URL / salin / balas cepat, serta **List Menu** bertingkat (Utama, Kategori, Support) lewat `nativeFlow` `@zavedyaid/baileys`.
- **Menu Bertingkat**: Satu tombol *List Menu* berisi sub-list, baris balas ↩ langsung, dan daftar kategori yang dibuat otomatis dari plugin yang terpasang.
- **Kartu Balasan Konsisten**: Semua balasan me-reply kontak palsu *WhatsApp Business • Status*, teks biasa tampil sebagai kartu pratinjau, dan semua pesan keluar ditandai **diteruskan dari channel**. Balasan yang mengandung URL otomatis memakai **link preview asli** (judul, deskripsi & gambar diambil dari metadata halaman, cache 10 menit).
- **Router API Multi-Provider**: `lib/api.js` menyambung ke **API apa pun yang terdaftar** (`api.zavedya.id` bawaan; tambah/hapus/pilih lewat `.addapi` `.delapi` `.setapi` `.listapi`). Tiap plugin menyebut endpoint dan mengolah responsnya sendiri — 209 command + AutoAI siap pakai untuk AI, downloader, search, stalker, wiki, tools, manajemen grup, dan owner.
- **Alur Lagu 3 Langkah**: `.play <judul>` → pilih lagu dari list → lirik dengan link preview → lagunya (MP3).
- **Stiker 1:1**: Gambar, video, GIF, atau stiker jadi stiker persegi dengan crop tengah (`.s fit` tanpa crop).
- **Registrasi Wajib**: `.register` (nama → umur → gender) lalu pengguna mendapat **kartu register** bergambar lengkap dengan nomor SN dan nomor kartu. Command (termasuk AutoAI) hanya bisa dipakai setelah terdaftar; owner dikecualikan.
- **Game RPG Lengkap**: Tas (`.inv`), status hero, berburu, dungeon + boss, menambang, memancing, toko, tempa, hadiah harian/mingguan/peti, driver **ojol / gocar / gofood**, lawan pemain via tag (**duel, balap, rampok, suit PvP**), dan **leaderboard** multi-kategori — semuanya tampil sebagai **kartu gambar** dan hanya bisa dipakai di grup.
- **Kartu Bergaya Kaca**: Register, profil, welcome, goodbye, level-up, hero, tas/toko, dan hasil aksi RPG memakai gaya yang sama (dirender ffmpeg + font Poppins).
- **Foto Profil di Kartu Balasan**: Gambar di kartu *WhatsApp Business • Status* adalah foto profil pengirim perintah.
- **Sapaan Owner**: Bot menyapa setiap owner chat di grup (dengan jeda agar tidak spam).
- **Limit, Level & EXP**: Limit harian per pengguna, notifikasi naik level otomatis, dan akses premium.
- **Donasi via Katalog WhatsApp**: `.donasi` mengirim satu pesan produk katalog dengan nomor e-wallet di dalamnya.
- **Fitur Privat Terpisah**: fitur privat (mis. unggah status HD) tidak disertakan di repo publik ini; tersimpan di repo backup pribadi.
- **Kontrol Akses per Command**: Batasan `access` (owner, premium, grup, private, admin, bot-admin) per plugin, pesan lama diabaikan (`behavior.staleAfterSeconds`), dan saran command bila salah ketik.

---

## 📂 Arsitektur & Struktur Direktori

```text
├── main.js                   # Boot, koneksi, reconnect otomatis, scheduler
├── handler.js                # Alur pesan masuk + seluruh middleware
├── events.js                 # Sambutan grup, buka/tutup, anti-delete, anti-call
├── config/
│   ├── config.json           # File konfigurasi utama
│   ├── lang/                 # Teks dua bahasa (en.json / id.json)
│   └── levels.json           # Tier level bernama (Rookie … Mythic)
├── assets/                   # Semua aset media (bukan di config/)
│   ├── thumbnail/            # Sampul link preview 16:9 — ACAK tiap kirim (1..N.jpg, tanpa file thumbnail.jpg)
│   ├── reply/                # Gambar acak 1:1 untuk kartu pratinjau balasan
│   ├── menu/                 # rikka.mp4 (GIF header .menu) + rikka-short.mp3 + rikka-all.mp3 (WAJIB ada)
│   ├── cards/                # Ikon item RPG (rpg/*.png)
│   ├── chess/                # Sprite papan catur
│   ├── fonts/                # Poppins (render kartu)
│   ├── games/                # Banner & engine game HTML (dino, 2048, abyss, chessai)
│   └── qris.jpg              # (opsional) Gambar QRIS untuk .donasi
├── lib/                      # Inti bot (tidak di-hot-reload — wajib restart)
│   ├── api.js                # Router multi-API: api.get / api.post (default + nama API), api.use(nama)
│   ├── core/baileys.js        # Satu pintu import @zavedyaid/baileys (ganti lib cukup di sini)
│   ├── channel.js            # Label "diteruskan dari channel" di semua pesan
│   ├── config.js             # Loader konfigurasi
│   ├── database.js           # Database JSON lokal
│   ├── extract.js            # Pembantu membaca respons API (teks, daftar, media, profil)
│   ├── groups.js             # Cache grup + cek admin
│   ├── interactive.js        # Pesan gambar + promo + tombol/list
│   ├── preview.js            # Kartu pratinjau + realLinkPreview (og:title/description/image dari URL)
│   ├── levelup.js            # Notifikasi naik level
│   ├── logger.js             # Log & banner konsol (ASCII art maskot + nama bot + kredit)
│   ├── banner-art.js         # Seni ASCII hasil scripts/assets/make-banner-art.py (jangan diedit manual)
│   ├── plugins.js            # definePlugin + loader (hot-reload)
│   ├── serialize.js          # Pesan mentah → ctx
│   ├── songs.js              # Cache hasil .play untuk .ytplay
│   ├── sticker.js            # Media → stiker
│   ├── targets.js            # Target @mention / reply / nomor + pencocokan anggota grup
│   ├── access.js             # Aturan akses command (dipakai handler & AutoAI)
│   ├── exec.js               # Eksekusi command: akses → limit → run → pesan limit (handler & AutoAI)
│   ├── groupstatus.js        # Status grup media (gambar / video / voice note) lewat relay manual
│   ├── cards.js              # Render kartu (welcome, goodbye, levelup, register, profile, hero, grid, result) — ffmpeg + font Poppins
│   ├── register.js           # Registrasi: sesi tanya-jawab, SN/nomor kartu, gerbang "wajib terdaftar"
│   ├── ownergreet.js         # Sapaan saat owner chat di grup
│   ├── rpg.js                # Data & aturan game RPG (item, monster, harga, hadiah)
│   ├── rpgui.js              # Kartu & caption RPG (tas, toko, hero, hasil aksi)
│   ├── media.js              # audio → video untuk status grup
│   ├── vision.js             # AI membaca gambar / video (frame) + fallback antar-model
│   ├── autoai.js             # AutoAI: karakter Rikka Takanashi, riwayat, pemicu grup
│   ├── http.js               # fetch aman untuk .get/.post (blokir alamat lokal/privat, batas ukuran)
│   ├── upload.js             # Unggah file ke cdn.zavedya.id → link (uploadFile / uploadImage)
│   └── utils.js              # jid, waktu, teks, media, cache, http, thumbnail acak
└── plugins/                  # Seluruh command (hot-reload)
    ├── general/              # menu, ping, profil, register, afk, owner, donate, redeem, lang, level, sc (14)
    ├── ai/                   # aichat, agent, aiimage, aio, aimodels, autoai, editimage, ghibli, img2video, actionfigure, resetai (11)
    ├── downloader/           # play, ytplay, ytmp3, ytmp4, tiktok, instagram, facebook, twitter, aio (19)
    ├── search/               # pencarian (4)
    ├── stalker/              # stalker (2)
    ├── tools/                # removebg, tourl, tempmail, converter, http get/post/… (16)
    ├── group/                # tagall, hidetag, add, kick, promote, demote, set, on/off, swgc, … (17)
    ├── game/                 # game & engine HTML (20)
    ├── image/                # edit gambar (9)
    ├── anime/                # anime (2)
    ├── manga/                # manga (3)
    ├── manhwa/               # manhwa (1)
    ├── nsfw/                 # nsfw (12)
    ├── rpg/                  # inv, rpg, berburu, dungeon, nambang, mancing, daily, weekly, peti, toko, beli, jual, pakai, equip, tempa, ojol, gocar, gofood, balap, suitpvp, leaderboard (41)
    ├── maker/                # sticker, stikeraudio, brat, smeme, auralys, quoted-chat (6)
    └── owner/                # eval, exec, restart, setmode, plugin manager, akses, join/leave, cardtest (32)
```

Import antar-modul memakai path relatif, contoh (dari `plugins/<kategori>/x.js`) `import { db } from "../../lib/database.js"`.

> ⚠️ **Hot-reload hanya untuk `plugins/`.** Mengubah file di `lib/`, `handler.js`, `events.js`, `main.js`, atau `config/` wajib **Restart** bot. Bila hanya sebagian file yang diganti, plugin yang di-reload tetap memakai `lib/` versi lama di memori dan muncul error `does not provide an export named …`.

---

## ⚙️ Prasyarat Sistem

- **Node.js**: Versi `20.11` atau lebih baru (`v22.x` LTS direkomendasikan).
- **FFmpeg**: Diperlukan untuk stiker (termasuk animasi WebP) dan pembuatan thumbnail.
- **Git**: Untuk instalasi dan sinkronisasi source code.
- **RAM**: Minimal 256 MB (direkomendasikan 512 MB+).

---

## 🚀 Panduan Instalasi & Menjalankan Bot

### 1. Instalasi di Linux / VPS (Ubuntu/Debian)

```bash
# Update repository & install paket pendukung
sudo apt update && sudo apt upgrade -y
sudo apt install ffmpeg git -y

# Install Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install nodejs -y

# Clone repository
git clone https://github.com/ZavedyaID/Rikka-MD.git
cd Rikka-MD

# Install dependensi Node.js
npm install
```

### 2. Instalasi di Termux (Android)

```bash
# Update paket Termux
pkg update && pkg upgrade -y
pkg install nodejs-lts ffmpeg git -y

# Clone repository
git clone https://github.com/ZavedyaID/Rikka-MD.git
cd Rikka-MD

# Install dependensi
npm install
```

### 3. Konfigurasi Awal (`config.json`)

Buka dan sesuaikan berkas `config/config.json`:

```json
{
  "name": "Rikka-MD",
  "owner": "NamaKamu",
  "number": "",
  "prefix": "^[.]",
  "timezone": "Asia/Jakarta",
  "ownerNumbers": ["628xxxxxxxxxx"],
  "newsletterJid": "120363xxxxxxxxxx@newsletter",
  "channel": "https://whatsapp.com/channel/xxxxxxxx",
  "ChannelName": "Nama Channel Kamu",
  "limit": { "default": 25 },
  "features": {
    "selfMode": false,
    "antiCall": false,
    "statusReact": false,
    "cmdSuggest": true,
    "levelUpNotif": true
  }
}
```

> 💡 **Catatan Konfigurasi:**
> - `ownerNumbers` wajib diisi dengan nomor owner (format kode negara, tanpa `+`).
> - `newsletterJid`, `channel`, dan `ChannelName` dipakai untuk label **diteruskan dari channel**; `channel` harus berupa URL agar tombol *Channel* muncul.
> - Berkas dibaca saat bot menyala. Setelah mengubah `config.json`, **Restart** bot.
> - Isi `donate` (nomor DANA/GoPay, link katalog) untuk fitur `.donasi`. Gambar kartu otomatis diambil dari gambar link katalog (og:image / QRIS); QRIS lokal `assets/qris.jpg` cuma fallback kalau fetch gagal.

### 4. Menghubungkan WhatsApp (Pairing / QR)

Jalankan bot melalui terminal:

```bash
npm start
```

1. Terminal menanyakan **Login pakai pairing code? [y/N]**.
2. Jawab `y` untuk **Pairing Code** (direkomendasikan), lalu masukkan nomor WhatsApp bot dengan kode negara (contoh: `62812xxxxxxxx`, atau isi `number` di `config.json` agar tidak ditanya).
3. Masukkan kode yang muncul di terminal ke WhatsApp:
   - Buka WhatsApp di ponsel ➔ **Perangkat Tertaut** ➔ **Tautkan Perangkat** ➔ **Tautkan dengan nomor telepon saja**.
4. Jawab `n` bila ingin memakai **QR Code**, lalu pindai QR yang tampil di terminal.
5. Sesi tersimpan di folder `session/`.

> **Troubleshooting Sesi:** Bila koneksi terputus terus atau sesi korup, hapus folder `session/` lalu jalankan ulang bot. Bot akan menyambung ulang otomatis bila koneksi terputus biasa.

### 5. Manajemen Proses (PM2)

Gunakan PM2 untuk menjaga bot tetap berjalan di latar belakang dan auto-restart saat server reboot:

```bash
# Install PM2 secara global
npm install -g pm2

# Jalankan bot dengan PM2
pm2 start main.js --name "rikka"

# Simpan state PM2
pm2 save
pm2 startup
```

Mode pengembangan (restart otomatis saat `lib/`, `handler.js`, atau `events.js` berubah):

```bash
npm run dev
```

---

## 🛠️ Panduan Pengembangan Plugin (`definePlugin`)

Tambahkan file `.js` baru di `plugins/<kategori>/` — langsung aktif tanpa restart. File berawalan `_` diabaikan. Kategori menu dibuat otomatis dari field `category`.

### Struktur & Opsi Plugin

```js
import { definePlugin } from "../../lib/plugins.js";

export default definePlugin({
  name: "namacmd",             // Nama command (wajib, otomatis huruf kecil)
  aliases: ["alias"],          // Nama lain pemanggil command
  category: "tools",           // Kategori menu (ai, downloader, search, tools, dll)
  description: "Deskripsi",    // Deskripsi singkat
  usage: "namacmd <teks>",     // Contoh pemakaian
  limit: 1,                    // Biaya limit per pemakaian (0 = gratis)
  exp: 10,                     // EXP yang didapat per pemakaian
  hidden: false,               // true = tidak tampil di menu
  access: {                    // Batasan akses
    owner: false,              // Khusus owner
    premium: false,            // Khusus premium
    group: false,              // Hanya di grup
    private: false,            // Hanya di private chat
    admin: false,              // Pengirim harus admin grup
    botAdmin: false,           // Bot harus admin grup
  },
  async run({ ctx, sock, db, config, registry, user, role }) {
    // Logika fitur ditulis di sini
  },
  // Opsional: dijalankan untuk SETIAP pesan (mis. AFK, anti-link), bukan hanya command
  // async passive(env) {},
});
```

> Plugin boleh hanya memakai `passive` tanpa `run`. Bila `run` melempar error, handler membalas pesan error dan **mengembalikan limit**.

### Payload Argumen `run()`

| Parameter | Tipe | Deskripsi |
| :--- | :--- | :--- |
| `ctx` | `Object` | Pesan terurai: teks, pengirim, argumen, media, serta helper balasan (lihat tabel di bawah) |
| `sock` | `Object` | Instance socket @zavedyaid/baileys |
| `msg` | `Object` | Pesan mentah dari Baileys |
| `db` | `Object` | Database JSON (`db.users`, `db.groups`, `db.settings`, `db.stats`, `db.save(tabel)`) |
| `config` | `Object` | Isi `config/config.json` |
| `registry` | `Object` | Daftar plugin terpasang (`registry.categories()`, `registry.resolve(nama)`) |
| `user` | `Object` | Data pengguna pengirim (`limit`, `level`, `exp`, `afk`, …) |
| `chat` | `Object` | Data chat / grup saat ini |
| `role` | `Object` | `{ owner, premium }` status pengirim |
| `group()` | `Function` | `await group()` → info grup (`isAdmin`, `isBotAdmin`, …) |

### Helper `ctx`

| Properti / Fungsi | Deskripsi |
| :--- | :--- |
| `ctx.chatId`, `ctx.senderId`, `ctx.senderNumber`, `ctx.pushName` | Identitas chat dan pengirim |
| `ctx.isGroup`, `ctx.fromMe` | Penanda grup / pesan dari bot sendiri |
| `ctx.prefix`, `ctx.command`, `ctx.args`, `ctx.argsStr`, `ctx.hasArgs` | Prefix, nama command, dan argumen (array / string) |
| `ctx.text`, `ctx.quotedText`, `ctx.quotedSender`, `ctx.mentionedJid` | Teks pesan, teks & pengirim pesan yang di-reply, serta mention |
| `ctx.hasMedia`, `ctx.fetchMedia()` | Cek media; `fetchMedia()` → `{ buffer, kind, mimetype }` (dari pesan atau yang di-reply) |
| `ctx.reply(isi, opsi)` | Balas pesan. Opsi: `quoted` (`true` pesan asli · `false` tanpa reply), `preview` (`false` atau `{ title, body, thumbnail, large, url }`), `mentions` |
| `ctx.card(teks, opsi)` | Kartu besar: gambar + promo + tombol |
| `ctx.adReply(teks, opsi)` | Balasan dengan kartu pratinjau kustom |
| `ctx.react(emoji)`, `ctx.edit(pesan, teks)`, `ctx.delete(key)`, `ctx.typing()` | Reaksi, edit, hapus, indikator mengetik |

### Contoh Implementasi Plugin

#### 1. Command Sederhana (Teks & Utilitas)

```js
import { definePlugin } from "../../lib/plugins.js";

export default definePlugin({
  name: "say",
  aliases: ["echo"],
  category: "tools",
  description: "Bot mengulang teksmu",
  usage: "say <teks>",
  async run({ ctx }) {
    if (!ctx.hasArgs) return ctx.reply(`❌ Contoh: *${ctx.prefix}say halo*`);
    await ctx.reply(ctx.argsStr);
  },
});
```

#### 2. Command Pengolah Media (Stiker)

```js
import { definePlugin } from "../../lib/plugins.js";
import { makeSticker } from "../../lib/sticker.js";

export default definePlugin({
  name: "s",
  aliases: ["stiker", "sticker"],
  category: "maker",
  description: "Ubah gambar/video jadi stiker 1:1",
  limit: 1,
  async run({ ctx, config }) {
    const media = await ctx.fetchMedia();
    if (!media || !["image", "video"].includes(media.kind)) {
      return ctx.reply(`❌ Kirim / reply gambar atau video dengan caption *${ctx.prefix}s*`);
    }
    const sticker = await makeSticker(media.buffer, {
      animated: media.kind === "video",
      packname: config.sticker.packname,
      author: config.sticker.author,
    });
    await ctx.reply(sticker, { type: "sticker" });
  },
});
```

#### 3. Command yang Memanggil API Zavedya

```js
import { definePlugin } from "../../lib/plugins.js";
import { api, ApiError } from "../../lib/api.js";

export default definePlugin({
  name: "gemini",
  aliases: ["gem"],
  category: "ai",
  description: "Tanya Google Gemini",
  usage: "gemini <pertanyaan>",
  limit: 1,
  async run({ ctx }) {
    const prompt = ctx.argsStr || ctx.quotedText;
    if (!prompt) return ctx.reply(`❌ Contoh: *${ctx.prefix}gemini jelaskan AI*`);

    ctx.react("⏳");
    try {
      const data = await api.get("/ai/gemini", { prompt, model: "gemini-3.6-flash" });
      if (!data.text) throw new ApiError("Jawaban kosong dari API.");
      await ctx.reply(data.text);
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err; // handler membalas pesan error & mengembalikan limit
    }
  },
});
```

---

## 🔘 Pesan Interaktif (`sendInteractive`)

`lib/interactive.js` membungkus API `nativeFlow` fork: satu pesan = gambar header + baris promo + teks + tombol. Promo diatur di `config.json → promo` dan selalu ikut kecuali `offer: false`.

```js
import { sendInteractive } from "../../lib/interactive.js";

await sendInteractive(sock, ctx.chatId, {
  text: "Pilih salah satu 👇",
  buttons: [
    { type: "url", text: "🌐 Website", url: "https://zavedya.id" },
    { type: "copy", text: "📋 Salin", code: "ZavedyaID" },
    { type: "quick", text: "📋 Menu", id: ".menu" },
    {
      type: "list",
      text: "📂 Pilih",
      sections: [{ title: "Utama", rows: [{ title: "🏓 Ping", description: "Cek status", id: ".ping" }] }],
    },
  ],
  mentions: [ctx.senderId],
});
```

| Opsi | Deskripsi |
| :--- | :--- |
| `text` | Isi pesan (caption gambar) |
| `buttons` | Tombol `url`, `copy`, `call`, `quick`, atau `list` |
| `wrap` | `{ text, title }` — bungkus semua tombol jadi satu tombol yang membuka sheet baris ↩ (sekali tap langsung jalan) |
| `image` | Buffer gambar header (default `assets/thumbnail/thumbnail.jpg`) |
| `offer` | `false` untuk mematikan baris promo |
| `quoted`, `mentions`, `footer` | Reply, mention, dan footer pesan |

Id baris (`id`) dijalankan sebagai command saat dipilih, misalnya `.menu all`.

---

## 🔌 Router API Multi-Provider (`lib/api.js`)

Daftar base URL disimpan di `database/settings.json → settings.apis`; router **hanya memakai API yang terdaftar di situ**.

- **Bawaan**: `zavedya` → `https://api.zavedya.id` (ada sejak instalasi pertama; boleh dihapus kalau ada API lain).
- **Kelola (owner)**: `.addapi <nama> <url>` · `.delapi <nama>` (semua API setara, termasuk zavedya — kalau daftar jadi kosong, bawaan di-seed ulang otomatis) · `.setapi <nama>` (pilih default; `.setapi` tanpa argumen balik ke bawaan bila ada) · `.listapi`.
- **Pakai di plugin**:

```js
const data = await api.get("/search/pinterest", { query: "anime", limit: 20 });        // → API default
const hasil = await api.get("/ai/gpt", { prompt }, "custom");                          // → API bernama "custom"
const z = api.use("custom"); await z.get("/x"); await z.post("/y", { a: 1 });          // objek terikat nama
// → GET <base>/v1/<path>?…
```

- **API per-plugin**: plugin bisa mendeklarasikan field `api: "nama"` di `definePlugin` — semua `api.get`/`api.post` di dalam plugin itu (tanpa nama eksplisit) otomatis diarahkan ke API tersebut. Plugin tanpa field `api` memakai API default (`api.use(nama)` dan nama eksplisit tetap menang).
- **API per-model AI**: owner pakai `.modelapi <model> <api>` untuk mengarahkan model tertentu (mis. `gemini`) ke API tertentu; `.modelapi` melihat daftar, `.modelapi <model> reset` menghapus. Dipakai semua command AI & AutoAI lewat `lib/vision.js` (disimpan di `settings.modelApis`).

- Semua base URL memakai path `/v1/...` sama; URL yang didaftarkan boleh mengandung path sendiri.
- Header `User-Agent` dikirim otomatis, batas waktu `API_TIMEOUT` (diatur di bagian atas `lib/api.js`).
- HTTP gagal atau `status` bukan `success` melempar `ApiError` — handler menampilkannya sebagai pesan ❌ dan mengembalikan limit.
- `lib/extract.js` berisi pembantu membaca respons di plugin (`pickText`, `listOf`, `collectMedia`, `profileLines`, dll).
- `lib/upload.js` mengunggah gambar / video / audio / dokumen WhatsApp ke `https://cdn.zavedya.id/upload` agar API yang butuh `imageUrl` (removebg, nanobanana, converter) bisa dipakai dari gambar.

> API Zavedya membatasi permintaan berulang dari IP + User-Agent yang sama (cooldown 10 menit). Hindari memanggil endpoint yang tidak perlu dari satu command.

---

## 🧰 Konfigurasi Bot (`config.json`)

| Kunci | Fungsi & Deskripsi |
| :--- | :--- |
| `name`, `owner`, `version` | Nama bot, nama owner, dan versi |
| `number` | Nomor bot untuk pairing code (kosong = ditanya saat start) |
| `prefix` | Regex prefix command (bawaan `^[.]`) |
| `timezone` | Zona waktu untuk sapaan dan jam |
| `ownerNumbers`, `ownerLids` | Daftar nomor / LID owner |
| `newsletterJid`, `channel`, `ChannelName` | Label diteruskan dari channel + tombol Channel |
| `limit.default` | Limit harian awal tiap pengguna |
| `behavior.staleAfterSeconds` | Pesan yang lebih lama dari ini diabaikan |
| `features.selfMode` | `true` = hanya owner yang bisa memakai bot |
| `features.antiCall` | Tolak panggilan masuk |
| `features.statusReact` | Reaksi otomatis ke status |
| `features.cmdSuggest` | Saran command bila salah ketik |
| `features.levelUpNotif` | Notifikasi naik level otomatis |
| `features.registerRequired` | `true` (bawaan) = wajib `.register` sebelum memakai bot; `false` = bebas |
| `features.ownerGreet` | Bot menyapa saat owner chat di grup (per grup: `.on` / `.off ownergreet`) |
| `ownerGreet.cooldownMinutes` | Jeda sapaan per owner per grup (bawaan `30`, `0` = setiap pesan owner) |
| `features.cardChannelLabel` | `false` (bawaan) = gambar kartu dikirim bersih tanpa label "diteruskan dari channel" (label itu membuatnya tampak seperti link-preview); `true` = tetap berlabel |
| `features.senderThumb` | `false` = gambar kartu balasan kembali acak (bukan foto profil pengirim) |
| `promo` | Baris promo di pesan interaktif (`text`, `code`, `url`, `hours`) |
| `social` | Link website, GitHub, dan grup |
| `sticker` | `packname` dan `author` stiker |
| `donate` | `catalog`, `title`, `description`, `text`, `accounts`, `links` untuk `.donasi` |

---

## 📋 Daftar Fitur

| Kategori | Command |
| :--- | :--- |
| **general** | `.menu`, `.sc` (info script + tombol GitHub), `.ping`, `.register`, `.kartu`, `.unreg`, `.profil` (kartu), `.level` (kartu level & progres EXP; alias `.rank` `.exp`), `.afk`, `.owner`, `.donasi`, `.tqto` |
| **ai** | `.gemini`, `.claude`, `.gpt`, `.deepseek`, `.glm`, `.kimi`, `.qwen`, `.minimax`, `.hunyuan`, `.stepfun`, `.sonus`, `.agnes`, `.coding`, `.free`, `.aimodels`, `.flux` (gambar), `.nanobanana` (edit gambar) |
| **downloader** | `.play` (list lagu → lirik → audio), `.ytmp3`, `.ytmp4`, `.tiktok` (`.tt`: tanpa watermark + caption lengkap + musik MP3), `.dailymotion`, `.likee`, `.rednote`, `.pindl`, `.soundcloud`, `.spotify`, `.mediafire`, `.terabox` |
| **search** | `.pinterest`, `.konachan`, `.dafont`, `.dramabox`, `.gnews`, `.scsearch`, `.yts`, `.lirik` |
| **stalker** | `.githubstalk`, `.tiktokstalk`, `.youtubestalk`, `.instagramstalk`, `.twitterstalk` |
| **wiki** | `.hok` (Honor of Kings), `.wuwa` (Wuthering Waves) |
| **tools** | `.removebg`, `.converter`, `.tempmail`, `.tourl` (unggah media / link file ke CDN → link), `.cekidch` (ID & detail lengkap channel), `.get` `.post` `.put` `.patch` `.delete` `.head` `.curl` (premium) |
| **group** | `.tagall`, `.hidetag`, `.add`, `.kick` (`.dor`), `.promote`, `.demote`, `.opengc`, `.close`, `.linkgc`, `.revoke`, `.infogc`, `.listadmin`, `.set`, `.on` / `.off`, `.swgc` |
| **ai** (tambahan) | AutoAI Rikka (balas otomatis), `.resetai` |
| **rpg** | `.inv` (`.inventory` `.tas`), `.rpg` (`.hero`; `.rpg help`), `.rekening`, `.setpin`, `.deposit`, `.tarik`, `.transfer`, `.dukcapil`, `.kerja`, `.petualang`, `.penjara`, `.makan`, `.surat`, `.kendaraan`, `.rumah`, `.bpjs`, `.rs`, `.nikah`, `.usaha`, `.misi`, `.ojol`, `.gocar`, `.gofood`, `.duel`, `.balap`, `.suitpvp`, `.rampok`, `.buy`, `.sell`, `.berburu`, `.dungeon`, `.nambang`, `.mancing`, `.daily`, `.weekly`, `.peti`, `.toko`, `.beli`, `.jual`, `.pakai`, `.equip`, `.unequip`, `.tempa`, `.leaderboard` (`.top` `.lb`) |
| **maker** | `.s` / `.stiker` (1:1; `.s fit` tanpa crop) |

Contoh:

```text
.play virgoun surat cinta untuk starla
.pin aesthetic wallpaper | 8
.ytmp4 https://youtu.be/xxxx 720
.lirik Virgoun | Surat Cinta Untuk Starla
.removebg  (kirim / reply gambar)
```

> Nama parameter beberapa endpoint (mis. `converter`, `nanobanana`, stalker, wiki) mengikuti dugaan awal. Bila ada yang gagal, sesuaikan satu baris `PATH` / parameter di plugin terkait — hanya plugin itu yang perlu diubah.

---

## 👑 Perintah Owner

Khusus owner (`ownerNumbers` di config.json **atau** yang ditambah lewat `.addowner`):

```text
• .setmode <self|public>        • .restart
• .eval <kode> (.ev, >)         • .exec <perintah> (.sh, $)

Plugin (langsung aktif, hot-reload)
• .addplugin <nama|kategori/nama> (.sf, .saveplugin)
> Simpan plugin baru ATAU perbarui yang sudah ada. Kode dari reply teks,
> file .js yang dikirim, atau ditulis setelah nama. Sintaks dicek dulu; kalau gagal
> dimuat, otomatis kembali ke versi lama. Cadangan: database/plugin-backup/
• .getplugin <nama> (.gp)       • .delplugin <nama> (.dp)       • .listplugin [kategori]

Akses
• .addowner / .delowner / .listowner
• .addprem <target> [hari|perm] / .delprem / .listprem   (default 30 hari)
• .ban / .unban <target>
> Target: @mention, reply pesan, atau nomor (62812… / 0812…)

Grup
• .join <link grup>             • .leave

```

### Pengaturan: `.set` dan `.on` / `.off`

Dua command ini punya dua "lingkup": **group** (admin grup, di dalam grup) dan **owner** (khusus owner).

```text
.set group name <teks>            .set owner name <teks>      (nama profil bot)
.set group desc <teks|->          .set owner bio <teks>
.set group pp (kirim/reply gambar) .set owner pp (kirim/reply gambar)
.set group welcome <teks|reset>   .set owner mode <self|public>
                                  .set owner autoread <all|group|private|off>
                                  .set owner cardstyle <preview|image>
.set group goodbye <teks|reset>   .set owner persona <teks|reset>   (karakter AutoAI)
(variabel: @user @subject @count @desc @author)   .set owner aimodel <gemini|gpt|claude|…>
Singkatan: .setbio  .setwelcome  .setgoodbye  .setname  .setdesc  (.set bio … juga jalan untuk owner)
.set group chat <admin|all>       .set group edit <admin|all>
.set group add <admin|all>        .set group approval <on|off>
.set group ephemeral <off|24h|7d|90d>

.on / .off                        → daftar fitur + status
.on welcome | goodbye | adminnotif | antilink | delete   → fitur grup (admin grup)
                                  (adminnotif = notif promote & demote)
.on autoai                        → AutoAI di grup ini (khusus owner)
.on bot                           → bot aktif/mati di satu grup (owner)
.on owner selfmode | autoai | autoread | limitnotice | anticall | statusreact | cmdsuggest | levelup   → fitur bot (owner)
```

Pengaturan `.on owner …` tersimpan di `database/settings.json` dan dipakai lagi setelah restart.

### AutoAI (Rikka Takanashi)

Balasan otomatis tanpa command, dengan karakter Rikka Takanashi (Chuunibyou demo Koi ga Shitai!); **panggilan untuk owner mengikuti bahasa balasan + gender owner** (diatur `lib/ai/owner.js`, bisa diubah lewat `.set owner gender|callname|petname`): Indonesia → "sayangkuh/sayang" + "ganteng" (cowok) / "cantik" (cewek); English → "my darling/sweetheart/my love/honey" + "handsome" (cowok) / "beautiful" (cewek) — bukan "darling" sendirian.
- Chat pribadi: `.on owner autoai` (membalas semua teks).
- Grup: `.on autoai` di grup itu (khusus owner). Bot membalas bila di-mention, pesannya di-reply, atau namanya ("Rikka") disebut.
- Ganti karakter: `.set owner persona <teks>` (`reset` untuk kembali ke Rikka). Ganti AI: `.set owner aimodel <nama>`.
- Ada jeda 5 detik per pengguna (owner bebas) dan ingatan 6 pesan terakhir per chat (`.resetai` untuk menghapus).
- **Membaca media apa pun**: gambar, video, audio/voice note, dokumen (txt/json/csv/pdf) dan stiker. Jenisnya dideteksi dari isi file (magic bytes), jadi foto/video yang dikirim sebagai dokumen tetap dibaca sebagai gambar/video. Video dibaca lewat satu cuplikan frame, audio dipotong maks 50 detik (butuh ffmpeg).
- **Semua perintah di `.menu` bisa dipicu lewat obrolan** (AutoAI harus aktif di chat itu; hak akses & limit sama persis seperti mengetik command). Urutannya: (1) aturan kalimat — "tutup grup ini", "putar lagu …", link TikTok / YouTube / Spotify / dll → pengunduh yang cocok, gambar + "hapus background" → `.removebg`, gambar / video + "jadikan stiker" → `.s`, gambar / video / audio + "jadikan link" → `.tourl`, "stalk github …", "lirik …", "gambarkan …", "menu", "level saya", dst; (2) bila terdengar seperti permintaan tapi tak ada aturan yang cocok, **router AI** memilih satu perintah dari seluruh katalog yang boleh dipakai pengirim; (3) selain itu Rikka mengobrol. Perintah berbahaya (`eval exec restart addplugin delplugin getplugin addowner delowner`) tidak pernah bisa dipicu. Audio / voice note dikenali sebagai lampiran (bisa dijadikan link / status grup lewat kalimat), tetapi **isinya belum bisa didengarkan** — tidak ada API transkripsi.
- **Perintah grup / owner lewat obrolan** (khusus yang berhak): Kalimat yang jelas dikenali langsung tanpa menunggu AI (`lib/intents.js`: "tutup grup ini", "bukain gc", "tag semua …", "keluarkan @user", "jadikan admin @user", "nyalakan welcome", "ganti nama grup jadi …", "list owner", "beri premium 30 hari" …); selain itu AI yang memilih lewat penanda `[[CMD: …]]`. Kalimat berisi larangan ("jangan tutup grup") atau pertanyaan ("kenapa grup ditutup?") diabaikan. *"Rikka, tutup grup ini"* → `.close`. Admin grup dan owner bisa memicu perintah grup (`open close tagall hidetag linkgc revoke infogc listadmin kick promote demote add on off set`); **hanya owner** yang bisa memicu perintah owner (`listowner listprem addprem delprem ban unban listplugin join leave`). Hak akses dicek ulang seperti command biasa (admin / bot-admin), target `kick/promote/demote` harus dari mention atau reply asli, dan `eval exec restart addplugin delplugin addowner delowner` **tidak pernah** bisa dipicu lewat AutoAI. Anggota biasa tidak mendapat tindakan apa pun.

### Pesan limit

Setiap command berlimit yang berhasil dijalankan — termasuk lewat AutoAI dan tombol list `.play` — diikuti pesan singkat, mis. `🎟️ Limit terpakai 1 • sisa 24/25`, dengan peringatan bila sisa ≤ 3 atau habis. Command yang gagal mengembalikan limitnya dan tidak memunculkan pesan. Premium dan owner tidak dipotong. Matikan pesannya dengan `.off owner limitnotice` (limit tetap terpotong).

### AI membaca gambar & video

Semua command AI (`.gemini .gpt .claude .deepseek …`) menerima gambar / video: kirim atau reply media dengan command-nya (teks boleh kosong → "jelaskan isi gambar"). Gambar diunggah ke `cdn.zavedya.id` lalu dikirim ke API sebagai `imageUrl`; video diambil satu frame-nya dulu. Bila model pilihan tidak bisa membaca gambar (error atau menjawab `[TANPA_GAMBAR]`), bot otomatis mencoba model lain (`gemini → gpt → claude → qwen → kimi`, maks 3 percobaan) dan memberi catatan di akhir jawaban. Ubah urutan / nama parameter di `lib/vision.js` (`VISION_CHAIN`, `VISION_PARAM`). Uji manual: `.curl "https://api.zavedya.id/v1/ai/gemini?prompt=apa&imageUrl=https://…"`.

### Kartu gambar (welcome • goodbye • level-up)

Notifikasi anggota masuk / keluar dan level-up tampil sebagai **link preview besar** berisi kartu bergambar (foto profil, nama, nama grup, jumlah anggota; level-up memakai bar progres EXP). Kartu dirender dengan ffmpeg (`drawtext` + `overlay`) memakai font Poppins — tanpa library tambahan. Bila render gagal, bot jatuh kembali ke foto profil + teks atau teks saja.
- Latar kartu **digambar kode** (`lib/cardbg.js`) — tidak ada berkas gambar latar, jadi repo tetap ringan. Hasilnya di-cache di `tmp/cardbg/`. Font: `assets/fonts/` (Poppins, lisensi OFL). Tata letak teks ada di `lib/cards.js`.
- Banner konsol: ganti gambar maskot lewat `python3 scripts/assets/make-banner-art.py gambar.png` (menulis ulang `lib/banner-art.js`). `BANNER_ASCII=1` memakai huruf biasa tanpa karakter braille; `BANNER_SIZE=large|small|tiny|none` memaksa ukuran. Konsol panel / pipe (lebar tak diketahui, mis. Pterodactyl di HP) otomatis memakai ukuran kecil.
- Ganti desain: ubah warna / cahaya di `LOOK` dan panel / judul / kolom di `CARDS` dalam `lib/cardbg.js`, sesuaikan koordinat teks di `LAYOUT` (`lib/cards.js`). Tidak perlu menjalankan skrip apa pun — hapus `tmp/cardbg/` bila ingin latar dibuat ulang.
- Nama pengguna / grup yang memakai "font" Unicode (𝑀𝑖𝑦𝑎𝑘𝑜, ｍｉｙａｋｏ, ⓜⓘⓨⓐ, ᴍɪʏᴀᴋᴏ) dinormalkan ke huruf biasa; emoji dan aksara yang tidak ada di font dibuang, tanda kurung yang jadi kosong dirapikan. Bila tak ada huruf tersisa, nama diganti nomor (grup: "Grup").
- Tanpa foto profil (atau fotonya disembunyikan): kotak / lingkaran berwarna dengan huruf awal nama.
- Tiap kartu memakai URL preview unik (`?card=…`) karena WhatsApp menyimpan thumbnail berdasarkan URL — tanpa itu kartu pertama muncul terus pada kartu berikutnya.
- Kartu **level-up** menampilkan level lama → baru dengan bar penuh. Untuk melihat progres EXP yang terus bertambah gunakan `.level` (kiri = level sekarang, kanan = level berikutnya, bar = EXP menuju level berikutnya).

### Notifikasi grup

`.on welcome` (anggota masuk, dengan foto profil bila ada), `.on goodbye` (keluar / dikeluarkan), `.on adminnotif` (promote / demote).
Teks kustom: `.set group welcome …` dan `.set group goodbye …`. Notifikasi buka/tutup grup muncul sekali saja (balasan command-nya).

### `.get` / `.post` (HTTP ke website)

Premium & owner. `.get <url> [k=v …]` otomatis mengenali **JSON** (dirapikan; panjang → file), **gambar**, **video**, **audio**, HTML (ringkasan), dan file lain (dikirim sebagai dokumen).
`.post|.put|.patch <url> <body>` (JSON, `k=v k2=v2`, atau teks), `.delete`, `.head`. Opsi: `-H "Nama: nilai"`, `-f` (paksa file), `-t` (paksa teks), `-i` (tampilkan header).
Aman: hanya alamat publik (localhost, jaringan privat, dan metadata cloud diblokir, termasuk lewat redirect), maks 50 MB, timeout 30 detik.

### `.curl`

Tempel perintah curl apa adanya (awalan `curl` boleh dihilangkan), contoh: `.curl -X POST https://httpbin.org/post -H "Content-Type: application/json" -d '{"a":1}'`. Didukung: `-X -H -d/--data-raw/--data-urlencode --json -F -u -A -e -b -G -I -i -m -o`; opsi seperti `-L -s -k --compressed` diabaikan; `@file` dan proxy tidak didukung. Respons ditampilkan seperti `.get` (JSON dirapikan, gambar / video / audio dikirim sebagai media). Aturan keamanan sama dengan `.get` (alamat publik saja, maks 50 MB). Premium & owner.

### Autoread

`.on owner autoread` menandai semua pesan masuk (grup + pribadi) sebagai sudah dibaca. Batasi dengan `.set owner autoread group|private|all|off`. Pesan sendiri, status, dan channel dilewati.

### Diagnosa kartu

`.cardtest welcome|goodbye|levelup|profile|hero|atm|result|grid|register` (owner) merender kartu dengan data contoh dan menampilkan alasan lengkap bila gagal (ffmpeg / filter `drawtext` / aset / pengiriman), plus renderer yang dipakai (svg/ffmpeg).

Kartu dikirim lewat **`richLink`** (bawaan, `.set owner cardstyle preview`): satu pesan, kartu link-preview **besar**. Library mengunggah sampul sebagai `thumbnail-link`, mengukur dimensinya, lalu penerima mengunduh sampul penuh — itu yang membuat kartunya besar, bukan kotak kecil. Gaya `image` (gambar biasa, caption dikirim terpisah karena image+caption dibuang WhatsApp) tetap ada sebagai cadangan dan bisa dipaksa dengan `.set owner cardstyle image`. **Penting:** kartu link-preview (`richLink`/`linkPreview`) hanya tergambar kalau URL benar-benar ada di badan teks (`matchedText ⊆ text`) — WhatsApp (WA biasa) menolak kartu tanpa URL di teks, dan `externalAdReply` tidak tampil di WA biasa, jadi jangan dipakai untuk kartu. Konsekuensinya URL (`?card=…` / `?menu=…`) selalu nempel di baris bawah chat, tak bisa dihilangkan selama kartunya mau tampil.

### Status grup (`.swgc`)

Admin grup dan owner bisa memposting **status grup** lewat `groupStatusMessageV2` (relay manual, tidak bergantung opsi library):
`.swgc <teks>`, atau kirim / reply gambar, video, atau audio dengan `.swgc [caption]`. Audio dikirim **utuh (tanpa batas 60 detik)** sebagai *voice note* (OGG/Opus) — file audio biasa seperti mp3 ditolak WhatsApp sebagai status dan memunculkan pesan "update WhatsApp". Media status grup (gambar / video / voice note) dikirim lewat relay manual (`lib/groupstatus.js`) supaya jenis medianya terdeteksi benar oleh Baileys; teks tetap lewat `groupStatus`. Opsi: `-s` = jalur lama, `-v` = audio dibungkus video (maks 60 detik) bila WhatsApp-mu tetap menolak voice note.

> ⚠️ `.eval`, `.exec`, dan `.addplugin` memberi kendali penuh atas server. Hanya jadikan owner (di `ownerNumbers` maupun lewat `.addowner`) orang yang benar-benar kamu percaya.

---

## 📝 Registrasi Pengguna

```text
.register   → "Nama siapa?" → "Umur berapa?" → "Gender?" (Male/Female atau Laki²/Perempuan)
```

- Pesan **Register Di Proses** diedit menjadi **Sedang Menyiapkan**, lalu **Register Selesai** dan **kartu register** (gambar) dikirim berisi foto profil, nama, umur, gender, nomor WhatsApp, **SN** (mis. `9166-88F9-A3E9`), **No. Kartu** urut, tanggal daftar, level, dan status.
- Pendaftar baru mendapat **hadiah registrasi** RPG (rp, Potion HP, Peti Kayu).
- Jawab `batal` untuk membatalkan. `.kartu [@tag]` menampilkan kartu lagi, `.unreg ya` menghapus pendaftaran. `.profil` pengguna terdaftar tampil sebagai kartu.
- Data: `database/users.json` → `reg = { on, name, age, gender, sn, no, at }`. Matikan kewajiban register lewat `features.registerRequired: false`.

---

## ⚔️ Game RPG

Semua data pemain ada di `users.json` → `rpg`. Aturan, item, monster, harga, dan hadiah ada di **`lib/rpg.js`** (ubah bebas); tampilan di `lib/rpgui.js`; perintah di `plugins/rpg/`.

| Kelompok | Command |
| :--- | :--- |
| Petualangan | `.berburu` (10 stamina) · `.dungeon` (30 stamina, Lv 5+, 3 musuh + boss) · `.nambang` (8) · `.mancing` (6) |
| Hadiah | `.daily` (streak, peti tiap 7 hari) · `.weekly` (rp + berlian + peti emas) · `.peti <id> [n]` |
| Tas & perlengkapan | `.inv [hal]` · `.use <id> [jumlah]` (`.pakai`; ramuan / pasang senjata-zirah / buka peti) · `.open <peti> [jumlah\|all]` (`.buka`) · `.equip <id>` · `.unequip` |
| Ekonomi | `.toko` · `.buy` / `.beli <id> [n]` · `.sell` / `.jual <id> [n\|all]` (struk bergambar) · `.tempa [id]` |
| Bank | `.dukcapil kk` → `.dukcapil ktp` → `.rekening buka <bank>` (PIN dikirim ke chat pribadi) → `.deposit`/`.tarik <jumlah> [bank]` · `.tf <no rekening> <jumlah>` · `.rekening pindah` · `.pajak` |
| Driver | `.ojol` (8 stamina, jeda 2 mnt) · `.gofood` (10, Lv 2+, 3 mnt) · `.gocar` (14, Lv 3+, 4 mnt) |
| Sosial | `.kerja list` / `.kerja lamar <kode>` lalu `.kerja` (10 mnt) · `.petualang` · `.penjara` · `.misi` / `.misi claim` |
| Lawan pemain (tag) | `.duel @tag [taruhan]` (5 mnt) · `.balap @tag [taruhan]` (5 mnt) · `.rampok @tag` (1 jam) · `.suitpvp @tag [taruhan]` |
| Peringkat | `.leaderboard [kategori]` — `petualang` (default) · `uang` · `rp` · `bank` · `berlian` · `limit` · `level` · `kill` · `dungeon` · `orderan` · `duel` · `suit` · `balap` |
| Status | `.rpg [@tag]` (kartu hero) · `.rpg help` |

- **Stamina** pulih 1 per 45 detik, **HP** pulih 1 per 20 detik (dihitung otomatis). Naik level → HP pulih penuh + bonus rp.
- Senjata/zirah menambah ATK/DEF; monster dan boss makin kuat seiring level; boss naga menjatuhkan Sisik Naga untuk perlengkapan terkuat.
- **ATM**: rp di bank aman dari `.rampok`, berbunga **1%/hari** (maks 5.000, tertumpuk sampai 7 hari), limit bank naik 10.000 tiap level. Nomor kartu bank 16 digit tetap per pemain. Transfer antar-pemain (`.tf @tag <jumlah\|all> [dompet\|bank] [dompet\|bank]` — sumber lalu tujuan, default dompet) kena biaya 2%.
- **Misi harian**: kalahkan 5 monster, menambang 3x, memancing 3x → hadiah 500 Rp + 1 Berlian + Peti Kayu.
- **Driver (ojol / gocar / gofood)**: tiap pesanan dapat rating 1–5 bintang yang mengatur bayaran, kadang tip, berlian, dan item (GoFood → ramuan, GoCar → peti, Ojol → minuman energi); 5x bintang 5 berturut-turut = bonus 300 Rp, tiap 10 pesanan dapat Peti Kayu, tiap 50 pesanan Peti Emas + 3 Berlian. Pesanan bisa batal atau kena macet/hujan.
- **Suit PvP**: `.suitpvp @lawan [taruhan]` → lawan jawab di grup (`y`/`gas`/`yes`/`oke` terima, `n`/`gak`/`no`/`gamau` tolak) → bot kirim pilihan batu/gunting/kertas ke **chat pribadi** masing-masing → setelah keduanya memilih ada hitung mundur → "Congratulations......" + kartu hasil. Seri diulang sampai 3 ronde. Pemenang dapat taruhan + bonus rp + XP. `.suitpvp batal` membatalkan. Status permainan ada di `lib/suit.js` (di memori).
- **Leaderboard**: papan peringkat berupa kartu bergambar, Top 10 per kategori plus peringkat pemanggil.
- **Hanya di grup**: semua perintah RPG khusus grup. Pengecualian: `.setpin` dan pilihan suit lewat chat pribadi (supaya rahasia).
- Perintah RPG tidak memotong limit harian.

---

## 🎴 Kartu Gambar

Semua kartu dirender `lib/cards.js` (ffmpeg + Poppins) di atas latar yang digambar kode oleh `lib/cardbg.js` (gradien, panel kaca, bingkai foto, bar, kartu ATM — tanpa file gambar). Satu-satunya aset gambar kartu: ikon item `assets/cards/rpg/*.png` (±45 KB, dibuat `python3 scripts/assets/build-rpg-icons.py`, butuh `pillow`). Metrik font: `python3 scripts/assets/build-font-metrics.py` (butuh `fonttools`).

Posisi teks tiap kartu ada di `LAYOUT` dalam `lib/cards.js`. Uji semua jenis kartu dengan `.cardtest <jenis>`.

Dua backend render (pilih lewat `config.features.cardRenderer`):
- `"ffmpeg"` (bawaan lama) — latar PNG `lib/cardbg.js` + teks `drawtext`.
- `"svg"` — latar sama, isi kartu digambar sebagai elemen SVG (`lib/cards/svg.js`) lalu dirasterisasi `sharp`/librsvg. Teks, warna, dan bentuk jadi atribut SVG biasa → gampang dikustom tanpa filter ffmpeg. Syarat: `sharp` terpasang dan Poppins terdaftar di fontconfig (`cp assets/fonts/*.ttf ~/.fonts && fc-cache -f`); kalau gagal, otomatis fallback ke ffmpeg.
Lihat hasil semua kartu tanpa mengirim WhatsApp: `npm run cards` (menulis `tmp/card-preview/*.jpg`).

---

## 🎬 Menu GIF + Audio

`.menu` (tanpa argumen) mengirim **GIF + tombol List Menu**, lalu **audio pendek**. `.menu all` dan `.menu <kategori>` mengirim **satu pesan kartu link-preview besar** (`richLink`) dengan sampul ACAK dari `assets/thumbnail/` + **audio panjang**. Letakkan berkasnya di `assets/menu/` (lihat `assets/menu/README.txt`) — audio **wajib ada**:

| Berkas | Fungsi |
| :--- | :--- |
| `rikka.mp4` | Header GIF di atas menu (suaranya dibuang otomatis untuk GIF) |
| `rikka-short.mp3` | Audio pendek setelah `.menu` (wajib ada) |
| `rikka-all.mp3` | Audio panjang untuk `.menu all` / `.menu <kategori>` (wajib ada) |

Audio tidak ada → menu tetap jalan tapi bot mengirim peringatan dengan path yang kurang. Bila WhatsApp menolak pesan GIF + tombol, bot otomatis mengirim ulang dengan gambar biasa. Kode: `lib/menumedia.js`, `lib/interactive.js` (opsi `video`), `plugins/general/menu.js`. Matikan: `config.json → "menu": { "video": false, "audio": false }`.

---

## 🎚️ Sistem Limit, Level & EXP

- Tiap pengguna mendapat **limit** awal dari `limit.default`. Command dengan `limit: N` memotong N limit; **premium dan owner tidak dipotong**. Limit dikembalikan bila command gagal.
- Setiap pesan dan pemakaian command menambah **EXP**. Saat EXP cukup, pengguna naik **level** dan bot mengirim notifikasi 🎉 LEVEL UP (matikan lewat `features.levelUpNotif`).
- Data pengguna disimpan sebagai JSON di folder `database/`.

---

## 👥 Kredit & Lisensi

- **ZavedyaID** — Developer & pemilik project  
  [Website](https://zavedya.id) • [GitHub](https://github.com/ZavedyaID)
- **RullzFuqi** — Base Dari Bot Ini [GitHub](https://github.com/RullzFuqi)
- **[@zavedyaid/baileys](https://github.com/zavedyaid/baileys)** — Library WhatsApp, fork Baileys / WhiskeySockets.
- **ZavedyaApi's** — Penyedia Api. [Website](https://api.zavedya.id)
- Rantai kredit Baileys: **@zavedyaid/baileys** (fork ini), **itsliaaa/baileys** (enhanced fork), **WhiskeySockets/Baileys** (library asli), serta purpshell, jlucaso1, adiwajshing, dan WPP Connect (wa-proto). Ketik `.tqto` di bot untuk ucapan terima kasih lengkap.
- Font kartu: **Poppins** © The Poppins Project Authors, lisensi [SIL OFL 1.1](https://openfontlicense.org) (`assets/fonts/`).

Project ini dilisensikan di bawah [MIT License (Modified)](./LICENSE) © ZavedyaID — **tidak boleh dijual atau dipakai untuk tujuan komersial tanpa izin tertulis dari pemegang hak cipta.**

---

## Pembaruan: bahasa, level bernama, backup, catur, smeme

### Bahasa (English default, Indonesia tersedia)
- Teks bot ada di `config/lang/en.json` dan `config/lang/id.json` (placeholder `{nama}`); di kode dipakai `t("kunci", { nama })` dari `lib/i18n.js`. Kunci yang belum ada di satu bahasa otomatis jatuh ke English.
- `.lang` melihat bahasa · `.lang id` / `.lang en` (di **grup**: bahasa grup, khusus admin/owner · di **chat pribadi**: bahasamu) · `.lang reset` · `.lang default id` (owner, bahasa bawaan bot). Bawaan awal: `config.json → language`.
- Kartu bergambar memakai satu latar untuk semua bahasa (`lib/cardbg.js`); teks bahasa (subjudul, kolom, pesan) digambar saat render dari kunci `card.lbl.*` di `config/lang/<kode>.json`.
- **Cakupan**: semua balasan perintah (plugin group, owner, downloader, tools, search, stalker, wiki, maker, ai, RPG lengkap termasuk nama item/monster/misi lewat `lex.*`), daftar & balasan `.set`/`.on`, pesan error, limit, AFK, anti-link, welcome/goodbye, serta fitur baru sudah dua bahasa. **Masih Indonesia**: `description`/`usage` di metadata plugin lama (hanya terlihat oleh developer), kata kunci pemicu AutoAI (regex), dan isi persona AutoAI (instruksi ke model; bahasa balasan mengikuti bahasa chat).

### Level bernama
- `config/levels.json`: `maxLevel` (default 100; mau 1000 → ubah angka dan tambah tier) dan daftar `tiers` (`from`, `name`, `emoji`): Rookie 1–5, Novice 6–10, Apprentice 11–20, Adept 21–30, Veteran 31–40, Expert 41–50, Elite 51–60, Master 61–70, Grandmaster 71–80, Champion 81–90, Legend 91–99, Mythic 100.
- Rank tampil di `.level`, `.profile`, `.menu`, kartu level up / register / profil, dan pengumuman naik rank. Di level maksimum EXP berhenti bertambah.

### Backup
- Owner: `.backup` (kirim zip ke chat pribadi) · `.backup full` (seluruh proyek + sesi WhatsApp, **tanpa `node_modules` & `.npm`**) · `.backup list` · `.backup get <no>` · `.backup auto on|off [jam]` · `.restore <no|nama|latest> yes` (atau reply ke .zip). Restore selalu membuat cadangan pengaman dulu.
- Otomatis: `config.json → backup { auto, everyHours, keep, sendToOwner }`. File disimpan di `backups/` (masuk `.gitignore`). ZIP ditulis sendiri (tanpa dependensi).

### Catur & stiker meme
- `.chess @tag` → lawan jawab `y/gas/yes/oke` atau `n/gak/no/gamau` → langkah diketik langsung (`e4`, `Nf3`, `exd5`, `O-O`, `e8=Q`, `e2e4`). Aturan lengkap (rokade, en passant, promosi, skakmat, pat, remis), papan berupa **gambar biasa** (bukan link preview) yang dikirim ulang tiap langkah, papan lama dihapus otomatis. `.chess resign|draw|board|abort|stats`, `.leaderboard chess`. Perintah catur salah/kosong (mis. `.chess asdf`) → bot menampilkan **semua perintah catur**. Hadiah menang +250 Rp & 60 XP bila tiap pemain ≥ 10 langkah. Mesin: `lib/chess.js` (diverifikasi dengan perft); sprite: `assets/chess/` (dibuat `scripts/assets/build-chess-assets.py`).
- `.smeme atas|bawah` (kirim / reply gambar, video, atau stiker) · `.smeme |bawah` untuk teks bawah saja.

### Menu
- `.menu` tetap pesan interaktif; `.menu <kategori>` dan `.menu all` sekarang satu pesan kartu link-preview besar (`richLink`, sampul acak `assets/thumbnail/`). Tombol kategori ditulis seragam "emoji - Nama".

## 🎮 Game, Hadiah & Redeem

### Game HTML (rich / sheet)
Game berjalan di WhatsApp lewat kartu pratinjau + tombol **Lihat perincian** (`sendHtmlApp()` di `lib/richhtml.js`). Selesai main → game memberi **kode** → kirim `.redeem <kode>`.

| Command | Game | Hadiah |
|---|---|---|
| `.2048` | 2048 | Rp + XP dari skor, +2 Diamond bila capai ubin 2048 (maks 3 klaim/hari) |
| `.dino` | Hyrox Dino Runner (gambar baru `assets/games/dino.jpg`) | Rp + XP + Diamond dari skor ≥ 250 (maks 6/hari) |
| `.abyss` | **Rikka Abyss** — dungeon roguelike 10 lantai: 3 kelas, 3 kesulitan, skill, jaga, ramuan, boss tiap 5 lantai, kartu relik, toko, animasi. Kekuatan awal mengikuti RPG-mu | Rp, XP, Diamond, peti, Limit bila menang (maks 6/hari) |
| `.chessai` | **Catur single-player vs AI**, level 1–8 | Hadiah di **setiap level** + bonus clear pertama; remis 35% (maks 10/hari) |
| `.chess @lawan` | Catur PvP — **gambar papan biasa**, dikirim baru tiap langkah (yang lama dihapus) | Menang 250 Rp + 60 XP (+peluang peti), remis 50 Rp + 20 XP |

**Anti-curang:** 2048, Abyss, dan Catur AI **diputar ulang di bot** dengan mesin yang sama (`assets/games/engine/*.js`, juga dipakai di sheet) — skor tidak dipercaya dari klien. Catur AI deterministik (kedalaman tetap + batas node + RNG ber-seed), jadi tiap langkah AI ikut diverifikasi (di worker thread). Dino tidak bisa diputar ulang → kode ditandatangani kunci sesi + skor dibatasi terhadap waktu nyata. Kode berlaku 3 jam, satu kode = satu klaim.

Aset: banner dibuat `python3 scripts/assets/make-dino-banner.py` & `python3 scripts/assets/make-game-banners.py`. Game baru: tambah `assets/games/<nama>.html` + plugin tipis, daftarkan verifier di `lib/gamecodes.js`.

### `.redeem` — semua game + hadiah admin
`.redeem <kode>` menukar kode game **dan** kode hadiah admin (`.klaim2048` dihapus).

Owner membuat kode hadiah:
```
.createredeem [KODE] rp=5000 diamond=10 limit=50 premium=7d xp=500 exp=300 level=1 item=petiemas:2 max=100 ttl=7d note=Event
.listredeem [KODE]    .delredeem <KODE>
```
Tanpa `KODE` → acak (`RIKKA-XXXXXXXX`). `premium` = hari atau `perm`; `max` = kuota pemakai (0 = bebas); `ttl` = masa berlaku (`30m`, `12h`, `7d`). Data di `database/redeem.json`.

### RPG: `.give`, `.cheat`, `.set`
- `.give @tag rp 500` · `.give @tag potionhp 3` · `.give @tag limit 5` — pindahkan dari tasmu (kartu unik seperti ATM tidak bisa). **Owner**: gratis & bebas, mis. `.give @tag rp=100k premium=30d level=5 item=petiemas:3`.
- `.cheat [@tag] [all|level|rp|diamond|inv|limit|premium|stamina|reset]` (owner) — level tertinggi (bot 100 & RPG 100), rp 999.999.999, inventory penuh (semua item x99), dst.
- `.set <limit|rp|diamond|bank|level|rpglevel|exp|xp|hp|stamina|premium> [@tag] <angka|+n|-n|max>` (owner), mis. `.set rp @tag 50000`, `.set limit +100`, `.set premium @tag perm`.

### Anti-spam
`.on antispam` (grup, bot admin): pesan banjir (≥6 pesan/8 dtk atau teks sama ≥4×/25 dtk) **dihapus otomatis**, peringatan, lalu kick di peringatan ke-3. Di catur: pesan langkah & balasan error juga dihapus otomatis (`features.chessCleanChat=false` untuk mematikan).

### Menu & leaderboard
- Baris pilihan `.menu` kini punya **deskripsi**, total fitur di sisi kanan (`header`), dan lencana hijau **Popular** (`highlight_label`) untuk 3 kategori paling sering dipakai.
- Leaderboard memakai **foto profil** pemain (bukan ikon bintang); tanpa foto → lingkaran berwarna + huruf awal. Papan baru: Dino, Abyss, Catur vs AI, 2048.
- Saran salah ketik & menu hanya menampilkan nama command utama, bukan alias.


### Bantuan otomatis semua perintah
`.<perintah> help` (atau `?` / `bantuan`) menampilkan cara pakai perintah apa pun. Perintah yang wajib berargumen (mis. `.deposit`, `.give`, `.tiktok`, `.hidetag`) dan dipanggil kosong juga otomatis menampilkan cara pakainya — limit **tidak** terpotong. Plugin dengan bantuan sendiri memakai `ownHelp: true` (lib/usage.js).

### ATM: PIN diketik langsung + chat tetap bersih
Saat ATM terkunci, `.deposit` / `.tarik` / `.tf` membuat bot mengirim chat pribadi → **ketik PIN-nya langsung di sana** (4–6 digit). Setiap kartu ATM baru otomatis **menghapus kartu & pesan ATM sebelumnya** (perlu bot admin di grup). Matikan: `features.atmCleanChat = false` (`lib/atmtrail.js`).

### `.use` & `.open`
`.use <id> [jumlah]` memakai item apa pun dari tas: ramuan (HP/stamina), senjata/zirah (langsung dipasang), peti (dibuka). `.open <petikayu|petiemas|petidiamond> [jumlah|all]` membuka peti (maks 10 sekali buka); `.open` tanpa argumen → pemain yang cuma punya satu jenis peti langsung membukanya, admin grup tetap bisa membuka grup seperti dulu (`.opengc` juga tetap ada). Kode: `plugins/rpg/use.js`.

### 🃏 UNO + hadiah acak semua game
`.uno @tag` → lawan jawab `y`/`gas` (terima) atau `n`/`gamau` → 7 kartu dibagikan **lewat chat pribadi (gambar)**, meja ada di grup. Mainkan kartu dengan mengetik kodenya di grup: `r5`, `gskip`, `brev`, `y+2`, `w r` (wild + warna; tanpa warna = warna terbanyak), `+4 b`, `draw`, `pass`. Aturan: cocokkan warna/angka, Wild +4 hanya bila tak punya kartu warna aktif, Skip/Reverse/+2/+4 melewati lawan, UNO diumumkan otomatis. Perintah lain: `.uno hand|board|resign|abort|stats|help` (perintah tidak jelas → daftar lengkap). Mesin di `lib/uno.js` (disimulasikan 5.000 game), gambar `lib/unoimg.js`.

**Hadiah Rp ACAK ±500–2000 untuk semua game** (`lib/prize.js` — ubah angkanya di satu tempat):
| Game | Hadiah Rp |
|---|---|
| UNO / Catur PvP (menang) / Suit PvP (bonus) | acak 500–2000 (UNO & catur + XP, peluang peti) |
| Catur PvP remis | acak 250–1000 |
| Catur vs AI | acak per level: L1 500–950 … L8 1550–2000 (remis ×0,35; bonus clear pertama = acak lagi) |
| Dino / 2048 / Abyss | acak 500 … 500+1500×(kualitas hasil), mis. skor tinggi → sampai 2000 |
UNO: maks 10 hadiah/hari per pemain & minimal 8 kartu dimainkan (anti-farming).

### UNO 2–10 pemain + kode ruangan (update)
Resmi UNO = **minimal 2, maksimal 10 pemain**. Dua cara mulai: **duel** `.uno @tag` (lawan jawab `y`/`gas`), atau **ruang berkode**: `.uno create [2-10]` → bot memberi KODE 4 karakter (mis. `K7QM`) → pemain lain `.uno join K7QM` (atau cukup `.uno K7QM`; tanpa kode = otomatis kalau hanya ada satu ruang) → host `.uno start` (minimal 2; ruang penuh = langsung mulai). Skip/Reverse/+2/+4 berlaku lintas pemain (2 pemain: Reverse = Skip). Pemain bisa `.uno leave` (di ruang) / `.uno resign` (saat main — game lanjut tanpa dia; sisa 1 pemain = menang), dan tidak bergerak 4 menit = keluar otomatis. Perintah lain: `.uno room|hand|board|abort|stats|help`.

### Perbaikan ffmpeg "mjpeg -22 (Invalid argument)"
ffmpeg baru menolak mjpeg bila frame bertanda *limited range* ("Non full-range YUV is non-standard"). Semua keluaran JPEG kini memakai `-pix_fmt yuvj420p -strict unofficial`; kartu bergambar juga otomatis dirender ulang tanpa foto profil bila masih gagal.

## ⚔️ RPG Multiplayer: Klan, War, Raid, Pasar, Kelas
| Fitur | Perintah | Ringkas |
|---|---|---|
| 🏰 **Klan** | `.clan create <nama>` · `join` · `invite @tag` · `accept` · `leave` · `kick` · `promote/demote/transfer @tag` · `open/close` · `desc` · `setchat` · `donate <rp>` · `upgrade` · `daily` · `members` · `list` · `info` · `disband yes` | Buat klan (10.000 Rp, Lv 5+), peran leader/officer/member, kas klan dari donasi, **upgrade level klan = +2% HP/ATK/DEF semua anggota per level** (maks Lv 10 = +20%), kapasitas 10 + 2×level. |
| ⚔️ **War klan** | `.clan war <klan>` / `war search` / `war accept|decline` · `.war` · `.war attack <no>` (alias `.attack`, `.serang`) · `.war roster` · `.war surrender yes` | Min. 3 anggota/klan. Roster terkuat di-snapshot, tiap anggota 2 serangan (jeda 5 mnt) ke musuh pilihan → ⭐1–3 per serangan (terbaik per target). Bintang terbanyak menang (6 jam / semua serangan habis). **Hadiah Rp acak 500–2000** untuk pemenang yang menyerang (250–1000 untuk lainnya) + trofi + kas klan. |
| 👹 **Raid boss** | `.raid [easy\|normal\|hard]` · `.raid attack` (alias `.hit`) · `.raid status` | Satu boss bersama satu grup, 90 menit. Damage semua pemain dijumlahkan; boss kalah → semua yang ikut dapat Rp acak (easy 500–1000 · normal 800–1600 · hard 1200–2000) + XP; MVP dapat Peti Emas, last-hit Peti Kayu. |
| 🏪 **Pasar** | `.market` · `sell <id> <jml> <harga>` · `buy <no> [jml]` · `mine` · `cancel <no>` | Jual-beli item antar pemain, escrow, pajak 5%, listing kedaluwarsa 3 hari dikembalikan. |
| 🎭 **Kelas** | `.class [warrior\|mage\|archer\|rogue\|cleric]` | Pengali HP/ATK/DEF + crit/dodge; berlaku di hunt, duel, raid, war. Pilih pertama gratis (Lv 3+), ganti 2.000 Rp. |
Penyelesaian war/raid/jackpot otomatis tiap 20 detik oleh `lib/sched.js` (hasil diumumkan ke grup klan / grup raid). Kode: `lib/clan.js`, `lib/raid.js`, `lib/market.js`, `plugins/rpg/{clan,raid,market,class}.js`.

## 🎰 Casino (11 game, Rp virtual)
Taruhan 100–500.000 Rp dari **dompet**; bisa ditulis `500`, `2k`, `1jt`, `half`, `all`.
| Lawan bandar | Perintah | RTP |
|---|---|---|
| 🎰 Slot (777 = ×1000) | `.slot <bet>` | ≈93% |
| 🎡 Roulette Eropa | `.roulette <bet> red\|black\|odd\|even\|low\|high\|d1-d3\|0-36` | 97,3% |
| 🎲 Dadu (2 dadu) | `.dadu <bet> big\|small\|seven\|1-6` | 92–94% |
| 🪙 Koin | `.coin <bet> head\|tail` | 97,5% |
| 🃏 Blackjack (hit/stand/double, BJ 3:2) | `.bj <bet>` lalu ketik `hit` / `stand` / `double` | ≈94–99% |
| ⬆️ Hi-Lo (streak, cash out) | `.hilo <bet>` lalu `higher` / `lower` / `cash` | ≈98%/langkah |
| 🎴 Baccarat | `.baccarat <bet> player\|banker\|tie` | 98,7 / 98,8 / 85% |
| 🎡 Wheel ×0–×5 | `.wheel <bet>` | ≈94% |
**Lawan pemain** (taruhan sama, pemenang bawa pot − 3%): `.dadu @tag <bet>`, `.coin @tag <bet>`, `.highcard @tag <bet>` — lawan jawab `y`/`gas`.
**Beramai-ramai**: `.jackpot <bet>` — pot grup 60 detik, 1 pemenang acak berbobot taruhan (bawa 95%), minimal 2 peserta (kalau 1, dikembalikan).
Info: `.casino` (menu) · `.casino stats [@tag]` · `.casino top`. RTP diverifikasi simulasi Monte-Carlo; blackjack/hi-lo yang ditinggalkan >5 menit otomatis stand / cash-out. Kode: `lib/casino.js`, `plugins/game/casino.js`.

---

## 🆕 Pembaruan Terakhir

### Library Baileys: `@zavedyaid/baileys`
Memakai **`@zavedyaid/baileys`** (`github:zavedyaid/baileys`, v2.0.0-rc.1) (fork Baileys / WhiskeySockets, nativeFlow, album, externalAdReply, richResponse). Semua import Baileys lewat satu pintu **`lib/core/baileys.js`** — ganti library cukup ubah import di sana + `package.json`.

### Link preview asli
Balasan teks yang mengandung URL otomatis menampilkan **pratinjau halaman asli**: judul, deskripsi, dan gambar diambil dari metadata Open Graph halaman (`lib/preview.js → realLinkPreview`). Cache 10 menit per URL (maks 64 entri), timeout 6 detik; gagal → jatuh ke kartu pratinjau bot biasa. Plugin yang menentukan preview sendiri (`preview: {...}` / `{ preview: false }`) tidak diganggu.

### Router API: semua API setara
`zavedya` tidak lagi dilindungi — bisa dihapus lewat `.delapi` seperti API lain. Menghapus API yang menjadi default otomatis memindahkan default ke API terdaftar lain; daftar kosong total → bawaan di-seed ulang otomatis agar bot tetap hidup.

### Thumbnail sampul pindah ke `assets/thumbnail/`
Sampul link preview (16:9) kini semuanya dari folder **`assets/thumbnail/`** — semua gambar di folder itu (1..N.jpg) jadi pool acak — tidak ada file thumbnail.jpg lagi, tiap `.menu all` / `.menu <kategori>` mengambil gambar beda (URL preview diberi suffix unik supaya WhatsApp tidak men-cache gambarnya).

### `.donate` / `.donasi` stabil
Gambar produk katalog diambil dari **link katalog itu sendiri** (meta `og:image` halaman produk — itulah QRIS-nya), di-cache 6 jam supaya tidak fetch tiap kirim. Gagal fetch → fallback lokal: `assets/qris.jpg|png` → `assets/thumbnail.jpg` → gambar acak `assets/thumbnail/`. Gambar wajib ada: kalau `productImage` kosong, library crash `Cannot use 'in' operator to search for 'stream' in undefined`. Gambar dikirim sebagai **buffer**. Katalog gagal dikirim → jatuh ke teks donasi biasa, command tidak pernah crash.

### Persona AutoAI dua bahasa + panggilan sayang
`DEFAULT_PERSONA(lang = currentLang())` tetap dua bahasa, tetapi panggilan owner kini **tidak lagi terikat bahasa bot**: prompt menyebut daftar Indonesia DAN English sekaligus, model memakai yang cocok dengan bahasa balasannya (English tidak pernah "sayangkuh", dan tidak cuma "darling"). Daftar per gender ada di `lib/ai/owner.js` (`DEFAULT_PET_NAMES`), bisa ditimpa `.set owner petname [id|en] [cowok|cewek] <kata1, kata2|reset>` (owner) dan `.set group petname …` (khusus grup itu). Persona kustom `.set owner persona` tetap menggantikan semuanya.

### Fix `.on` / `.off` (`find is not defined`)
Helper pencocokan nama fitur & alias hilang saat pemecahan file `toggle.js` — sudah dikembalikan di `plugins/group/_shared.js`; `.on autoai`, `.on autoread`, dll. jalan normal lagi.
