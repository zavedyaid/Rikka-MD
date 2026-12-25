import { clip } from "../../lib/net/zapi.js";
import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/meme → .meme [subreddit]
 */
export default simple({
  name: "meme",
  aliases: ["memes"],
  path: "/image/meme",
  label: "Meme",
  emoji: "😂",
  desc: "Meme acak dari Reddit",
  params: (ctx) => (ctx.args[0] ? { subreddit: ctx.args[0] } : {}),
  caption: (d) => [`😂 *${clip(d.title, 90)}*`, `r/${d.subreddit ?? "-"}${d.nsfw ? " • 🔞" : ""}`].join("\n"),
});
