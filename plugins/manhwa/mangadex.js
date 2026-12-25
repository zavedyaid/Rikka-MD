import { buildMangadex } from "../manga/_shared.js";

/*
 * Endpoint Manhwa (MangaDex) — https://api.zavedya.id/playground
 *   GET /manhwa/mangadex/search   → .manhwa <judul>
 *   GET /manhwa/mangadex/detail   → .manhwa detail <id>
 *   GET /manhwa/mangadex/chapters → .manhwa chapters <id>
 *   GET /manhwa/mangadex/pages    → .manhwa pages <id-chapter>
 *   GET /manhwa/mangadex/latest   → .manhwa latest
 *   GET /manhwa/mangadex/trending → .manhwa trending
 *   GET /manhwa/mangadex/random   → .manhwa random
 */
export default buildMangadex({
  name: "manhwa",
  aliases: ["webtoon"],
  base: "/manhwa/mangadex",
  label: "Manhwa",
  emoji: "🇰🇷",
  subs: ["search", "detail", "chapters", "pages", "latest", "trending", "random"],
});
