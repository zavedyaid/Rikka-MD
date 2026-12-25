import { buildSocial } from "./_social.js";

// GET /downloader/facebookdl  (v1). Endpoint v2 = command .facebookv2
export default buildSocial({
  name: "facebook",
  aliases: ["fb", "fbdl"],
  label: "Facebook",
  emoji: "📘",
  path: "/downloader/facebookdl",
  help: "Contoh: facebook https://www.facebook.com/watch/?v=xxxx",
});
