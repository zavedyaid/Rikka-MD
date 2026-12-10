import { buildSocial } from "./_social.js";

// GET /downloader/tiktokdlv2  (v2). Versi lama (/downloader/tiktokdl) = command .tiktok
export default buildSocial({
  name: "tiktokv2",
  aliases: ["ttv2", "ttdlv2"],
  label: "TikTok v2",
  emoji: "🎵",
  path: "/downloader/tiktokdlv2",
  help: "Contoh: tiktokv2 https://vm.tiktok.com/xxxx",
});
