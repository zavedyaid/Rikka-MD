import { t as tl } from "../../lib/i18n/i18n.js";
import { definePlugin } from "../../lib/core/plugins.js";
import * as game from "../../lib/rpg/rpg.js";
import { tr } from "../../lib/i18n/i18n.js";
import { openCrates } from "./_shared.js";

const usePotion = async (env, r, id, want) => {
  const { ctx, db } = env, it = game.ITEMS[id], have = game.count(r, id);
  const n = Math.min(Math.max(1, Math.floor(Number(want)) || 1), 20);
  if (have < n) return ctx.reply(tl("rpg.shop.12", { name: it.name, v: have }));
  const { maxHp } = game.statsOf(r);
  game.takeItem(r, id, n);
  if (it.heal) r.hp = Math.min(maxHp, r.hp + it.heal * n);
  if (it.stamina) r.stamina = Math.min(game.STAMINA_MAX, r.stamina + it.stamina * n);
  db.save("users");
  await ctx.reply(tl("rpg.shop.13", { name: it.name, n, hp: r.hp, maxHp, stamina: r.stamina, STAMINA_MAX: game.STAMINA_MAX }));
};

const useGear = async (env, r, id) => {
  const { ctx, db } = env, it = game.ITEMS[id];
  r.equip[it.type] = id;
  db.save("users");
  const st = game.statsOf(r);
  await ctx.reply(tr(`✅ *${it.name}* terpasang.\n🗡️ ATK ${st.atk}  🛡️ DEF ${st.def}`, `✅ *${it.name}* equipped.\n🗡️ ATK ${st.atk}  🛡️ DEF ${st.def}`));
};

export default definePlugin({
  name: "use",
  aliases: ["pakai", "minum", "gunakan"],
  category: "rpg",
  access: { group: true },
  description: "Pakai item dari tas: ramuan, senjata/zirah (dipasang), peti (dibuka)",
  usage: "use <id item> [jumlah]",
  async run(env) {
    const { ctx, user } = env, r = game.getRpg(user);
    const id = game.findItem(ctx.args[0] ?? "");
    if (!id || !game.ITEMS[id]) return ctx.reply(tr(`❓ Item tidak ketemu. Lihat id item di *${ctx.pfx}inv*.\nContoh: *${ctx.pfx}use potionhp 2*`, `❓ Item not found. Check item ids in *${ctx.pfx}inv*.\nExample: *${ctx.pfx}use potionhp 2*`));
    if (game.count(r, id) <= 0) return ctx.reply(tr(`🎒 Kamu tidak punya *${game.ITEMS[id].name}*.`, `🎒 You don't have *${game.ITEMS[id].name}*.`));
    const type = game.ITEMS[id].type;
    if (type === "potion") return usePotion(env, r, id, ctx.args[1]);
    if (type === "weapon" || type === "armor") return useGear(env, r, id);
    if (game.isCrate(id)) return openCrates(env, r, id, ctx.args[1]);
    return ctx.reply(tr(`🚫 *${game.ITEMS[id].name}* tidak bisa dipakai langsung.`, `🚫 *${game.ITEMS[id].name}* can't be used directly.`));
  },
});
