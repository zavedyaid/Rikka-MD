import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { redeemGameCode } from "../../lib/games/gamecodes.js";
import { describe, grant, redeemAdminCode } from "../../lib/rpg/redeem.js";
import { tr } from "../../lib/i18n/i18n.js";
import { isKode, klaim } from "../../lib/warga/warga.js";

/*
 * .redeem <kode> — tukar kode jadi hadiah. Satu pintu untuk:
 *   • kode dari game (2048, Dino, Abyss, Catur vs AI) — bentuk: 48~… · dino~… · aby~… · chs~…
 *   • kode hadiah dari admin (.createredeem) — mis. RIKKA-ABCD1234
 */
export default definePlugin({
  name: "redeem",
  aliases: ["klaim", "tukar", "claimcode", "kode"],
  category: "game",
  description: "Redeem a code: game rewards (2048, Dino, Abyss, Chess vs AI) & admin gift codes",
  usage: "redeem <kode>",
  async run({ ctx, user }) {
    const code = ctx.args.join("").trim();
    if (!code) {
      return ctx.reply(tr(
        `🎁 *REDEEM*\nKirim: *${ctx.pfx}redeem <kode>*\n\n• Kode game (2048, Dino, Abyss, Catur vs AI) → salin dari dalam game setelah selesai.\n• Kode hadiah admin → dibagikan admin/event.`,
        `🎁 *REDEEM*\nSend: *${ctx.pfx}redeem <code>*\n\n• Game codes (2048, Dino, Abyss, Chess vs AI) → copy them inside the game when you finish.\n• Admin gift codes → shared by the admin / events.`,
      ));
    }

    // kode Dukcapil (KTP / KK game)
    if (isKode(code)) {
      const res = klaim(user, ctx.senderId, code, ctx.pfx);
      return ctx.reply(res.ok ? `✅ ${res.jenis.toUpperCase()} terbit (-Rp${Number(res.biaya).toLocaleString("id-ID")}). Lihat: *${ctx.pfx}${res.jenis}*` : `❌ ${res.error}`);
    }

    // kode game (diverifikasi ulang di bot)
    if (code.includes("~")) {
      ctx.react?.("⏳");
      const res = await redeemGameCode(user, ctx.senderId, code);
      if (!res) return ctx.reply(tr("❌ Kode tidak dikenali.", "❌ Unrecognized code."));
      if (!res.ok) return ctx.reply(`❌ ${res.error}`);
      const lines = Object.keys(res.rewards).length ? grant(user, res.rewards) : [];
      db.save("users");
      return ctx.reply([`*${res.title}*`, ...res.rows, "", ...(lines.length ? [tr("🎁 *Hadiah*", "🎁 *Rewards*"), ...lines] : [])].join("\n").trim());
    }

    // kode admin
    const res = redeemAdminCode(user, ctx.senderId, code);
    if (!res.ok) return ctx.reply(`❌ ${res.error}`);
    await ctx.reply([tr("🎁 *REDEEM BERHASIL*", "🎁 *REDEEM SUCCESS*"), `*${res.entry.code}*${res.entry.note ? ` — ${res.entry.note}` : ""}`, "", ...res.lines].join("\n"));
  },
});
