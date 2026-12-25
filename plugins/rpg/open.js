import { groups } from "../../lib/group/groups.js";
import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { tr } from "../../lib/i18n/i18n.js";
import { openCrates, owned, ownedLine } from "./_shared.js";

/*
 * .open <peti> [jumlah|all]    → buka peti dari tas (maks 10 sekali buka).
 *   • .open tanpa argumen: admin grup → buka grup (fungsi lama .open/.buka, tetap jalan) · pemain biasa → buka peti
 *     yang dimiliki (kalau cuma punya satu jenis) / daftar peti.
 */
export default definePlugin({
  name: "open",
  aliases: ["buka"],
  category: "rpg",
  ownHelp: true,
  access: { group: true },
  description: "Buka peti dari tas · admin grup: .open tanpa argumen = buka grup",
  usage: "open <petikayu|petiemas|petidiamond> [jumlah|all]",
  async run(env) {
    const { ctx, user, sock, role } = env, p = ctx.pfx, r = game.getRpg(user);
    const [a, b] = ctx.args;
    const id = a ? game.findItem(a) : null;

    // `.open <id peti>` / `.buka <id peti>` hanya membuka PETI. Jangan pernah membuka grup
    // karena kata pertama kebetulan bukan peti (dulu `.open foto` membuka grup).
    if (id && game.isCrate(id)) return openCrates(env, r, id, b);
    if (a) {
      return ctx.reply(tr(
        `📦 *${a}* bukan peti. Peti kamu: ${ownedLine(r)}\nCara: *${p}open <petikayu|petiemas|petidiamond> [jumlah|all]*`,
        `📦 *${a}* is not a crate. Your crates: ${ownedLine(r)}\nUsage: *${p}open <petikayu|petiemas|petidiamond> [amount|all]*`,
      ));
    }

    // .open tanpa argumen oleh admin grup → fungsi lama: buka grup (semua anggota bisa chat)
    if (!a && ctx.isGroup) {
      const { isAdmin, isBotAdmin } = await env.group();
      if (isAdmin || role.owner) {
        if (!isBotAdmin) return ctx.reply(tr("⚠️ Jadikan bot admin dulu supaya bisa membuka grup.", "⚠️ Make the bot an admin first so it can open the group."));
        groups.silence(ctx.chatId);
        await sock.groupSettingUpdate(ctx.chatId, "not_announcement");
        return ctx.reply(tl("grp.info.1"));
      }
    }

    const mine = owned(r);
    const countArg = /^(\d+|all|semua)$/i.test(a ?? "");
    if ((!a || countArg) && mine.length === 1) return openCrates(env, r, mine[0], /^semua$/i.test(a) ? "all" : a);
    if (!mine.length) return ctx.reply(tr(`📦 Kamu tidak punya peti.\nDapatkan dari *${p}daily*, *${p}weekly*, menang catur, atau petualangan.`, `📦 You have no crates.\nGet them from *${p}daily*, *${p}weekly*, chess wins or adventures.`));
    return ctx.reply(tr(`📦 *BUKA PETI*\nPeti kamu: ${ownedLine(r)}\n\nCara: *${p}open <id peti> [jumlah|all]*\nContoh: *${p}open ${mine[0]} 3*`, `📦 *OPEN CRATE*\nYour crates: ${ownedLine(r)}\n\nUsage: *${p}open <crate id> [amount|all]*\nExample: *${p}open ${mine[0]} 3*`));
  },
});
