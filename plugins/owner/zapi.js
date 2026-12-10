import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows, nf } from "../../lib/net/zapi.js";

/*
 * Endpoint User (akun Zavedya API) — https://api.zavedya.id/playground
 *   GET  /user/profile → .zapi profile        (pakai API key bot di config → apiKey)
 *   POST /user/apikey  → .zapi apikey [regenerate|view]
 *   POST /user/register→ .zapi register <email> <password> [nama]
 *   POST /user/login   → .zapi login <email> <password>
 *   POST /user/redeem  → .zapi redeem <kode>
 * Khusus owner — mengelola akun API (kuota harian, plan, key).
 */
const quota = (q) => (q ? `${nf(q.used)}/${nf(q.limit)} (sisa ${nf(q.remaining)})` : "-");

export default definePlugin({
  name: "zapi",
  aliases: ["zaccount", "akunapi"],
  category: "owner",
  description: "Kelola akun Zavedya API (profil, quota, key, redeem)",
  usage: "zapi <profile|apikey|register|login|redeem> ...",
  access: { owner: true },
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    if (!key) {
      return ctx.reply(
        [
          "🔑 *Zavedya API Account*",
          `• *${ctx.pfx}zapi profile* — profil + sisa kuota`,
          `• *${ctx.pfx}zapi apikey* [regenerate]`,
          `• *${ctx.pfx}zapi register* <email> <password> [nama]`,
          `• *${ctx.pfx}zapi login* <email> <password>`,
          `• *${ctx.pfx}zapi redeem* <kode>`,
        ].join("\n"),
        { preview: {} },
      );
    }

    try {
      switch (key) {
        case "profile": {
          const d = await zapi("/user/profile", {});
          const u = d.user ?? {};
          return ctx.reply([`👤 *${u.name ?? "-"}* (${u.email ?? "-"})`, rows([["Plan", u.planName ?? u.plan], ["Quota hari ini", quota(u.quota)], ["Total request", nf(u.requests)], ["Key", u.apiKey], ["Regenerasi sisa", u.regenerationsLeft], ["Dibuat", u.createdAt ? new Date(u.createdAt).toLocaleString("id-ID") : null], ["Terakhir dipakai", u.lastUsedAt ? new Date(u.lastUsedAt).toLocaleString("id-ID") : null], ["Diblokir", u.blocked ? "ya" : "tidak"]])].join("\n"), { preview: {} });
        }
        case "apikey": {
          const action = /^(regen|regenerate|reset)$/i.test(rest[0] ?? "") ? "regenerate" : "view";
          const d = await zapi("/user/apikey", { action });
          return ctx.reply(`🔑 *API Key* (${d.action})\n\`${d.apiKey}\`${action === "regenerate" ? "\n\n⚠️ Update *config.json → apiKey* dengan key baru ini." : ""}`, { preview: {} });
        }
        case "register": {
          const [email, password, ...name] = rest;
          if (!email || !password) throw new Error(`Format: *${ctx.pfx}zapi register* <email> <password> [nama]`);
          const d = await zapi("/user/register", { email, password, ...(name.length && { name: name.join(" ") }) });
          return ctx.reply([`✅ *${d.message}*`, rows([["Email", d.user?.email], ["Plan", d.user?.planName ?? d.user?.plan], ["Quota", quota(d.user?.quota)], ["API Key", d.apiKey]])].join("\n"), { preview: {} });
        }
        case "login": {
          const [email, password] = rest;
          if (!email || !password) throw new Error(`Format: *${ctx.pfx}zapi login* <email> <password>`);
          const d = await zapi("/user/login", { email, password });
          return ctx.reply([`✅ *${d.message}*`, rows([["Email", d.user?.email], ["Plan", d.user?.planName ?? d.user?.plan], ["Quota", quota(d.user?.quota)], ["API Key", d.apiKey]])].join("\n"), { preview: {} });
        }
        case "redeem": {
          const code = rest[0];
          if (!code) throw new Error(`Format: *${ctx.pfx}zapi redeem* ZAV-XXXX-XXXX`);
          const d = await zapi("/user/redeem", { code });
          return ctx.reply([`🎁 *${d.message}*`, rows([["Tipe", d.type], ["Plan", d.grant?.plan], ["Limit baru", d.grant?.limit ? nf(d.grant.limit) : null], ["Sisa pakai", d.remainingUses], ["Quota", quota(d.user?.quota)]])].join("\n"), { preview: {} });
        }
        default:
          return ctx.reply(`❌ Subcommand *${key}* tidak dikenal. Lihat *${ctx.pfx}zapi*.`, { preview: {} });
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
