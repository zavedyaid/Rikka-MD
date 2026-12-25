# Zavedya API → Plugin Rikka-MD

Semua endpoint di <https://api.zavedya.id/playground> dipetakan jadi command bot.
Panggilan lewat `lib/net/zapi.js` (POST + JSON body — API menolak parameter di query
string). API key bot di `config/config.json` → `apiKey`, dikirim sebagai header `apikey`
oleh `lib/net/api.js`.

## AI  (`plugins/ai/`)
| Endpoint | Command |
|---|---|
| `POST /ai/pollinations/chat` | `.aichat <prompt>` |
| `GET /ai/pollinations/image` | `.aiimage <prompt>` |
| `GET /ai/pollinations/models` | `.aimodels` |
| `GET /ai/vision/to-ghibli` | `.ghibli [prompt]` (reply gambar) |
| `GET /ai/vision/to-figure` | `.actionfigure [desk\|blister\|diorama\|chibi]` |
| `GET /ai/vision/image-edit` | `.editimage <prompt>` |
| `GET /ai/vision/img-to-video` | `.img2video [prompt]` |

## Anime  (`plugins/anime/`)
| Endpoint | Command |
|---|---|
| `/anime/anilist/search` | `.anime <judul>` |
| `/anime/anilist/detail` | `.anime detail <id>` |
| `/anime/anilist/characters` | `.anime char <nama>` |
| `/anime/anilist/genres` | `.anime genres` |
| `/anime/anilist/top` / `popular` / `trending` | `.anime top` / `popular` / `trending` |
| `/anime/anilist/schedule` | `.anime schedule [hari]` |
| `/anime/otakudesu/search` | `.otakudesu <judul>` |
| `/anime/otakudesu/detail` | `.otakudesu detail <slug>` |
| `/anime/otakudesu/episode` | `.otakudesu episode <slug> [quality] [server]` |
| `/anime/otakudesu/genres` | `.otakudesu genres [genre]` |
| `/anime/otakudesu/list` | `.otakudesu list [huruf\|all]` |
| `/anime/otakudesu/complete` / `ongoing` | `.otakudesu complete` / `ongoing` |
| `/anime/otakudesu/schedule` | `.otakudesu schedule` |

## Downloader  (`plugins/downloader/`)
Endpoint v1 dan v2 DIPISAH jadi command sendiri (bukan satu command pakai flag `v1`).
| Endpoint | Command |
|---|---|
| `/downloader/tiktokdl` / `tiktokdlv2` | `.tiktok <link>` · `.tiktokv2 <link>` |
| `/downloader/igdl` / `igdlv2` | `.instagram <link>` · `.instagramv2 <link>` |
| `/downloader/facebookdl` / `facebookdlv2` | `.facebook <link>` · `.facebookv2 <link>` |
| `/downloader/twitterdl` / `twitterdlv2` | `.twitter <link>` · `.twitterv2 <link>` |
| `/downloader/aio` | `.aio <link>` |
| `/downloader/ytmp4` / `ytmp4v2` | `.ytmp4 <link> [kualitas]` · `.ytmp4v2 <link> [kualitas]` |
| `/downloader/ytmp3` / `ytmp3v2` | `.ytmp3api <link>` · `.ytmp3apiv2 <link>` |
| `/downloader/ytplay` / `ytplayv2` | `.ytplay <judul\|link>` · `.ytplayv2 <judul\|link>` |

Alias v2: `.ttv2` `.igv2` `.fbv2` `.twtv2` `.ytvv2` `.ytaapiv2` `.ytpv2`.

## Image  (`plugins/image/`)
| Endpoint | Command |
|---|---|
| `/image/cat` `/dog` `/fox` `/neko` | `.cat` `.dog` `.fox` `.neko` |
| `/image/meme` | `.meme [subreddit]` |
| `/image/picsum` | `.picsum [lebar] [tinggi]` |
| `/image/wallpaper` | `.wallpaper <kata kunci> [jumlah]` |
| `/image/scan` | `.animescan <link gambar>` |

## Manga & Manhwa  (`plugins/manga/`, `plugins/manhwa/`)
| Endpoint | Command |
|---|---|
| `/manga/mangadex/{search,detail,chapters,pages,latest,trending,random,genres,tags}` | `.mangadex <judul\|detail\|chapters\|pages\|latest\|trending\|random\|genres\|tags>` (alias `.manga`, `.md`) |
| `/manhwa/mangadex/{search,detail,chapters,pages,latest,trending,random}` | `.manhwa <judul\|detail\|chapters\|pages\|latest\|trending\|random>` (alias `.webtoon`) |

## NSFW  (`plugins/nsfw/`) — satu command per board
| Endpoint | Command |
|---|---|
| `/nsfw/rule34` | `.rule34 <tag>` (alias `.r34`) |
| `/nsfw/danbooru` | `.danbooru <tag>` (alias `.dan`) |
| `/nsfw/konachan` | `.konachan <tag>` (alias `.kona`) |
| `/nsfw/yandere` | `.yandere <tag>` (alias `.yand`) |
| `/nsfw/xbooru` | `.xbooru <tag>` (alias `.xbo`) |
| `/nsfw/tbib` | `.tbib <tag>` (alias `.bigboobs`) |
| `/nsfw/e621` | `.e621 <tag>` (alias `.e6`) |
| `/nsfw/random` | `.nsfwrandom [tag]` |
| `/nsfw/tags` | `.nsfwtags <board> <tag>` |
| `/hentai/hanime/{search,list,random,detail}` | `.hanime <judul\|list\|random\|detail>` |
| `/hentai/nekopoi/{search,latest,detail}` | `.nekopoi <judul\|latest\|detail>` |
| `/nsfw/nekopoi` (legacy) | `.nekopoi legacy [section\|judul]` |

## Search  (`plugins/search/`)
| Endpoint | Command |
|---|---|
| `/search/pinterest` | `.pinterest <kata kunci> [jumlah]` |
| `/search/lyric` | `.lyric <artis> - <judul>` |
| `/search/ytsearch` | `.ytsearch <kata kunci> [jumlah]` |
| `/search/whatmusic` | `.whatmusic <link audio>` (reply audio) |

## Stalker  (`plugins/stalker/`)
| Endpoint | Command |
|---|---|
| `/stalker/freefire` | `.freefire <id>` |
| `/stalker/mlbb` | `.mlbb <id> <zone>` |

## Tools  (`plugins/tools/`)
| Endpoint | Command |
|---|---|
| `/tools/{base64,base-convert,case-convert,slugify,hash,url-codec,json-format,dedupe,word-count,regex}` | `.converter <sub> ...` |
| `/tools/{age,bmi,currency,color}` | `.calc <sub> ...` |
| `/tools/{ip-info,whois,http-headers,short-url,screenshot}` | `.netinfo <sub> ...` |
| `/tools/{uuid,password,lorem,random,paste,timestamp,holidays,dictionary}` | `.misc <sub> ...` |
| `/tools/qrcode` | `.qrcode <teks>` |
| `/tools/translate` | `.translate [kode] <teks>` |
| `/tools/weather` | `.weather <kota>` |
| `/tools/tts` | `.tts [kode] <teks>` |

## User  (`plugins/owner/zapi.js`, owner-only)
| Endpoint | Command |
|---|---|
| `/user/profile` | `.zapi profile` |
| `/user/apikey` | `.zapi apikey [regenerate]` |
| `/user/register` | `.zapi register <email> <password> [nama]` |
| `/user/login` | `.zapi login <email> <password>` |
| `/user/redeem` | `.zapi redeem <kode>` |

## Catatan
- Downloader sosial punya command terpisah untuk endpoint v1 dan v2: `.tiktok` (v1, `/downloader/tiktokdl`) dan `.tiktokv2` (v2, `/downloader/tiktokdlv2`), dst. Tiap command memanggil endpoint-nya sendiri — TIDAK ada fallback silang antar-versi (kalau satu lambat/mati, pakai command versi satunya). Builder bersama: `plugins/downloader/_social.js` → `buildSocial({ name, aliases, label, emoji, path, help })`.
- `zapi(path, body, name, timeout)` menerima timeout per-panggilan (default `API_TIMEOUT` 60s di `lib/net/api.js`).
- Alur `.play`: pilih lagu di list → bot kirim **satu kartu link-preview** (`richLink`: gambar = sampul video, judul = nama lagu, deskripsi = artis, link = website bot dari `cardUrl()`) yang badan teksnya berisi judul + artis + lirik (`/search/lyric`), lalu audionya (MP3 dari `/downloader/ytmp3v2`).
  - `richLink` (bukan `externalAdReply`) karena jalur `externalAdReply → linkPreview` di `lib/messaging/channel.js` mengirim kartu TANPA URL di badan teks → WhatsApp membuang kartunya diam-diam dan pesan tampil sebagai teks polos. `richLink` menyisipkan URL sendiri ke teks (`matchedText ⊆ text`), jadi kartunya benar-benar muncul.
  - URL kartu wajib unik tiap pesan (`cardUrl()` → `?card=…&v=…`): WhatsApp menyimpan thumbnail preview per-URL, tanpa itu semua lagu memakai gambar yang sama.
- Pesan audio WhatsApp tidak bisa pakai caption, jadi `sendMedia` mengirim caption sebagai teks terpisah dulu lalu audio tanpa caption (pola sama seperti `.tomp3`).
- `.ytmp3` bawaan tetap pakai Cobalt; versi API tersedia sebagai `.ytmp3api`.
- Kuota bot: plan **Ultimate** (akun `zavedyaa@gmail.com`, key `zav_ierne8`) — 100.000 request/hari.
- Path NSFW board dibuat dinamis (`/nsfw/${board}`); 7 board = 7 command (lihat `plugins/nsfw/_board.js` → `BOARDS`).
