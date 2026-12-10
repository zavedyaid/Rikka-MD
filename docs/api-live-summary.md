# Respon ASLI Zavedya API (hasil eksekusi langsung)

- Diambil: 2026-11-28T15:37:13.176Z dari `http://127.0.0.1:3000`
- 120/125 endpoint berhasil; 120-an dieksekusi dengan contoh request resminya.
- `+` = field yang ADA di respon asli tapi TIDAK ada di contoh `@response` di kode (dokumentasi ketinggalan).
- `-` = field yang ada di contoh tapi tidak muncul di respon asli (contoh basi / bergantung data).
- Data mentah + body tiap endpoint: `docs/api-live-responses.json`. Regenerate: `node scripts/fetch-live-responses.mjs`.

## AI

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/ai/pollinations/chat` | ✅ | `author`, `status`, `model`, `prompt`, `response` | — |
| `/ai/pollinations/image` | ✅ | `author`, `status`, `prompt`, `model`, `width`, `height`, `seed`, `downloadUrl`, `url` | +downloadUrl |
| `/ai/pollinations/models` | ✅ | `author`, `status`, `text`, `image` | — |
| `/ai/vision/image-edit` | ✅ | `author`, `status`, `mode`, `prompt`, `source`, `provider`, `model`, `width`, `height`, `image`, `imageInline`, `bytes`, `hosted` | +source, imageInline |
| `/ai/vision/img-to-video` | 400 | `author`, `status`, `error`, `hint` | +error, hint · -provider, id, state, seconds, resolution, video, download, ready |
| `/ai/vision/to-figure` | ✅ | `author`, `status`, `style`, `type`, `image`, `imageInline`, `bytes`, `hosted`, `source`, `provider`, `model`, `width`, `height` | +imageInline |
| `/ai/vision/to-ghibli` | ✅ | `author`, `status`, `style`, `source`, `prompt`, `provider`, `model`, `width`, `height`, `image`, `imageInline`, `bytes`, `hosted` | +source, imageInline |

## Anime

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/anime/anilist/characters` | ✅ | `author`, `status`, `query`, `count`, `results` | — |
| `/anime/anilist/detail` | ✅ | `author`, `status`, `id`, `idMal`, `title`, `romaji`, `description`, `format`, `season`, `seasonYear`, `episodes`, `chapters`, `volumes`, `duration`, `score`, `popularity`, `favourites`, `genres`, `isAdult`, `cover`, `banner`, `url`, `airingStatus`, `characters` | +idMal, season, seasonYear, chapters, volumes, favourites, isAdult, banner, url |
| `/anime/anilist/genres` | ✅ | `author`, `status`, `count`, `genres`, `formats` | — |
| `/anime/anilist/popular` | ✅ | `author`, `status`, `type`, `sort`, `count`, `results` | — |
| `/anime/anilist/schedule` | ✅ | `author`, `status`, `days`, `count`, `results` | +days |
| `/anime/anilist/search` | ✅ | `author`, `status`, `query`, `type`, `count`, `total`, `page`, `hasNextPage`, `results` | +hasNextPage |
| `/anime/anilist/top` | ✅ | `author`, `status`, `type`, `sort`, `count`, `results` | — |
| `/anime/anilist/trending` | ✅ | `author`, `status`, `type`, `sort`, `count`, `results` | +sort |
| `/anime/otakudesu/complete` | ✅ | `author`, `status`, `source`, `page`, `lastPage`, `total`, `anime` | — |
| `/anime/otakudesu/detail` | ✅ | `author`, `status`, `source`, `slug`, `url`, `title`, `poster`, `japanese_title`, `score`, `producer`, `type`, `anime_status`, `total_episodes`, `duration`, `release_date`, `studio`, `genres`, `synopsis`, `totalEpisodes`, `episodes`, `batches` | +url, anime_status |
| `/anime/otakudesu/episode` | ✅ | `author`, `status`, `source`, `slug`, `url`, `title`, `qualities`, `selected`, `embed`, `mirrors`, `downloads` | +selected, embed |
| `/anime/otakudesu/genres` | ✅ | `author`, `status`, `source`, `genre`, `page`, `lastPage`, `total`, `anime` | +total |
| `/anime/otakudesu/list` | ✅ | `author`, `status`, `source`, `letter`, `total`, `sections` | +letter |
| `/anime/otakudesu/ongoing` | ✅ | `author`, `status`, `source`, `page`, `lastPage`, `total`, `anime` | — |
| `/anime/otakudesu/schedule` | ✅ | `author`, `status`, `source`, `days` | — |
| `/anime/otakudesu/search` | ✅ | `author`, `status`, `source`, `query`, `total`, `anime` | — |

## Downloader

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/downloader/aio` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `tags`, `webpageUrl`, `downloads`, `downloadUrl` | +durationLabel, uploadDate, thumbnails, tags, webpageUrl |
| `/downloader/capcutdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `thumbnail`, `thumbnails`, `webpageUrl`, `downloadUrl`, `downloads` | +thumbnails, webpageUrl · -duration, durationLabel, uploader, stats |
| `/downloader/facebookdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `webpageUrl`, `downloadUrl`, `downloads` | +description, durationLabel, uploadDate, thumbnails, stats, webpageUrl |
| `/downloader/facebookdlv2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` | +description, durationLabel, uploadDate, stats |
| `/downloader/igdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `webpageUrl`, `caption`, `downloadUrl`, `downloads` | +description, uploadDate, thumbnails, webpageUrl · -duration |
| `/downloader/igdlv2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `caption`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` | +description, duration, durationLabel, uploadDate |
| `/downloader/soundclouddl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `tags`, `webpageUrl`, `downloadUrl`, `downloads` | +thumbnails, tags, webpageUrl · -genre |
| `/downloader/streamabledl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `stats`, `webpageUrl`, `downloadUrl`, `downloads` | +uploadDate, thumbnails, stats, webpageUrl |
| `/downloader/tiktokdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `region`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `music`, `downloadUrl`, `downloads` | +description, durationLabel, uploadDate, region, thumbnails, stats |
| `/downloader/tiktokdlv2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `region`, `thumbnail`, `uploader`, `stats`, `music`, `downloadUrl`, `downloads` | +description, duration, durationLabel, uploadDate, region, stats |
| `/downloader/twitterdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `webpageUrl`, `text`, `downloadUrl`, `downloads` | +description, durationLabel, uploadDate, thumbnails, webpageUrl |
| `/downloader/twitterdlv2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `text`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `uploader`, `stats`, `downloadUrl`, `downloads` | +description, duration, durationLabel, uploadDate, stats |
| `/downloader/vkdl` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `description`, `duration`, `durationLabel`, `uploadDate`, `thumbnail`, `thumbnails`, `uploader`, `stats`, `webpageUrl`, `downloadUrl`, `downloads` | +thumbnails, webpageUrl |
| `/downloader/ytmp3` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `thumbnail`, `webpageUrl`, `type`, `quality`, `sizeBytes`, `sizeLabel`, `downloadUrl`, `downloads` | +webpageUrl, sizeLabel · -description, duration, durationLabel, uploadDate, uploader, stats |
| `/downloader/ytmp3v2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `thumbnail`, `webpageUrl`, `type`, `quality`, `sizeBytes`, `sizeLabel`, `downloadUrl`, `downloads` | +webpageUrl, sizeLabel · -description, duration, durationLabel, uploader, stats |
| `/downloader/ytmp4` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `thumbnail`, `webpageUrl`, `type`, `quality`, `sizeBytes`, `sizeLabel`, `downloadUrl`, `downloads` | +webpageUrl, sizeLabel · -description, duration, durationLabel, uploadDate, uploader, stats |
| `/downloader/ytmp4v2` | ✅ | `author`, `status`, `platform`, `kind`, `id`, `title`, `thumbnail`, `webpageUrl`, `type`, `quality`, `sizeBytes`, `sizeLabel`, `downloadUrl`, `downloads` | +webpageUrl, sizeLabel · -description, duration, durationLabel, uploader, stats |
| `/downloader/ytplay` | ✅ | `author`, `status`, `query`, `total`, `result`, `results` | — |
| `/downloader/ytplayv2` | ✅ | `author`, `status`, `query`, `total`, `result`, `results` | — |

## Hentai

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/hentai/hanime/detail` | 400 | `author`, `status`, `error` | +error · -result, streams, series, related |
| `/hentai/hanime/list` | ✅ | `author`, `status`, `order`, `brand`, `tag`, `page`, `perPage`, `pages`, `total`, `hasNextPage`, `count`, `results` | +brand, tag |
| `/hentai/hanime/random` | ✅ | `author`, `status`, `pool`, `query`, `brand`, `tag`, `result` | — |
| `/hentai/hanime/search` | 400 | `author`, `status`, `error` | +error · -query, order, page, perPage, pages, total, count, results |
| `/hentai/nekopoi/detail` | ✅ | `author`, `status`, `title`, `poster`, `info`, `sizes`, `streams`, `downloads`, `page`, `base` | +base |
| `/hentai/nekopoi/latest` | ✅ | `author`, `status`, `section`, `page`, `count`, `results` | — |
| `/hentai/nekopoi/search` | ✅ | `author`, `status`, `query`, `page`, `count`, `results` | +page |
| `/nsfw/nekopoi` | ✅ | `author`, `status`, `section`, `search`, `page`, `count`, `results` | — |

## Image

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/image/cat` | ✅ | `author`, `status`, `width`, `height`, `url` | — |
| `/image/dog` | ✅ | `author`, `status`, `breed`, `url` | — |
| `/image/fox` | ✅ | `author`, `status`, `url`, `page` | +page |
| `/image/meme` | ✅ | `author`, `status`, `title`, `subreddit`, `postedBy`, `nsfw`, `url`, `post` | — |
| `/image/neko` | ✅ | `author`, `status`, `url` | — |
| `/image/picsum` | ✅ | `author`, `status`, `width`, `height`, `seed`, `url` | -info |
| `/image/scan` | ✅ | `author`, `status`, `count`, `results` | — |
| `/image/wallpaper` | ✅ | `author`, `status`, `query`, `count`, `results` | — |

## Manga

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/manga/mangadex/chapters` | ✅ | `author`, `status`, `mangaId`, `language`, `order`, `count`, `results` | — |
| `/manga/mangadex/detail` | ✅ | `author`, `status`, `id`, `title`, `altTitles`, `description`, `year`, `language`, `contentRating`, `tags`, `lastChapter`, `follows`, `cover`, `publicationStatus`, `authors`, `links`, `availableLanguages` | +altTitles, links |
| `/manga/mangadex/genres` | ✅ | `author`, `status`, `genre`, `tagId`, `count`, `results` | +tagId |
| `/manga/mangadex/latest` | ✅ | `author`, `status`, `count`, `results` | — |
| `/manga/mangadex/pages` | ✅ | `author`, `status`, `chapterId`, `pages`, `quality`, `images` | — |
| `/manga/mangadex/random` | ✅ | `author`, `status`, `result` | — |
| `/manga/mangadex/search` | ✅ | `author`, `status`, `query`, `count`, `results` | — |
| `/manga/mangadex/tags` | ✅ | `author`, `status`, `count`, `tags` | — |
| `/manga/mangadex/trending` | ✅ | `author`, `status`, `count`, `results` | — |

## Manhwa

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/manhwa/mangadex/chapters` | ✅ | `author`, `status`, `mangaId`, `language`, `order`, `count`, `results` | — |
| `/manhwa/mangadex/detail` | ✅ | `author`, `status`, `id`, `title`, `altTitles`, `description`, `year`, `language`, `contentRating`, `tags`, `lastChapter`, `follows`, `cover`, `publicationStatus`, `authors`, `links`, `availableLanguages` | +altTitles, lastChapter, links |
| `/manhwa/mangadex/latest` | ✅ | `author`, `status`, `count`, `results` | — |
| `/manhwa/mangadex/pages` | ✅ | `author`, `status`, `chapterId`, `pages`, `quality`, `images` | — |
| `/manhwa/mangadex/random` | ✅ | `author`, `status`, `result` | — |
| `/manhwa/mangadex/search` | ✅ | `author`, `status`, `query`, `count`, `results` | — |
| `/manhwa/mangadex/trending` | ✅ | `author`, `status`, `count`, `results` | — |

## NSFW

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/nsfw/danbooru` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |
| `/nsfw/e621` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |
| `/nsfw/konachan` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |
| `/nsfw/random` | ✅ | `author`, `status`, `source`, `tags`, `rating`, `post` | — |
| `/nsfw/rule34` | ✅ | `author`, `status`, `tags`, `rating`, `page`, `pages`, `count`, `results` | +pages |
| `/nsfw/tags` | ✅ | `author`, `status`, `source`, `board`, `category`, `search`, `count`, `tags`, `suggestions`, `usage` | — |
| `/nsfw/tbib` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |
| `/nsfw/xbooru` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |
| `/nsfw/yandere` | ✅ | `author`, `status`, `tags`, `rating`, `count`, `results` | — |

## Search

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/search/lyric` | ✅ | `author`, `status`, `artist`, `title`, `album`, `writers`, `producer`, `language`, `length`, `lyrics` | — |
| `/search/pinterest` | ✅ | `author`, `status`, `query`, `total`, `results` | — |
| `/search/whatmusic` | ✅ | `author`, `status`, `found`, `id`, `title`, `artist`, `album`, `label`, `releaseYear`, `genres`, `cover`, `shazamUrl`, `spotifyUrl`, `appleMusicUrl`, `hasLyrics`, `lyrics`, `input`, `source` | +id, appleMusicUrl |
| `/search/ytsearch` | ✅ | `author`, `status`, `query`, `total`, `results` | — |

## Stalker

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/stalker/freefire` | ✅ | `author`, `status`, `source`, `accountId`, `nickname`, `region`, `level`, `exp`, `primeLevel`, `likes`, `createdAt`, `lastLoginAt`, `releaseVersion`, `hasElitePass`, `badgeId`, `badgeCount`, `seasonId`, `brRank`, `csRank`, `weaponSkinShows`, `diamondCost`, `creditScore`, `clan`, `leader`, `pet`, `social`, `profile`, `images`, `card` | +exp, createdAt, lastLoginAt, releaseVersion, hasElitePass, badgeId, badgeCount, seasonId, brRank, csRank, weaponSkinShows, diamondCost, creditScore, clan, leader, pet, social, profile |
| `/stalker/mlbb` | ✅ | `author`, `status`, `source`, `roleId`, `zoneId`, `provider`, `profile`, `stats`, `history`, `errors` | +provider |

## Tools

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/tools/age` | ✅ | `author`, `status`, `birthdate`, `to`, `years`, `months`, `days`, `totalDays`, `nextBirthdayInDays` | — |
| `/tools/base-convert` | ✅ | `author`, `status`, `from`, `input`, `decimal`, `binary`, `octal`, `hex` | — |
| `/tools/base64` | ✅ | `author`, `status`, `mode`, `input`, `result`, `length` | — |
| `/tools/bmi` | ✅ | `author`, `status`, `weight`, `height`, `bmi`, `category` | — |
| `/tools/case-convert` | ✅ | `author`, `status`, `to`, `input`, `result` | — |
| `/tools/color` | ✅ | `author`, `status`, `hex`, `rgb`, `hsl`, `luminance`, `name`, `palette` | — |
| `/tools/currency` | ✅ | `author`, `status`, `from`, `to`, `amount`, `rate`, `result`, `updated` | — |
| `/tools/dedupe` | ✅ | `author`, `status`, `input`, `unique`, `duplicates`, `lines` | — |
| `/tools/dictionary` | ✅ | `author`, `status`, `word`, `phonetic`, `meanings`, `synonyms`, `example`, `audio` | +example |
| `/tools/hash` | ✅ | `author`, `status`, `algorithm`, `input`, `hash` | — |
| `/tools/holidays` | ✅ | `author`, `status`, `country`, `year`, `count`, `holidays` | — |
| `/tools/http-headers` | ✅ | `author`, `status`, `url`, `statusCode`, `statusText`, `server`, `contentType`, `elapsedMs`, `headers` | — |
| `/tools/ip-info` | ✅ | `author`, `status`, `ip`, `country`, `region`, `city`, `isp`, `org`, `asn`, `timezone`, `latitude`, `longitude` | +org |
| `/tools/json-format` | ✅ | `author`, `status`, `valid`, `mode`, `formatted`, `keys`, `bytes` | — |
| `/tools/lorem` | ✅ | `author`, `status`, `unit`, `count`, `text` | — |
| `/tools/password` | ✅ | `author`, `status`, `length`, `symbols`, `count`, `passwords` | — |
| `/tools/paste` | ✅ | `author`, `status`, `url`, `id`, `language`, `bytes` | — |
| `/tools/qrcode` | ✅ | `author`, `status`, `text`, `size`, `ecc`, `url` | — |
| `/tools/random` | ✅ | `author`, `status`, `picks`, `pool`, `count` | — |
| `/tools/regex` | ✅ | `author`, `status`, `pattern`, `flags`, `count`, `matches`, `groups` | +groups |
| `/tools/screenshot` | ✅ | `author`, `status`, `url`, `width`, `image` | — |
| `/tools/short-url` | ✅ | `author`, `status`, `url`, `short`, `shortUrl` | — |
| `/tools/slugify` | ✅ | `author`, `status`, `input`, `separator`, `slug` | +separator |
| `/tools/timestamp` | ✅ | `author`, `status`, `input`, `unix`, `unixMs`, `iso`, `utc`, `relative` | — |
| `/tools/translate` | ✅ | `author`, `status`, `from`, `to`, `detectedSource`, `input`, `result` | — |
| `/tools/tts` | ✅ | `author`, `status`, `text`, `lang`, `speed`, `url` | — |
| `/tools/url-codec` | ✅ | `author`, `status`, `mode`, `input`, `result` | — |
| `/tools/uuid` | ✅ | `author`, `status`, `count`, `uuids` | — |
| `/tools/weather` | ✅ | `author`, `status`, `city`, `region`, `country`, `temp`, `feelsLike`, `humidity`, `description`, `windSpeed`, `windDir`, `unit`, `forecast` | — |
| `/tools/whois` | ✅ | `author`, `status`, `domain`, `registrar`, `domainStatus`, `created`, `updated`, `expires`, `nameservers` | +updated |
| `/tools/word-count` | ✅ | `author`, `status`, `words`, `characters`, `charactersNoSpaces`, `sentences`, `lines`, `paragraphs`, `readingTimeSeconds` | — |

## User

| Endpoint | Status | Key respon ASLI | Beda dari contoh |
|---|---|---|---|
| `/user/apikey` | ✅ | `author`, `status`, `action`, `apiKey`, `key`, `user` | — |
| `/user/login` | ✅ | `author`, `status`, `message`, `apiKey`, `user` | — |
| `/user/profile` | ✅ | `author`, `status`, `user` | — |
| `/user/redeem` | 400 | `author`, `status`, `error`, `providerStatus` | +error, providerStatus · -message, type, grant, remainingUses, user |
| `/user/register` | 409 | `author`, `status`, `error`, `providerStatus` | +error, providerStatus · -message, apiKey, user |

