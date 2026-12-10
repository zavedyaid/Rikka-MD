import { buildSocial } from "./_social.js";

// GET /downloader/twitterdlv2  (v2). Versi lama (/downloader/twitterdl) = command .twitter
export default buildSocial({
  name: "twitterv2",
  aliases: ["twtv2", "xv2", "twdlv2"],
  label: "Twitter / X v2",
  emoji: "🐦",
  path: "/downloader/twitterdlv2",
  help: "Contoh: twitterv2 https://x.com/user/status/xxxx",
});
