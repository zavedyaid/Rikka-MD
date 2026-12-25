import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";

export default definePlugin({
  name: "uud",
  aliases: ["hukum"],
  category: "rpg",
  access: { group: true },
  description: "Ringkasan aturan game",
  usage: "uud",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    return ctx.reply([
      "📜 *UNDANG-UNDANG DUNIA RIKKA*",
      "_Aturan game, bukan bunyi UUD 1945._",
      "",
      "1. Belanja kena PPN 11%, penghasilan kena PPh.",
      "2. KK dulu, baru KTP. Rekening dan kerja butuh KTP.",
      "3. SIM minimal 17 tahun. Menikah minimal 19 tahun.",
      "4. Perbuatan ilegal dan perampokan bisa berujung penjara.",
      "5. Yang pernah dipenjara ditolak jadi ASN, polisi, dan TNI.",
      `6. Korban rampok boleh lapor dalam 24 jam: ${p}lapor`,
    ].join("\n"));
  },
});
