import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/cat → .cat
 */
export default simple({ name: "cat", aliases: ["kucing"], path: "/image/cat", label: "Cat", emoji: "🐱", desc: "Gambar kucing acak", caption: (d) => `🐱 *Random Cat* • ${d.width}x${d.height}` });
