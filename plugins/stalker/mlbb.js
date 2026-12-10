import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, nf, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Stalker — https://api.zavedya.id/playground
 *   POST /stalker/mlbb → .mlbb <id> <zone>  (profil + stats + poster card PNG, 1 endpoint)
 *
 * Satu panggilan ke /stalker/mlbb sudah membawa profil + stats + poster,
 * jadi teks dijadikan caption posternya (pola yang sama seperti .freefire).
 */
const RANK_ID = { 301: "Bronze", 302: "Silver", 303: "Gold", 304: "Platinum", 305: "Diamond", 306: "Heroic", 307: "Elite Heroic", 308: "Master", 309: "Grandmaster" };

// Poster punya timeout jauh lebih panjang: katalog skin bisa dingin (~2-4 menit)
// lalu di-cache 24 jam. Batas default bot (60s) terlalu pendek untuk call pertama.
const POSTER_TIMEOUT = 180_000;

export default definePlugin({
  name: "mlbb",
  aliases: ["ml", "mlstalk"],
  category: "stalker",
  description: "Cek profil Mobile Legends dari ID + zone (beserta poster card)",
  usage: "mlbb <id> <zone> [wm <watermark>]",
  limit: 1,
  async run({ ctx }) {
    const [id, zone, ...rest] = ctx.args;
    if (!id || !zone) {
      return ctx.reply(`🛡️ *MLBB Stalk*\nFormat: *${ctx.pfx}mlbb* <id> <zone> [wm <teks>]\nLihat id & zone di profil game.`, { preview: {} });
    }
    // Watermark opsional: ".mlbb 1234 2201 wm Namamu"
    const wmAt = rest.findIndex((a) => /^(wm|-wm|watermark)$/i.test(a));
    const watermark = wmAt >= 0 ? rest.slice(wmAt + 1).join(" ").trim() : "";

    ctx.react("🔍");
    try {
      const d = await zapi("/stalker/mlbb", { id, zone, ...(watermark ? { watermark } : {}) }, undefined, POSTER_TIMEOUT);
      const list = Array.isArray(d.skins?.list) ? d.skins.list : [];
      const trial = list.filter((s) => s?.isTrial).length;
      const permanent = list.length ? list.length - trial : d.skins?.owned;
      const collection = d.profile?.collection?.tier?.fullNameId ?? d.profile?.collection?.tier?.fullName;
      const text = [
        `🛡️ *${d.profile?.name ?? id}*`,
        rows([
          ["Role ID", d.roleId],
          ["Zone", d.zoneId],
          ["Level", d.profile?.level],
          ["Rank", d.profile?.rank?.fullName ?? RANK_ID[d.profile?.rank?.level] ?? d.profile?.rank?.level ?? d.rankPoints],
          ["Total Match", d.stats?.totalMatches ? nf(d.stats.totalMatches) : null],
          ["Win Rate", d.stats?.winRate != null ? `${d.stats.winRate}%` : null],
          ["MVP", d.stats?.mvp ? nf(d.stats.mvp) : null],
          ["Hero", d.profile?.heroCount ? nf(d.profile.heroCount) : null],
          ["Skin", permanent ? `${nf(permanent)}${trial ? ` (+${trial} trial)` : ""}` : null],
          ["Koleksi", collection && d.profile?.collection?.points ? `${collection} · ${nf(d.profile.collection.points)} pts` : collection],
          ["Likes", d.profile?.likes ? nf(d.profile.likes) : null],
        ]),
        d.errors && Object.keys(d.errors).length ? `\n⚠️ Sebagian data gagal: ${Object.values(d.errors).join(", ")}` : null,
      ].filter(Boolean).join("\n");

      const poster = d.poster?.image;
      if (poster) {
        await sendMedia(ctx, poster, { caption: text, fileName: `mlbb-${d.roleId ?? id}.jpg` });
      } else {
        await ctx.reply(text, { preview: {} });
      }
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
