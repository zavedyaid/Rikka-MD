import { buildSocial } from "./_social.js";

// GET /downloader/aio — deteksi platform otomatis (TikTok, Instagram, Facebook, Twitter/X, YouTube…).
export default buildSocial({
  name: "aio",
  aliases: ["download", "dl"],
  label: "All-in-One",
  emoji: "📥",
  path: "/downloader/aio",
  help: "Tempel link apa saja (TikTok, IG, FB, X, YouTube) — platform dideteksi otomatis.",
});
