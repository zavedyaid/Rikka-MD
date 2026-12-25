import { definePlugin } from "../../lib/core/plugins.js";
import fs from "node:fs";
import path from "node:path";
import { BACKUP_DIR, findBackup, restoreBackup } from "../../lib/core/backup.js";
import { t } from "../../lib/i18n/i18n.js";

/*
 * Owner only.  .restore <no|nama|latest> yes   (atau reply ke .zip backup)
 */
export default definePlugin({
  name: "restore",
  aliases: ["pulihkan"],
  category: "owner",
  access: { owner: true },
  description: "Restore the database from a backup (local backup or replied .zip)",
  usage: "restore <no|name|latest> yes",
  async run({ ctx }) {
    const p = ctx.pfx;
    const confirmed = /^(yes|y|ya)$/i.test(ctx.args.at(-1) ?? "");
    const ref = ctx.args.filter((a) => !/^(yes|y|ya)$/i.test(a))[0];

    // 1) berkas .zip yang di-reply   2) backup lokal
    let buffer = null, label = null;
    if (!ref && ctx.hasMedia) {
      const media = await ctx.fetchMedia().catch(() => null);
      if (media?.kind === "document" && media.buffer.subarray(0, 2).toString() === "PK") { buffer = media.buffer; label = "replied file"; }
    }
    if (!buffer) {
      const found = findBackup(ref);
      if (!found) return ctx.reply(ref || !ctx.hasMedia ? t("bk.notFound", { p }) : t("bk.help", { p }));
      if (!confirmed) return ctx.reply(t("bk.restoreConfirm", { name: found.name, ref: ref ?? "latest", p }));
      buffer = fs.readFileSync(path.join(BACKUP_DIR, found.name));
      label = found.name;
    } else if (!confirmed) {
      return ctx.reply(t("bk.restoreFromReply", { p }));
    }

    try {
      const r = restoreBackup(buffer);
      await ctx.reply([t("bk.restored", { n: r.restored, safety: r.safety }), ...(r.needsRestart ? [t("bk.restart")] : [])].join("\n"));
    } catch (err) {
      await ctx.reply(t("bk.restoreFail", { err: err.message }));
    }
  },
});
