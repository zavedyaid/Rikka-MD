/*
 * Helper bersama plugin AI Vision (ghibli/actionfigure/editimage/img2video).
 * Gambar bisa dari link (https://…) atau gambar yang di-reply/dikirim bersama command.
 */
export const hint = (ctx, title, usage) =>
  ctx.reply([`🎨 *${title}*`, `Kirim/reply gambar lalu tulis: *${ctx.pfx}${usage}*`, `Boleh juga pakai link: *${ctx.pfx}${usage.split(" ")[0]}* https://link-gambar.jpg`].join("\n"), { preview: {} });
