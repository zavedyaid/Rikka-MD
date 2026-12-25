import { muat } from "../../lib/rpg/kalender.js";
import { definePlugin } from "../../lib/core/plugins.js";
import { db } from "../../lib/core/database.js";
import { getRpg } from "../../lib/rpg/rpg.js";
import { fmt } from "./_shared.js";
import { LIBUR, acara, mendatang } from "../../lib/rpg/kalender.js";
import { hariWib } from "../../lib/rpg/tahunbaru.js";

export default definePlugin({
  name: "kalender",
  category: "rpg",
  access: { group: true },
  description: "Libur dan hari peringatan",
  usage: "kalender [libur]",
  async run({ ctx, user }) {
    const r = getRpg(user), p = ctx.pfx;
    await muat();
    const tgl = (t) => new Date(`${t}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
    if (String(ctx.args[0] ?? "").toLowerCase() === "libur") return ctx.reply(["🗓️ *DAFTAR LIBUR*", ...Object.entries(LIBUR).sort().filter(([t]) => t >= hariWib()).map(([t, n]) => `• ${tgl(t)} — ${n}`)].join("\n"));
    return ctx.reply([`📅 *${tgl(hariWib())}*`, acara().length ? `Hari ini: ${acara().join(" · ")} → *${p}peringati*` : "Hari ini tidak ada peringatan.", "", ...mendatang().map(([t, n]) => `• ${tgl(t)} — ${n}`), "", `Semua libur: *${p}kalender libur*`].join("\n"));
  },
});
