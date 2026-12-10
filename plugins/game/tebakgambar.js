import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { config } from "../../lib/core/config.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { sendLinkPreview } from "../../lib/messaging/linkpreview.js";
import { randomQuestion, totalLevels, normalize, masked, puzzleStore } from "../../lib/games/tebakgambar.js";
import { fmt, tr } from "../../lib/i18n/i18n.js";
import { numberOf, gainExp, randomInt, bufferThumbnail } from "../../lib/core/utils.js";

/*
 * Tebak Gambar — game tebak soal resmi aplikasi com.tebakgambar.
 * Soal + gambar ditarik dari lib/games/tebakgambar.js (scraper ZIP resmi).
 *
 * Alur:  .tebakgambar [level]  → bot kirim gambar, pemain mengetik jawaban di chat
 *        jawaban benar        → Gold + XP untuk penebak pertama
 *        hint / nyerah        → petunjuk huruf / buka jawaban
 *        waktu habis (90 dtk) → jawaban dibuka otomatis
 */

const ROUND_MS = 90_000;
const REWARD = [150, 400]; // rentang Gold per jawaban benar
const XP = 30;
const PREVIEW_PX = 1200; // lebar maks sampul kartu link-preview (tidak diperbesar bila gambar lebih kecil)

const findLevel = (args, total) => {
  const n = parseInt(args[0], 10);
  return Number.isInteger(n) && n >= 1 && n <= total ? n : null;
};

const keyOf = (answer) => normalize(answer);
const tag = (jid) => `@${numberOf(jid)}`;

// Akhiri ronde + umumkan. reward: Gold untuk pemenang (0 = tidak ada).
const end = async (game, text, { winner = null, reward = 0, mentions = [] } = {}) => {
  puzzleStore.remove(game);
  if (winner && reward > 0) {
    const user = db.user(winner, game.starterName);
    const r = getRpg(user);
    r.gold += reward;
    gainExp(user, XP);
    db.save("users");
    text += tr(`\n🎁 +${fmt(reward)} Gold · +${XP} XP`, `\n🎁 +${fmt(reward)} Gold · +${XP} XP`);
  }
  await game.sock.sendMessage(game.chat, { text, mentions }).catch(() => {});
};

export default definePlugin({
  name: "tebakgambar",
  aliases: ["tg", "tgambar", "tebak"],
  category: "game",
  access: { group: true },
  description: "Game tebak gambar dari soal resmi Tebak Gambar (257 level)",
  usage: "tebakgambar [level] · ketik jawaban di chat · hint / nyerah",
  ownHelp: true,
  async run(env) {
    const { ctx } = env;
    const chat = ctx.chatId;

    if (puzzleStore.get(chat)) {
      return ctx.reply(tr("🧩 Masih ada soal yang belum dijawab — selesaikan dulu (*hint* / *nyerah*).", "🧩 There's a puzzle still open — finish it first (*hint* / *surrender*)."));
    }

    ctx.typing?.();
    ctx.react?.("🧩");

    const total = await totalLevels();
    const level = findLevel(ctx.args, total);
    let q;
    try {
      q = await randomQuestion(level);
    } catch (err) {
      return ctx.reply(tr(`❌ Gagal mengambil soal: ${err.message}`, `❌ Failed to fetch a puzzle: ${err.message}`));
    }

    // Header + instruksi CUKUP di kartu pratinjau (title/description) — tidak diulang di badan pesan.
    // Badan pesan hanya baris waktu/petunjuk.
    const title = tr(`🧩 TEBAK GAMBAR — Level ${q.level} · No ${q.number}${q.isBoss ? " 👑 BOSS" : ""}`, `🧩 GUESS THE PICTURE — Level ${q.level} · No ${q.number}${q.isBoss ? " 👑 BOSS" : ""}`);
    const description = tr("Apa jawaban dari gambar ini? Ketik langsung di chat.", "What does this picture say? Type your guess in the chat.");
    const body = tr(`⏱️ ${ROUND_MS / 1000} detik · 💡 ketik *hint* untuk petunjuk · 🏳️ *nyerah* untuk membuka jawaban`, `⏱️ ${ROUND_MS / 1000}s · 💡 type *hint* for a clue · 🏳️ *surrender* to reveal`);
    const caption = `${title}\n${description}\n\n${body}`; // dipakai hanya oleh cadangan gambar + caption

    // Kartu link-preview BESAR lewat `richLink` — sama seperti `.profile` (cardPayload gaya "preview").
    // Library mengunggah sampul sebagai thumbnail-link + mengukur dimensinya (large) → penerima mengunduh
    // sampul penuh, bukan kotak kecil. Library juga menempelkan URL ke teks (WA hanya menggambar kartu
    // kalau URL ada di badan pesan), jadi di sini TIDAK perlu URL manual.
    const image = bufferThumbnail(q.image, PREVIEW_PX);
    const url = `${config.social?.website ?? config.social?.github ?? "https://zavedya.id"}?tg=${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    let sent = null;
    try {
      sent = await env.sock.sendMessage(chat, {
        richLink: { text: body, url, title, description, image, large: true },
      });
    } catch {
      // Cadangan: relay link-preview biasa, terakhir gambar + caption.
      try {
        sent = await sendLinkPreview(env.sock, chat, { url, image: q.image, title, description, text: caption, thumbSize: PREVIEW_PX, appendUrl: true });
      } catch {
        sent = await ctx.reply(q.image, { caption, quoted: false, channel: false, type: "image", mimetype: "image/png" }).catch(() => null);
      }
    }
    if (!sent?.key) return;

    const game = {
      chat,
      sock: env.sock,
      answer: q.answer,
      key: keyOf(q.answer),
      level: q.level,
      number: q.number,
      starter: ctx.senderId,
      starterName: ctx.pushName,
      msgKey: sent.key,
      hint: 0,
      until: Date.now() + ROUND_MS,
      timer: null,
    };
    game.timer = setTimeout(() => {
      if (puzzleStore.get(chat) === game) {
        void end(game, tr(`⌛ *Waktu habis!*\nJawaban: *${game.answer}* (Level ${game.level} · No ${game.number})`, `⌛ *Time's up!*\nAnswer: *${game.answer}* (Level ${game.level} · No ${game.number})`));
      }
    }, ROUND_MS);
    game.timer.unref?.();
    puzzleStore.set(game);
  },

  async passive(env) {
    const { ctx } = env;
    if (ctx.fromMe || ctx.isCmd || !ctx.text) return false;

    const game = puzzleStore.get(ctx.chatId);
    if (!game) return false;

    if (game.until <= Date.now()) {
      await end(game, tr(`⌛ *Waktu habis!*\nJawaban: *${game.answer}*`, `⌛ *Time's up!*\nAnswer: *${game.answer}*`));
      return false;
    }

    const w = ctx.text.trim().toLowerCase().replace(/[.!?]+$/g, "");

    if (/^(nyerah|menyerah|skip|gaktau|gatau|give up|surrender)$/.test(w)) {
      await end(game, tr(`🏳️ *Menyerah.* Jawabannya: *${game.answer}* (Level ${game.level} · No ${game.number})`, `🏳️ *Surrendered.* The answer: *${game.answer}* (Level ${game.level} · No ${game.number})`));
      return true;
    }

    if (/^(hint|petunjuk|clue|bantuan|help)$/.test(w)) {
      game.hint++;
      const clues = [
        tr(`💡 Petunjuk: ${game.answer.replace(/\s+/g, "").length} huruf`, `💡 Clue: ${game.answer.replace(/\s+/g, "").length} letters`),
        tr(`💡 Petunjuk: ${masked(game.answer)}`, `💡 Clue: ${masked(game.answer)}`),
        tr(`💡 Petunjuk: diawali *${game.answer[0].toUpperCase()}*`, `💡 Clue: starts with *${game.answer[0].toUpperCase()}*`),
      ];
      await ctx.reply(clues[Math.min(game.hint, clues.length) - 1], { quoted: false });
      return true;
    }

    if (keyOf(ctx.text).length >= 3 && keyOf(ctx.text) === game.key) {
      ctx.react?.("✅");
      await end(
        game,
        tr(
          `✅ *BENAR!* ${tag(ctx.senderId)}\nJawaban: *${game.answer}* (Level ${game.level} · No ${game.number})`,
          `✅ *CORRECT!* ${tag(ctx.senderId)}\nAnswer: *${game.answer}* (Level ${game.level} · No ${game.number})`,
        ),
        { winner: ctx.senderId, reward: randomInt(REWARD[0], REWARD[1]), mentions: [ctx.senderId] },
      );
      return true;
    }

    return false;
  },
});
