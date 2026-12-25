import { buildSocial } from "./_social.js";

// GET /downloader/tiktokdl  (v1). Endpoint v2 = command .tiktokv2
export default buildSocial({
  name: "tiktok",
  aliases: ["tt", "ttdl"],
  label: "TikTok",
  emoji: "🎵",
  path: "/downloader/tiktokdl",
  help: "Contoh: tiktok https://vm.tiktok.com/xxxx",
});
