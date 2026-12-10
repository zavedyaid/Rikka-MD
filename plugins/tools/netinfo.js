import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, rows, sendMedia, clip } from "../../lib/net/zapi.js";

/*
 * Endpoint Tools (jaringan) — https://api.zavedya.id/playground
 *   GET /tools/ip-info      → .netinfo ip <ip|domain>
 *   GET /tools/whois        → .netinfo whois <domain>
 *   GET /tools/http-headers → .netinfo headers <url>
 *   GET /tools/short-url    → .netinfo short <url>
 *   GET /tools/screenshot   → .netinfo screenshot <url> [lebar]
 */
const HELP = (pfx) =>
  [
    "🌐 *Net Info*",
    `• *${pfx}netinfo ip* <8.8.8.8>`,
    `• *${pfx}netinfo whois* <example.com>`,
    `• *${pfx}netinfo headers* <url>`,
    `• *${pfx}netinfo short* <url>`,
    `• *${pfx}netinfo screenshot* <url> [lebar]`,
  ].join("\n");

export default definePlugin({
  name: "netinfo",
  aliases: ["netcheck", "jaring"],
  category: "tools",
  description: "Info IP, whois, header HTTP, short URL, screenshot situs",
  usage: "netinfo <ip|whois|headers|short|screenshot> ...",
  async run({ ctx }) {
    const [sub = "", ...rest] = ctx.args;
    const key = sub.toLowerCase();
    if (!key) return ctx.reply(HELP(ctx.pfx), { preview: {} });

    try {
      switch (key) {
        case "ip": {
          const ip = rest[0];
          if (!ip) throw new Error(`Format: *${ctx.pfx}netinfo ip* 8.8.8.8`);
          const d = await zapi("/tools/ip-info", { ip });
          return ctx.reply([`🌐 *IP Info: ${d.ip}*`, rows([["Negara", d.country], ["Region", d.region], ["Kota", d.city], ["ISP", d.isp], ["Org", d.org], ["ASN", d.asn], ["Timezone", d.timezone], ["Koordinat", d.latitude ? `${d.latitude}, ${d.longitude}` : null]])].join("\n"), { preview: {} });
        }
        case "whois": {
          const domain = rest[0];
          if (!domain) throw new Error(`Format: *${ctx.pfx}netinfo whois* example.com`);
          const d = await zapi("/tools/whois", { domain });
          return ctx.reply([`📇 *WHOIS: ${d.domain}*`, rows([["Registrar", d.registrar], ["Dibuat", d.created], ["Kedaluwarsa", d.expires], ["Diperbarui", d.updated], ["Status", (d.domainStatus ?? []).join(", ")], ["Nameserver", (d.nameservers ?? []).join(", ")]])].join("\n"), { preview: {} });
        }
        case "headers": {
          const url = rest[0];
          if (!url) throw new Error(`Format: *${ctx.pfx}netinfo headers* <url>`);
          const d = await zapi("/tools/http-headers", { url });
          const heads = Object.entries(d.headers ?? {}).slice(0, 15).map(([k, v]) => `• ${k}: ${clip(v, 80)}`).join("\n");
          return ctx.reply([`📡 *${d.statusCode} ${d.statusText}* — ${d.url}`, `⚡ ${d.elapsedMs}ms • ${d.server ?? "-"}`, "", heads].join("\n"), { preview: {} });
        }
        case "short": {
          const url = rest[0];
          if (!url) throw new Error(`Format: *${ctx.pfx}netinfo short* <url>`);
          const d = await zapi("/tools/short-url", { url });
          return ctx.reply(`🔗 *Short URL*\n${d.short}`, { preview: {} });
        }
        case "screenshot": {
          const url = rest[0];
          if (!url) throw new Error(`Format: *${ctx.pfx}netinfo screenshot* <url> [lebar]`);
          const width = Number(rest[1]);
          const d = await zapi("/tools/screenshot", { url, ...(Number.isFinite(width) && { width }) });
          return sendMedia(ctx, d.image, { caption: `📸 *Screenshot*\n${d.url} (${d.width}px)` });
        }
        default:
          return ctx.reply(HELP(ctx.pfx), { preview: {} });
      }
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
