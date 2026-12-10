import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/picsum → .picsum [lebar] [tinggi]
 */
export default simple({
  name: "picsum",
  aliases: ["placeholder"],
  path: "/image/picsum",
  label: "Picsum",
  emoji: "🏞️",
  desc: "Foto placeholder acak",
  params: (ctx) => ({ ...(ctx.args[0] && { width: ctx.args[0] }), ...(ctx.args[1] && { height: ctx.args[1] }) }),
  caption: (d) => `🏞️ *Picsum* • ${d.width}x${d.height}`,
});
