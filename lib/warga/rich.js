// Formulir + ujian KTP, KK, paspor, dan SIM dalam satu tampilan rich.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { logger } from "../core/logger.js";
import { sendHtmlApp } from "../messaging/richhtml.js";
import { GOLDAR, STATUS, terbitkanSesi } from "./warga.js";

export const kirimFormulir = async ({ ctx, sock, config }, jenis, { nama, biaya, perintah, gol }) => {
  const file = path.join(config.paths.assets, "games", "dukcapil.html");
  if (!existsSync(file)) return ctx.reply("❌ File formulir tidak ditemukan: assets/games/dukcapil.html");
  const { sid, soal } = terbitkanSesi(jenis, ctx.senderId, gol);
  const cfg = { jenis, sid, soal, nama, biaya: biaya.toLocaleString("id-ID"), kirim: ctx.pfx + perintah, goldar: GOLDAR, status: STATUS };
  const html = readFileSync(file, "utf8").replace("__CFG__", () => JSON.stringify(cfg).replace(/</g, "\\u003c"));
  try {
    ctx.react("🏛️");
    await sendHtmlApp(sock, ctx.chatId, {
      title: `Formulir ${nama}`,
      description: "Isi formulir, jawab soal, lalu salin kodenya",
      html,
      text: `Klik "Lihat perincian" → jawab soal → salin kode → *${ctx.pfx}${perintah} <kode>*\nBiaya: Rp${cfg.biaya} (dipotong saat kode dipakai).`,
      quoted: ctx.raw,
    });
  } catch (err) {
    logger.error(`formulir ${jenis}: ${err.stack ?? err.message}`);
    await ctx.reply(`❌ Gagal membuka formulir: ${err.message}`);
  }
};
