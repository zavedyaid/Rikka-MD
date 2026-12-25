import { buildMangadex } from "./_shared.js";

/*
 * Endpoint Manga (MangaDex) — https://api.zavedya.id/playground
 *   GET /manga/mangadex/search   → .mangadex <judul>
 *   GET /manga/mangadex/detail   → .mangadex detail <id>
 *   GET /manga/mangadex/chapters → .mangadex chapters <id>
 *   GET /manga/mangadex/pages    → .mangadex pages <id-chapter>
 *   GET /manga/mangadex/latest   → .mangadex latest
 *   GET /manga/mangadex/trending → .mangadex trending
 *   GET /manga/mangadex/random   → .mangadex random
 *   GET /manga/mangadex/genres   → .mangadex genres [genre]
 *   GET /manga/mangadex/tags     → .mangadex tags
 * Nama command = nama sumber (seperti .otakudesu); `.manga` tetap jalan sebagai alias.
 */
export default buildMangadex({
  name: "mangadex",
  aliases: ["md", "manga"],
  base: "/manga/mangadex",
  label: "Manga",
  emoji: "📖",
  subs: ["search", "detail", "chapters", "pages", "latest", "trending", "random", "genres", "tags"],
});
