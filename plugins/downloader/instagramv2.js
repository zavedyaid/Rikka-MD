import { buildSocial } from "./_social.js";

// GET /downloader/igdlv2  (v2). Versi lama (/downloader/igdl) = command .instagram
export default buildSocial({
  name: "instagramv2",
  aliases: ["igv2", "igdlv2"],
  label: "Instagram v2",
  emoji: "📸",
  path: "/downloader/igdlv2",
  help: "Contoh: instagramv2 https://www.instagram.com/reel/xxxx",
});
