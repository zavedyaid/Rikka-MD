import { buildSocial } from "./_social.js";

// GET /downloader/twitterdl  (v1). Endpoint v2 = command .twitterv2
export default buildSocial({
  name: "twitter",
  aliases: ["twt", "x", "twdl"],
  label: "Twitter / X",
  emoji: "🐦",
  path: "/downloader/twitterdl",
  help: "Contoh: twitter https://x.com/user/status/xxxx",
});
