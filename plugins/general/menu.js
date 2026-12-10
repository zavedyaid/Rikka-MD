import { definePlugin } from "../../lib/core/plugins.js";
import { t } from "../../lib/i18n/i18n.js";
import { sendInteractive } from "../../lib/messaging/interactive.js";
import { rankLabel } from "../../lib/rpg/levels.js";
import { clockTime, getPreviewThumbnail, greeting, smallCaps as sc, uptime } from "../../lib/core/utils.js";
import { config } from "../../lib/core/config.js";
import { tr } from "../../lib/i18n/i18n.js";
import { menuAudio, menuVideo } from "../../lib/cards/menumedia.js";
import { logger } from "../../lib/core/logger.js";

// Baris kategori ditulis sama seperti baris lain: "emoji - Nama".
const CATEGORY_LOOK = {
  ai: ["🤖", "AI"],
  anime: ["📺", "Anime"],
  downloader: ["📥", "Downloader"],
  game: ["🎮", "Game"],
  general: ["🏠", "General"],
  group: ["👥", "Group"],
  image: ["🖼️", "Image"],
  maker: ["🎨", "Maker"],
  manga: ["📖", "Manga"],
  manhwa: ["🇰🇷", "Manhwa"],
  nsfw: ["🔞", "NSFW"],
  owner: ["👑", "Owner"],
  rpg: ["⚔️", "RPG"],
  search: ["🔍", "Search"],
  stalker: ["🕵️", "Stalker"],
  tools: ["🛠️", "Tools"],
  wiki: ["📚", "Wiki"],
};
// Deskripsi singkat tiap kategori (tampil di bawah judul baris pada pilihan select).
const CATEGORY_DESC = {
  ai: () => tr("Chat & gambar AI: GPT, Gemini, Claude, DeepSeek, dll", "AI chat & images: GPT, Gemini, Claude, DeepSeek & more"),
  anime: () => tr("Cari anime & karakter: AniList, OtakuDesu", "Anime & characters: AniList, OtakuDesu"),
  downloader: () => tr("Unduh video & musik: TikTok, YouTube, Instagram, dll", "Download video & music: TikTok, YouTube, Instagram & more"),
  game: () => tr("Catur, 2048, Dino, Abyss + redeem hadiah", "Chess, 2048, Dino, Abyss + redeem rewards"),
  general: () => tr("Profil, level, register, ping & info bot", "Profile, level, register, ping & bot info"),
  group: () => tr("Kelola grup: tagall, kick, welcome, anti-spam", "Group tools: tagall, kick, welcome, anti-spam"),
  image: () => tr("Gambar acak: kucing, meme, wallpaper, scan anime", "Random images: cat, meme, wallpaper, anime scan"),
  maker: () => tr("Buat stiker, meme & kutipan chat", "Make stickers, memes & quote chats"),
  manga: () => tr("Baca manga MangaDex: cari, chapter, halaman", "Read manga on MangaDex: search, chapters, pages"),
  manhwa: () => tr("Baca manhwa/webtoon Korea di MangaDex", "Read Korean manhwa/webtoons on MangaDex"),
  nsfw: () => tr("Pencarian 18+ per board: rule34, danbooru, konachan, e621, hanime, nekopoi", "18+ lookups per board: rule34, danbooru, konachan, e621, hanime, nekopoi"),
  owner: () => tr("Kontrol owner: premium, redeem, cheat, backup", "Owner controls: premium, redeem, cheat, backup"),
  rpg: () => tr("Berburu, dungeon, bank, toko, give & leaderboard", "Hunt, dungeons, bank, shop, give & leaderboard"),
  search: () => tr("Cari lagu, berita, gambar & lirik", "Search songs, news, images & lyrics"),
  stalker: () => tr("Cek profil game: Free Fire, Mobile Legends, dll", "Game profiles: Free Fire, Mobile Legends & more"),
  tools: () => tr("Converter, kalkulator, cuaca, QR, TTS & netinfo", "Converters, calculators, weather, QR, TTS & netinfo"),
  wiki: () => tr("Info karakter game: Wuthering Waves, HoK", "Game wikis: Wuthering Waves, Honor of Kings"),
};
const FALLBACK_POPULAR = ["ai", "downloader", "game"];

const categoryTitle = (cat) => {
  const [icon, name] = CATEGORY_LOOK[cat] ?? ["📁", cat.charAt(0).toUpperCase() + cat.slice(1)];
  return `${icon} - ${name}`;
};

/*
 * Satu pesan, satu tombol "List Menu". Di dalamnya:
 *   📂 Utama          → sub-list: Menu, Ping, Profil, Script
 *   🗂️ Kategori       → sub-list: tiap kategori
 *   ✦ Semua Kategori  → baris ↩ langsung (di luar Kategori)
 *   🚀 Support        → sub-list: Donasi, Owner
 * Pilih kategori → daftar command-nya tampil; pesan itu membawa list menu yang sama.
 * Command khusus owner disembunyikan dari non-owner.
 */
export default definePlugin({
  name: "menu",
  aliases: ["help", "start"],
  category: "general",
  description: "Show the command list",
  usage: "menu [kategori|all]",
  async run({ ctx, sock, config, registry, user, role, db }) {
    const pfx = ctx.pfx;
    const visible = (p) => role.owner || !p.access?.owner;
    // Hanya nama utama command — alias (mis. .catur untuk .chess) tidak pernah ditampilkan di menu.
    const aliasSet = new Set(registry.plugins.flatMap((p) => p.aliases));
    const seen = new Set();
    const unique = (p) => !aliasSet.has(p.name) && !seen.has(p.name) && seen.add(p.name);
    const categories = new Map(
      [...registry.categories()].map(([cat, list]) => [cat, list.filter(visible).filter(unique)]).filter(([, list]) => list.length),
    );
    const total = [...categories.values()].reduce((n, list) => n + list.length, 0);
    const arg = ctx.argsStr.toLowerCase().trim();

    // "Popular" (hijau, English) = 3 kategori yang paling sering dipakai (statistik command); belum ada data → bawaan.
    const usage = [...categories].map(([cat, list]) => [cat, list.reduce((n, p) => n + (db.stats?.[p.name] ?? 0), 0)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const popular = new Set(usage.length ? usage.slice(0, 3).map(([cat]) => cat) : FALLBACK_POPULAR);
    const features = (n) => tr(`${n} fitur`, n === 1 ? "1 feature" : `${n} features`);
    // Baris pilihan: judul + deskripsi; kanan: total fitur (header) & lencana hijau "Popular" (highlight_label).
    const row = ({ title, description, n, id, hot }) => ({ title, description, header: features(n), id, ...(hot && { highlight_label: "Popular" }) });

    const block = (title, list) => [
      `╭─❮ *${sc(title)}* ❯`,
      ...list.map((p) => `│ ◦ ${pfx}${p.name}`),
      `╰─ ${t("mn.count", { n: list.length })}`,
    ];

    // Top 5 command terpopuler — HANYA di .menu (tanpa argumen), diletakkan di bawah informasi.
    const top = [...categories.values()]
      .flat()
      .map((p) => [p, db.stats?.[p.name] ?? 0])
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topBlock = top.length
      ? [
          `╭─❮ *${sc("Top 5 Populer")}* ❯`,
          ...top.map(([p, n], i) => `│ ${i + 1}. ${pfx}${p.name} · ${n}×`),
          "╰─────────────",
        ]
      : [];

    let lines;
    if (arg === "all") {
      lines = [...categories].flatMap(([cat, list]) => [...block(cat, list), ""]);
    } else if (arg) {
      const list = categories.get(arg);
      if (!list) {
        return ctx.reply(t("mn.noCat", { cat: arg, list: [...categories.keys()].join(", ") }));
      }
      lines = block(arg, list);
    } else {
      lines = [
        `${greeting(config.timezone)}, *${ctx.pushName}* 👋`,
        t("mn.hello", { bot: config.name }),
        "",
        `╭─❮ *${sc(t("mn.info"))}* ❯`,
        `│ ◦ ${sc(t("mn.lLimit"))}   : ${user.limit}`,
        `│ ◦ ${sc(t("mn.lLevel"))}   : ${user.level} · ${rankLabel(user.level)}`,
        `│ ◦ ${sc(t("mn.lUptime"))}  : ${uptime(process.uptime())}`,
        `│ ◦ ${sc(t("mn.lTime"))}   : ${clockTime(config.timezone)}`,
        `│ ◦ ${sc(t("mn.lTotal"))}   : ${t("mn.count", { n: total })}`,
        "╰─────────────",
        "",
        ...topBlock,
      ];
    }

    // "Semua Kategori" tidak di dalam sub-list Kategori, tapi baris ↩ langsung di List Menu.
    const allRow = { title: t("mn.all"), description: tr("Semua command dari semua kategori sekaligus", "Every command from every category at once"), id: `${pfx}menu all` };

    const groups = [
      {
        title: t("mn.mainTitle"),
        label: t("mn.mainLabel"),
        select: true,
        rows: [
          row({ title: t("mn.rMenu"), description: tr("Tampilkan daftar semua command", "Show the full command list"), n: total, id: `${pfx}menu`, hot: true }),
          row({ title: t("mn.rPing"), description: tr("Cek kecepatan respons bot", "Check the bot's response speed"), n: 1, id: `${pfx}ping` }),
          row({ title: t("mn.rProfile"), description: tr("Kartu profil, level & statistikmu", "Your profile card, level & stats"), n: 1, id: `${pfx}profile`, hot: true }),
          row({ title: t("mn.rScript"), description: tr("Source code & repo bot", "Bot source code & repository"), n: 1, id: `${pfx}sc` }),
        ],
      },
      {
        title: t("mn.catTitle"),
        label: t("mn.catLabel"),
        select: true,
        rows: [
          ...[...categories].map(([cat, list]) =>
            row({ title: categoryTitle(cat), description: (CATEGORY_DESC[cat] ?? (() => t("mn.count", { n: list.length })))(), n: list.length, id: `${pfx}menu ${cat}`, hot: popular.has(cat) }),
          ),
        ],
      },
      { rows: [allRow] }, // baris ↩ langsung, tanpa judul
      {
        title: t("mn.supTitle"),
        label: t("mn.supLabel"),
        select: true,
        rows: [
          row({ title: t("mn.rDonate"), description: tr("Dukung server & pengembangan bot", "Support the server & development"), n: 1, id: `${pfx}donate` }),
          row({ title: t("mn.rOwner"), description: tr("Hubungi developer bot", "Contact the bot developer"), n: 1, id: `${pfx}owner` }),
        ],
      },
    ];

    const text = lines.join("\n").trim();

    // .menu <kategori> / .menu all → SATU pesan: kartu link-preview BESAR (richLink) dengan sampul ACAK dari
    // assets/thumbnail/, lalu AUDIO PANJANG (rikka-all.mp3). Library yang mengunggah sampulnya (thumbnail-link).
    // richLink dipakai (bukan externalAdReply) karena kartu link-preview satu-satunya yang tampil di WA biasa;
    // URL ditempel di baris bawah karena WhatsApp cuma menggambar kartu kalau URL ada di badan teks.
    if (arg) {
      const count = arg === "all" ? total : categories.get(arg).length;
      const title = arg === "all" ? t("mn.all").replace(/^✦ \| /, "📋 ") : t("mn.catPreviewTitle", { cat: arg });
      const thumbnail = getPreviewThumbnail(1024);
      const url = `${config.social?.website ?? config.social?.github ?? "https://zavedya.id"}?menu=${Date.now().toString(36)}`;
      const caption = `${title}\n\n${text}`;
      logger.info(`[menu] arg=${arg} thumbnail=${thumbnail ? "ok" : "kosong"}`);
      const quoted = await ctx.quote();
      try {
        await sock.sendMessage(
          ctx.chatId,
          thumbnail
            ? { richLink: { text: caption, url, title, description: t("mn.count", { n: count }), image: thumbnail, large: true } }
            : { text: caption, linkPreview: { "matched-text": url, title, description: t("mn.count", { n: count }) } },
          { quoted },
        );
      } catch (err) {
        logger.warn(`Menu preview failed (${err.message}) — kirim teks biasa`);
        await ctx.reply(caption, { preview: {} });
      }
      let audio;
      try {
        audio = await menuAudio("all");
      } catch (err) {
        logger.warn(`Menu audio wajib (${err.message})`);
        await ctx.reply(`⚠️ Audio menu wajib: taruh *rikka-all.mp3* di folder assets/menu/ — ${err.message}`, { preview: {} });
      }
      if (audio) {
        await sock.sendMessage(ctx.chatId, { audio: audio.buffer, mimetype: audio.mimetype, ptt: false }).catch((err) => logger.warn(`Menu audio failed (${err.message})`));
      }
      return;
    }
    const quoted = await ctx.quote();
    // select → sub-list di dalam List Menu; selain itu → baris ↩ langsung. Semua dibungkus satu tombol.
    const buttons = groups.flatMap((g) =>
      g.select
        ? [{ type: "list", text: g.label ?? g.title, sections: [{ title: g.title, rows: g.rows }] }]
        : g.rows.map((r) => ({ type: "quick", text: r.title, id: r.id })),
    );

    // Header: GIF rikka.mp4 + audio pendek (rikka-short.mp3) — khusus .menu polos.
    const headerVideo = await menuVideo();
    let audio;
    try {
      audio = await menuAudio();
    } catch (err) {
      logger.warn(`Menu audio wajib (${err.message})`);
      await ctx.reply(`⚠️ Audio menu wajib: taruh *rikka-short.mp3* di folder assets/menu/ — ${err.message}`, { preview: {} });
    }
    await sendInteractive(sock, ctx.chatId, {
      text,
      buttons,
      wrap: { text: "リストメニュー", title: "All Menu" },
      mentions: [ctx.senderId],
      quoted,
      ...(headerVideo ? { video: headerVideo } : {}),
    });
    if (audio) {
      await sock.sendMessage(ctx.chatId, { audio: audio.buffer, mimetype: audio.mimetype, ptt: false }, { quoted }).catch((err) => logger.warn(`Menu audio failed (${err.message})`));
    }
  },
});
