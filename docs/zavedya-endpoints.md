# Inventaris Endpoint Zavedya API (+ peta command bot)

- Sumber: `/root/webapi/Zavedya-Api-s-main/endpoints` — 125 endpoint (file helper `_*.js` tidak dihitung).
- `✅` = sudah dipakai plugin bot, `—` = belum dipetakan.
- Auth: header `apikey` (atau `X-API-Key`/`Bearer`/query) untuk `/v1/*`.

## AI (7)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/ai/pollinations/chat` | POST | Chat with a free AI model. No API key, no token cost, no per-user cap - send a prompt, get a text answer. Handy for chatbots,… | `prompt`, `model`?, `system`?, `json`? | `author`, `status`, `model`, `prompt`, `response` |
| ✅ | `/ai/pollinations/image` | GET | Generate an image from a text prompt (text-to-image). No key, no cost - you get back a direct image URL that renders straight in… | `prompt`, `model`?, `width`?, `height`?, `seed`?, `enhance`? | `author`, `status`, `prompt`, `model`, `width`, `height`, `seed`, `url` |
| ✅ | `/ai/pollinations/models` | GET | List the AI models currently available on the free tier - both the text/chat models and the text-to-image models - so you can… | - | `author`, `status`, `text`, `image` |
| ✅ | `/ai/vision/image-edit` | GET | Edit an existing photo from a text prompt - swap the background, change the weather, restyle the subject, drop in an object: the… | `prompt`, `image`?, `width`?, `height`?, `seed`? | `author`, `status`, `mode`, `prompt`, `provider`, `model`, `width`, `height`, `image`, `bytes`, `hosted` |
| ✅ | `/ai/vision/img-to-video` | GET | Bring a still picture to life: send a photo (and optionally what should happen in the shot) and get a short MP4 back - the "photo… | `image`, `prompt`?, `seconds`?, `resolution`?, `provider`?, `id`? | `author`, `status`, `provider`, `id`, `state`, `seconds`, `resolution`, `video`, `download`, `ready` |
| ✅ | `/ai/vision/to-figure` | GET | Turn the subject of a photo into a collectible figure product shot. Four looks: `desk` (a 1/7 scale figure on a computer desk,… | `image`, `type`?, `width`?, `height`?, `seed`? | `author`, `status`, `style`, `type`, `image`, `source`, `provider`, `model`, `width`, `height`, `bytes`, `hosted` |
| ✅ | `/ai/vision/to-ghibli` | GET | Repaint a photo as a hand-painted Studio Ghibli style anime frame: soft gouache skies, warm pastel palette, gentle line work and… | `image`, `prompt`?, `width`?, `height`?, `seed`? | `author`, `status`, `style`, `prompt`, `provider`, `model`, `width`, `height`, `image`, `bytes`, `hosted` |

## Akun (user) (5)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/user/apikey` | POST | List, add, delete or activate the API keys of the authenticated account. An account can hold up to 3 keys at once and EVERY one… | `apikey`?, `action`?, `key`? | `author`, `status`, `action`, `apiKey`, `key`, `user` |
| ✅ | `/user/login` | POST | Exchange your email + password for the account's API key. No API key is required for this call. Send the returned apiKey on every… | `email`, `password` | `author`, `status`, `message`, `apiKey`, `user` |
| ✅ | `/user/profile` | GET | Get the account profile for the authenticated API key — email, name, plan, today's request usage against the 500/day quota, and… | `apikey`? | `author`, `status`, `user` |
| ✅ | `/user/redeem` | POST | Redeem a code on your account — move up a plan (e.g. to pro), add daily quota, or issue a new API key. Requires an API key (the… | `code`, `deleteKey`?, `activeKey`?, `apikey`? | `author`, `status`, `message`, `type`, `grant`, `remainingUses`, `user` |
| ✅ | `/user/register` | POST | Create a new account and receive its API key. No API key is required for this call — this is how you get one. Send email +… | `email`, `password`, `name`? | `author`, `status`, `message`, `apiKey`, `user` |

## Anime (16)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/anime/anilist/characters` | GET | Search anime characters by name. Returns the character id, full name, native name and a portrait image. | `query`, `perpage`? | `author`, `status`, `query`, `count`, `results` |
| ✅ | `/anime/anilist/detail` | GET | Full details for one anime or manga: description, score, episode/chapter counts, genres, cover, banner and the top characters. | `id` | `author`, `status`, `id`, `title`, `romaji`, `description`, `format`, `airingStatus`, `episodes`, `duration`, `score`, `popularity`, `genres`, `characters`, `cover` |
| ✅ | `/anime/anilist/genres` | GET | The full list of AniList genres (Action, Romance, Isekai...) plus the media formats, so you know which values the filters accept. | `(none)`? | `author`, `status`, `count`, `genres`, `formats` |
| ✅ | `/anime/anilist/popular` | GET | The most popular anime or manga of all time on AniList, by total user count. | `type`?, `perpage`? | `author`, `status`, `type`, `sort`, `count`, `results` |
| ✅ | `/anime/anilist/schedule` | GET | Upcoming anime episode air times for the next few days, soonest first. Each entry has the episode number, the air timestamp and… | `perpage`?, `days`? | `author`, `status`, `count`, `results` |
| ✅ | `/anime/anilist/search` | GET | Search anime and manga on AniList by title. Returns id, title, score, format, genres and cover art - the id feeds… | `query`, `type`?, `perpage`?, `page`? | `author`, `status`, `query`, `type`, `count`, `total`, `page`, `results` |
| ✅ | `/anime/anilist/top` | GET | The highest-scoring anime or manga on AniList - the community's all-time best. | `type`?, `perpage`? | `author`, `status`, `type`, `sort`, `count`, `results` |
| ✅ | `/anime/anilist/trending` | GET | What is hot on AniList right now, ranked by current trending score. Great for a home-page rail. | `type`?, `perpage`? | `author`, `status`, `type`, `count`, `results` |
| ✅ | `/anime/otakudesu/complete` | GET | Finished anime from OtakuDesu, newest first. Each card carries the total episode count and the OtakuDesu score. | `page`? | `author`, `status`, `source`, `page`, `lastPage`, `total`, `anime` |
| ✅ | `/anime/otakudesu/detail` | GET | Full OtakuDesu detail page: Japanese title, score, producer, type, status, episode count, duration, studio, genres, synopsis,… | `slug` | `author`, `status`, `source`, `title`, `slug`, `poster`, `japanese_title`, `score`, `producer`, `type`, `total_episodes`, `duration`, `release_date`, `studio`, `genres`, `synopsis`, `totalEpisodes`, `episodes`, `batches` |
| ✅ | `/anime/otakudesu/episode` | GET | One OtakuDesu episode: every mirror server per quality, the resolved embed URL, and all download hosts with their per-quality… | `slug`, `quality`?, `server`? | `author`, `status`, `source`, `title`, `slug`, `url`, `qualities`, `mirrors`, `downloads` |
| ✅ | `/anime/otakudesu/genres` | GET | Without a genre this lists every OtakuDesu genre; pass a genre slug to page through the anime in it. | `genre`?, `page`? | `author`, `status`, `source`, `genre`, `page`, `lastPage`, `anime` |
| ✅ | `/anime/otakudesu/list` | GET | The whole OtakuDesu catalogue grouped A–Z (plus a "#" bucket for numbered titles). Pass a letter to get only that section. | `letter`? | `author`, `status`, `source`, `total`, `sections` |
| ✅ | `/anime/otakudesu/ongoing` | GET | Currently airing anime from OtakuDesu, newest episode first. Each card carries the last episode number, the airing day and the… | `page`? | `author`, `status`, `source`, `page`, `lastPage`, `total`, `anime` |
| ✅ | `/anime/otakudesu/schedule` | GET | OtakuDesu's weekly release schedule, grouped per weekday (Monday…Sunday), newest titles included. | - | `author`, `status`, `source`, `days` |
| ✅ | `/anime/otakudesu/search` | GET | Search OtakuDesu for a title. Returns each match with its poster, genres, status and score — feed the slug into… | `q` | `author`, `status`, `source`, `query`, `total`, `anime` |

## Downloader (19)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/downloader/aio` | GET | One route for every platform the bundled resolver knows (~1,800 sites: TikTok, Instagram, X/Twitter, Facebook, Reddit, Pinterest,… | `url`, `format`?, `playlist`?, `limit`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| — | `/downloader/capcutdl` | GET | Download a CapCut template video (the exported clip behind a share link) without watermark, in HD or SD, and get its details back… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/facebookdl` | GET | Download a public Facebook video, reel or watch clip in HD or SD. The streams Facebook serves are already muxed, so the file you… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `duration`, `thumbnail`, `uploader`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/facebookdlv2` | GET | Download a public Facebook video, reel or watch clip in HD or SD, with title, duration and thumbnail. | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `duration`, `thumbnail`, `uploader`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/igdl` | GET | Download an Instagram reel or video post in HD or SD, with the caption, author and engagement numbers. Works on public posts… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `caption`, `duration`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/igdlv2` | GET | Download a public Instagram reel or video post in HD or SD, with caption, author and engagement numbers. Works on public posts… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `caption`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| — | `/downloader/soundclouddl` | GET | Download a SoundCloud track as audio (MP3 / M4A / Opus, whichever the track serves best) and get its full details back — title,… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `genre`, `downloadUrl`, `downloads` |
| — | `/downloader/streamabledl` | GET | Download a Streamable clip in HD or SD and get its details back — title, duration, cover image and the stream variants. Works on… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `duration`, `durationLabel`, `thumbnail`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/tiktokdl` | GET | Download a TikTok video in every variant the platform serves: HD without watermark, HD with watermark, standard without… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `duration`, `thumbnail`, `uploader`, `music`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/tiktokdlv2` | GET | Download a TikTok video, or a photo/slideshow post. Returns HD/SD without watermark, HD with watermark, and the sound as MP3;… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `thumbnail`, `uploader`, `music`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/twitterdl` | GET | Download the video or photos attached to a public tweet / X post. Videos come back as HD and SD MP4s; photo posts return every… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `text`, `duration`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/twitterdlv2` | GET | Download the video attached to a public tweet / X post as HD MP4, with the post text and cover image. | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `text`, `thumbnail`, `uploader`, `downloadUrl`, `downloads` |
| — | `/downloader/vkdl` | GET | Download a public VK video in HD or SD (or just its audio) and get the full details back — title, description, duration, cover… | `url`, `format`? | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/ytmp3` | GET | Convert a YouTube video to MP3 audio and get a direct download link, plus the full video details: title, channel, duration, view… | `url` | `author`, `status`, `type`, `quality`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `sizeBytes`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/ytmp3v2` | GET | Convert a YouTube video to MP3 audio and get a direct download link, plus the full video details: title, channel, duration, view… | `url` | `author`, `status`, `type`, `quality`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `thumbnail`, `uploader`, `stats`, `sizeBytes`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/ytmp4` | GET | Download a YouTube video as MP4 and get the full video details back: title, channel, duration, view count, upload date,… | `url`, `quality`? | `author`, `status`, `type`, `quality`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `sizeBytes`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/ytmp4v2` | GET | Download a YouTube video as MP4 (audio and video muxed together) and get the full video details back: title, channel, duration,… | `url`, `quality`? | `author`, `status`, `type`, `quality`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `thumbnail`, `uploader`, `stats`, `sizeBytes`, `downloadUrl`, `downloads` |
| ✅ | `/downloader/ytplay` | GET | One call does it all: search YouTube (or look up a single video) and get ready-to-use MP3 + MP4 download links for the top result… | `q`?, `url`? | `author`, `status`, `query`, `total`, `result`, `results` |
| ✅ | `/downloader/ytplayv2` | GET | One call does it all: search YouTube (or look up a single video) and get ready-to-use MP3 + MP4 download links for the top result… | `q`?, `url`? | `author`, `status`, `query`, `total`, `result`, `results` |

## Hentai (8)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/hentai/hanime/detail` | GET | Everything hanime.tv holds about one release: the synopsis (tags stripped), studio, full tag list, views, likes, dislikes,… | `id`?, `slug`?, `related`? | `author`, `status`, `result`, `streams`, `series`, `related` |
| ✅ | `/hentai/hanime/list` | GET | Walk the whole hanime.tv catalogue: newest first by default, and sortable by views, likes, downloads or rating, with the same… | `order`?, `limit`?, `page`?, `brand`?, `tag`? | `author`, `status`, `order`, `page`, `perPage`, `pages`, `total`, `hasNextPage`, `count`, `results` |
| ✅ | `/hentai/hanime/random` | GET | One random release out of the hanime.tv catalogue - the whole site by default, or narrowed to a title search, a studio or a tag.… | `q`?, `brand`?, `tag`? | `author`, `status`, `pool`, `query`, `brand`, `tag`, `result` |
| ✅ | `/hentai/hanime/search` | GET | Search the hanime.tv catalogue by title and get every field the site keeps for a release: slug, cover and poster art, studio… | `q`, `limit`?, `page`?, `order`?, `brand`?, `tag`? | `author`, `status`, `query`, `order`, `page`, `perPage`, `pages`, `total`, `count`, `results` |
| ✅ | `/hentai/nekopoi/detail` | GET | Open one NekoPoi release: its poster and title, the info rows the page prints (duration, genre, producers, actress), the… | `url` | `author`, `status`, `title`, `poster`, `info`, `sizes`, `streams`, `downloads`, `page` |
| ✅ | `/hentai/nekopoi/latest` | GET | The newest 18+ releases on NekoPoi (scraped live), one section at a time: the homepage feed, or the hentai / 3D / 2D-animation /… | `section`?, `limit`? | `author`, `status`, `section`, `page`, `count`, `results` |
| ✅ | `/hentai/nekopoi/search` | GET | Search the NekoPoi catalogue by title and get the matching releases back (title, cover, source page, synopsis). One word is… | `query`, `limit`? | `author`, `status`, `query`, `count`, `results` |
| ✅ | `/nsfw/nekopoi` | GET | The original NekoPoi route, kept at its old /nsfw path so existing callers keep working: pass a section to list the newest… | `q`?, `section`?, `limit`? | `author`, `status`, `section`, `search`, `page`, `count`, `results` |

## Image (8)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/image/cat` | GET | A random cat photo from TheCatAPI, with its width and height. | `(none)`? | `author`, `status`, `width`, `height`, `url` |
| ✅ | `/image/dog` | GET | A random dog photo from the Dog CEO library. Returns a direct image URL plus the breed parsed from the file path. | `(none)`? | `author`, `status`, `breed`, `url` |
| ✅ | `/image/fox` | GET | A random fox photo from randomfox.ca. | `(none)`? | `author`, `status`, `url` |
| ✅ | `/image/meme` | GET | A random meme pulled from a public subreddit. Returns the image URL, the title, the subreddit and whether it is marked NSFW. | `subreddit`? | `author`, `status`, `title`, `subreddit`, `postedBy`, `nsfw`, `url`, `post` |
| ✅ | `/image/neko` | GET | A random anime-style neko image from nekos.life. | `(none)`? | `author`, `status`, `url` |
| ✅ | `/image/picsum` | GET | A random placeholder photo from Lorem Picsum at the size you ask for. Handy for mock-ups and testing layouts. | `width`?, `height`?, `seed`? | `author`, `status`, `width`, `height`, `seed`, `url`, `info` |
| ✅ | `/image/scan` | GET | Reverse-search an anime screenshot with trace.moe: give it an image URL and it tells you which anime, which episode and at what… | `url` | `author`, `status`, `count`, `results` |
| ✅ | `/image/wallpaper` | GET | Search HD wallpapers on Wallhaven, or get one random wallpaper. Every result has the full-resolution image URL and the resolution. | `query`?, `limit`?, `resolution`? | `author`, `status`, `query`, `count`, `results` |

## Manga (9)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/manga/mangadex/chapters` | GET | List the chapters of a manga. Every entry has an id - pass it to /v1/manga/pages to get the actual page images. Chapters flagged… | `id`, `limit`?, `language`?, `order`? | `author`, `status`, `mangaId`, `language`, `order`, `count`, `results` |
| ✅ | `/manga/mangadex/detail` | GET | Full details for one manga: description, status, tags, cover, authors, artists and the languages it has been translated into. | `id` | `author`, `status`, `id`, `title`, `description`, `publicationStatus`, `year`, `language`, `contentRating`, `tags`, `lastChapter`, `follows`, `authors`, `availableLanguages`, `cover` |
| ✅ | `/manga/mangadex/genres` | GET | Manga filtered by genre (tag) - give it a genre name like "Action" or "Romance" and it resolves the tag id for you, sorted by… | `genre`, `limit`? | `author`, `status`, `genre`, `count`, `results` |
| ✅ | `/manga/mangadex/latest` | GET | Manga with the freshest chapter uploads, newest first. | `limit`? | `author`, `status`, `count`, `results` |
| ✅ | `/manga/mangadex/pages` | GET | Every page image of one chapter, in reading order. Feed the images array straight into an image carousel or a reader. | `id`, `datasaver`? | `author`, `status`, `chapterId`, `pages`, `quality`, `images` |
| ✅ | `/manga/mangadex/random` | GET | Pull one random manga or manhwa with its cover and details. Use it for a "surprise me" button. | - | `author`, `status`, `result` |
| ✅ | `/manga/mangadex/search` | GET | Search MangaDex for manga and manhwa by title. Returns id, cover, status, tags and description - the id feeds /v1/manga/detail,… | `query`, `limit`?, `order`? | `author`, `status`, `query`, `count`, `results` |
| ✅ | `/manga/mangadex/tags` | GET | Every MangaDex tag, grouped by type (genre, theme, format, content). Use a tag id with /v1/manga/genres or filter your own… | - | `author`, `status`, `count`, `tags` |
| ✅ | `/manga/mangadex/trending` | GET | The most-followed manga on MangaDex right now, best first. Good for a "popular this week" section. | `limit`? | `author`, `status`, `count`, `results` |

## Manhwa (7)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/manhwa/mangadex/chapters` | GET | Chapter list of a Korean webtoon. Each id goes to /v1/manhwa/pages for the page images. | `id`, `limit`?, `language`?, `order`? | `author`, `status`, `mangaId`, `language`, `order`, `count`, `results` |
| ✅ | `/manhwa/mangadex/detail` | GET | Full details for one Korean webtoon: description, status, tags, cover, authors and available languages. | `id` | `author`, `status`, `id`, `title`, `description`, `publicationStatus`, `year`, `language`, `contentRating`, `tags`, `follows`, `authors`, `availableLanguages`, `cover` |
| ✅ | `/manhwa/mangadex/latest` | GET | Korean webtoons with the newest chapter uploads, freshest first. | `limit`? | `author`, `status`, `count`, `results` |
| ✅ | `/manhwa/mangadex/pages` | GET | Every page image of one webtoon chapter, in reading order - paste the images array into a reader or carousel. | `id`, `datasaver`? | `author`, `status`, `chapterId`, `pages`, `quality`, `images` |
| ✅ | `/manhwa/mangadex/random` | GET | One random Korean webtoon with its cover and details. | - | `author`, `status`, `result` |
| ✅ | `/manhwa/mangadex/search` | GET | Search Korean webtoons (manhwa) by title. Same shape as /v1/manga/search but locked to Korean-made series; the id feeds… | `query`, `limit`?, `order`? | `author`, `status`, `query`, `count`, `results` |
| ✅ | `/manhwa/mangadex/trending` | GET | The most-followed Korean webtoons right now, best first. | `limit`? | `author`, `status`, `count`, `results` |

## NSFW (9)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/nsfw/danbooru` | GET | 18+ search on Danbooru. Explicit posts by default, and Only explicit posts that feature a female character are returned -… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |
| ✅ | `/nsfw/e621` | GET | 18+ search on e621 (furry art). Explicit posts by default, and Only explicit posts that feature a female character are returned -… | `rating`?, `limit`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |
| ✅ | `/nsfw/konachan` | GET | 18+ search on Konachan by tag. Explicit posts by default, and Only explicit posts that feature a female character are returned -… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |
| ✅ | `/nsfw/random` | GET | One random explicit post, pulled from any of seven NSFW boards (danbooru, yandere, konachan, xbooru, e621, tbib, rule34). Only… | `source`?, `q`?, `rating`? | `author`, `status`, `source`, `tags`, `rating`, `post` |
| ✅ | `/nsfw/rule34` | GET | 18+ search on Rule 34 (rule34.us mirror), one of the largest explicit galleries online. Only explicit posts that feature a female… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `page`, `count`, `results` |
| ✅ | `/nsfw/tags` | GET | The tag dictionary for the NSFW sources - so you always know what to type. Pick the board with `board` (default danbooru) and… | `board`?, `q`?, `category`?, `limit`? | `author`, `status`, `source`, `board`, `category`, `search`, `count`, `tags`, `suggestions`, `usage` |
| ✅ | `/nsfw/tbib` | GET | 18+ search on TBIB (The Big ImageBoard), an image board that mirrors millions of explicit anime posts. Only explicit posts that… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |
| ✅ | `/nsfw/xbooru` | GET | 18+ search on Xbooru. Explicit posts by default, and Only explicit posts that feature a female character are returned -… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |
| ✅ | `/nsfw/yandere` | GET | 18+ search on Yande.re - a high-resolution anime image board. Explicit posts by default, and Only explicit posts that feature a… | `rating`?, `limit`?, `page`?, `q`? | `author`, `status`, `tags`, `rating`, `count`, `results` |

## Search (4)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/search/lyric` | GET | Get the lyrics of a song by artist and title, plus basic song info (album, writers, producer, language, length) when available.… | `artist`, `title` | `author`, `status`, `artist`, `title`, `album`, `writers`, `producer`, `language`, `length`, `lyrics` |
| ✅ | `/search/pinterest` | GET | Search Pinterest for pins. Returns the full-size image, a thumbnail, the pin title, and the link to the pin, so you can show a… | `query`, `limit`? | `author`, `status`, `query`, `total`, `results` |
| ✅ | `/search/whatmusic` | GET | Identify the song playing in an audio clip. Send a public link to the audio in `url` (upload a local file first with POST… | `url`?, `audio`?, `raw`? | `author`, `status`, `found`, `title`, `artist`, `album`, `label`, `releaseYear`, `genres`, `cover`, `shazamUrl`, `spotifyUrl`, `hasLyrics`, `lyrics`, `input`, `source` |
| ✅ | `/search/ytsearch` | GET | Search YouTube and get back a clean list of videos: title, link, channel, duration, view count and thumbnail. Use a videoId or… | `query`, `limit`? | `author`, `status`, `query`, `total`, `results` |

## Stalker (2)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/stalker/freefire` | GET | Look up a Free Fire player by account ID: nickname, region, level, exp, prime level, BR/CS rank, likes, clan, pet, signature,… | `id`? | `author`, `status`, `source`, `accountId`, `nickname`, `region`, `level`, `primeLevel`, `likes`, `images`, `card` |
| ✅ | `/stalker/mlbb` | GET | Look up a Mobile Legends: Bang Bang player through Moonton's own game protocol (guest login — no account, no JWT, no third-party… | `id`?, `zone`?, `part`? | `author`, `status`, `source`, `roleId`, `zoneId`, `profile`, `stats`, `history`, `errors` |

## Tools (31)

| Bot | Endpoint | Method | Fungsi | Field | Response |
|---|---|---|---|---|---|
| ✅ | `/tools/age` | GET | Work out an exact age (years, months, days and total days) from a date of birth. | `birthdate`?, `to`? | `author`, `status`, `birthdate`, `to`, `years`, `months`, `days`, `totalDays`, `nextBirthdayInDays` |
| ✅ | `/tools/base-convert` | GET | Convert a number between binary, octal, decimal and hexadecimal. | `value`?, `from`? | `author`, `status`, `from`, `input`, `decimal`, `binary`, `octal`, `hex` |
| ✅ | `/tools/base64` | GET | Encode plain text to Base64 or decode Base64 back to text. Handy for quick payload checks without leaving the docs. | `text`?, `mode`? | `author`, `status`, `mode`, `input`, `result`, `length` |
| ✅ | `/tools/bmi` | GET | Calculate body mass index from weight and height, with the WHO category for the result. | `weight`?, `height`? | `author`, `status`, `weight`, `height`, `bmi`, `category` |
| ✅ | `/tools/case-convert` | GET | Convert text between upper, lower, title, sentence, camel, pascal, snake and kebab case. | `text`?, `to`? | `author`, `status`, `to`, `input`, `result` |
| ✅ | `/tools/color` | GET | Convert a HEX color to RGB, HSL and a readable name, or generate a random palette. | `hex`? | `author`, `status`, `hex`, `rgb`, `hsl`, `luminance`, `name`, `palette` |
| ✅ | `/tools/currency` | GET | Convert an amount between currencies using daily reference rates from the European Central Bank feed. | `from`?, `to`?, `amount`? | `author`, `status`, `from`, `to`, `amount`, `rate`, `result`, `updated` |
| ✅ | `/tools/dedupe` | GET | Remove duplicate lines from a list, optionally ignoring case and leading/trailing spaces. | `text`?, `ignoreCase`? | `author`, `status`, `input`, `unique`, `duplicates`, `lines` |
| ✅ | `/tools/dictionary` | GET | Look up an English word: definitions, part of speech, synonyms and an example sentence. | `word`? | `author`, `status`, `word`, `phonetic`, `meanings`, `synonyms`, `audio` |
| ✅ | `/tools/hash` | GET | Hash any text with MD5, SHA-1, SHA-256 or SHA-512 in one call. Useful for integrity checks and quick fingerprints. | `text`?, `algorithm`? | `author`, `status`, `algorithm`, `input`, `hash` |
| ✅ | `/tools/holidays` | GET | List public holidays for a country and year, with the local name and English translation. | `country`?, `year`? | `author`, `status`, `country`, `year`, `count`, `holidays` |
| ✅ | `/tools/http-headers` | GET | Fetch a URL and report its status code, response headers, redirect chain and timing. | `url`? | `author`, `status`, `url`, `statusCode`, `statusText`, `server`, `contentType`, `elapsedMs`, `headers` |
| ✅ | `/tools/ip-info` | GET | Geolocate an IP address or domain: country, region, city, ISP, ASN and timezone. | `ip`? | `author`, `status`, `ip`, `country`, `region`, `city`, `isp`, `asn`, `timezone`, `latitude`, `longitude` |
| ✅ | `/tools/json-format` | GET | Validate and pretty-print or minify a JSON document, with a clear error message when it is malformed. | `json`?, `mode`? | `author`, `status`, `valid`, `mode`, `formatted`, `keys`, `bytes` |
| ✅ | `/tools/lorem` | GET | Generate placeholder lorem ipsum text as words, sentences or paragraphs. | `count`?, `unit`? | `author`, `status`, `unit`, `count`, `text` |
| ✅ | `/tools/password` | GET | Generate a cryptographically random password with optional symbols and a custom length. | `length`?, `symbols`?, `count`? | `author`, `status`, `length`, `symbols`, `count`, `passwords` |
| ✅ | `/tools/paste` | GET | Upload a block of text and get a shareable pastes.dev link with syntax highlighting. | `text`?, `language`? | `author`, `status`, `url`, `id`, `language`, `bytes` |
| ✅ | `/tools/qrcode` | GET | Generate a QR code image for any text or URL, sized and error-corrected as you like. | `text`?, `size`?, `ecc`? | `author`, `status`, `text`, `size`, `ecc`, `url` |
| ✅ | `/tools/random` | GET | Pick a random item from a list you provide, a random number in a range, or flip a coin. | `items`?, `min`?, `max`?, `count`? | `author`, `status`, `picks`, `pool`, `count` |
| ✅ | `/tools/regex` | GET | Test a regular expression against text and get every match (with groups) plus the count. | `pattern`?, `text`?, `flags`? | `author`, `status`, `pattern`, `flags`, `matches`, `count` |
| ✅ | `/tools/screenshot` | GET | Capture a PNG screenshot of any public web page at a chosen width. | `url`?, `width`? | `author`, `status`, `url`, `width`, `image` |
| ✅ | `/tools/short-url` | GET | Shorten a long URL into a compact is.gd link that never expires. | `url`? | `author`, `status`, `url`, `short`, `shortUrl` |
| ✅ | `/tools/slugify` | GET | Turn any title into a clean URL slug (lowercase, accents stripped, spaces to dashes). | `text`?, `separator`? | `author`, `status`, `input`, `slug` |
| ✅ | `/tools/timestamp` | GET | Convert between Unix timestamps and ISO/UTC dates in both directions. | `value`? | `author`, `status`, `input`, `unix`, `unixMs`, `iso`, `utc`, `relative` |
| ✅ | `/tools/translate` | GET | Translate text between 100+ languages and get the detected source language back. | `text`?, `to`?, `from`? | `author`, `status`, `from`, `to`, `detectedSource`, `input`, `result` |
| ✅ | `/tools/tts` | GET | Turn text into a spoken MP3 voice clip, with selectable language and speed. | `text`?, `lang`?, `speed`?, `download`? | `author`, `status`, `text`, `lang`, `speed`, `url` |
| ✅ | `/tools/url-codec` | GET | Percent-encode text for safe use in a URL, or decode a percent-encoded string back to plain text. | `text`?, `mode`? | `author`, `status`, `mode`, `input`, `result` |
| ✅ | `/tools/uuid` | GET | Generate one or more random UUID v4 identifiers. | `count`? | `author`, `status`, `count`, `uuids` |
| ✅ | `/tools/weather` | GET | Current conditions and a 3-day forecast for any city, powered by wttr.in (no key needed). | `city`?, `unit`? | `author`, `status`, `city`, `region`, `country`, `temp`, `feelsLike`, `humidity`, `description`, `windSpeed`, `windDir`, `unit`, `forecast` |
| ✅ | `/tools/whois` | GET | Look up domain registration data over RDAP: registrar, status, creation and expiry dates. | `domain`? | `author`, `status`, `domain`, `registrar`, `domainStatus`, `created`, `expires`, `nameservers` |
| ✅ | `/tools/word-count` | GET | Count words, characters, sentences, lines and paragraphs in a block of text. | `text`? | `author`, `status`, `words`, `characters`, `charactersNoSpaces`, `sentences`, `lines`, `paragraphs`, `readingTimeSeconds` |

