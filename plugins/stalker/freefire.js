import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia, nf, rows } from "../../lib/net/zapi.js";

/*
 * Endpoint Stalker — https://api.zavedya.id/playground
 *   GET /stalker/freefire → .freefire <id>  (Profil Free Fire + kartu gambar)
 */
export default definePlugin({
  name: "freefire",
  aliases: ["ff", "ffstalk"],
  category: "stalker",
  description: "Cek profil Free Fire dari ID",
  usage: "freefire <id>",
  limit: 1,
  async run({ ctx }) {
    const id = ctx.args[0];
    if (!id || !/^\d{5,}$/.test(id)) return ctx.reply(`🎮 *Free Fire Stalk*\nFormat: *${ctx.pfx}freefire* <id> (UID numerik)`, { preview: {} });

    ctx.react("🔍");
    try {
      const d = await zapi("/stalker/freefire", { id });
      const text = [
        `🎮 *${d.nickname ?? d.accountId}*`,
        rows([
          ["UID", d.accountId],
          ["Region", d.region],
          ["Level", d.level],
          ["Prime", d.primeLevel],
          ["Likes", d.likes ? nf(d.likes) : null],
          ["BR Rank", d.brRank ? `${d.brRank.id} (${d.brRank.points ?? 0} pts)` : null],
          ["Credit", d.creditScore],
          ["Clan", d.clan?.name ? `${d.clan.name} (${d.clan.memberCount ?? "?"}/${d.clan.capacity ?? "?"})` : null],
          ["Signature", d.social?.signature],
          ["Dibuat", d.createdAt ? new Date(d.createdAt * 1000).toLocaleDateString("id-ID") : null],
          ["Login terakhir", d.lastLoginAt ? new Date(d.lastLoginAt * 1000).toLocaleDateString("id-ID") : null],
        ]),
      ].filter(Boolean).join("\n");
      await sendMedia(ctx, d.card?.image ?? d.images?.head, { caption: text });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
