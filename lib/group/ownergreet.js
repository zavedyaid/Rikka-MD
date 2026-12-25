import { config } from "../core/config.js";
import { db } from "../core/database.js";
import { t } from "../i18n/i18n.js";
import { greeting, numberOf, randomInt, sleep } from "../core/utils.js";

/*
 * Bot menyapa saat OWNER chat di grup.
 *   Saklar global : config.json → features.ownerGreet (true/false)
 *   Saklar grup   : .on ownergreet / .off ownergreet  (admin grup)
 *   Jeda per grup : config.json → ownerGreet.cooldownMinutes (bawaan 360 = 6 jam; 0 = sapa setiap pesan owner)
 *   Jeda antar grup: config.json → ownerGreet.globalGapMinutes (bawaan 20) — owner aktif di banyak grup tidak disapa beruntun
 *   Waktu sapaan terakhir disimpan di database/settings.json, jadi restart bot tidak membuat sapaan muncul lagi.
 */
const LINES = 6; // teks di config/lang: og.0 … og.5  ({g} salam, {n} nomor)

const lastGreet = () => (db.settings.ownerGreetAt ??= {}); // "chat|owner" → ms (persisten)

export const greetOwner = async (env) => {
  const { ctx, role, chat } = env;
  if (!ctx.isGroup || !role.owner || ctx.fromMe || ctx.isStatus) return;
  if (config.features?.ownerGreet === false || chat?.ownerGreet === false) return;

  const key = `${ctx.chatId}|${ctx.senderId}`;
  const cooldown = (config.ownerGreet?.cooldownMinutes ?? 360) * 60_000;
  const gap = (config.ownerGreet?.globalGapMinutes ?? 20) * 60_000;
  const log = lastGreet();
  const now = Date.now();
  if (cooldown > 0) {
    if (now - (log[key] ?? 0) < cooldown) return;
    if (gap > 0 && Object.values(log).some((at) => now - at < gap)) return; // baru saja menyapa di grup lain
  }
  log[key] = now;
  for (const k of Object.keys(log)) if (now - log[k] > 7 * 86_400_000) delete log[k]; // rapikan catatan lama
  db.save("settings");

  if (ctx.isCmd) await sleep(1500); // biar balasan command-nya tampil duluan
  const text = t(`og.${randomInt(0, LINES - 1)}`, { n: numberOf(ctx.senderId), g: greeting(config.timezone) });
  await ctx.reply(text, { quoted: true, mentions: [ctx.senderId] });
};
