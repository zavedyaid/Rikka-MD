import { buildSocial } from "./_social.js";

// GET /downloader/igdl  (v1). Endpoint v2 = command .instagramv2
export default buildSocial({
  name: "instagram",
  aliases: ["ig", "igdl"],
  label: "Instagram",
  emoji: "📸",
  path: "/downloader/igdl",
  help: "Contoh: instagram https://www.instagram.com/reel/xxxx",
});
