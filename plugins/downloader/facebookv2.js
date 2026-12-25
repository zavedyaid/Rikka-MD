import { buildSocial } from "./_social.js";

// GET /downloader/facebookdlv2  (v2). Versi lama (/downloader/facebookdl) = command .facebook
export default buildSocial({
  name: "facebookv2",
  aliases: ["fbv2", "fbdlv2"],
  label: "Facebook v2",
  emoji: "📘",
  path: "/downloader/facebookdlv2",
  help: "Contoh: facebookv2 https://www.facebook.com/watch/?v=xxxx",
});
