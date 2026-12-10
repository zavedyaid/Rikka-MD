import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/neko → .neko
 */
export default simple({ name: "neko", aliases: ["kucinganime"], path: "/image/neko", label: "Neko", emoji: "🐾", desc: "Gambar neko anime acak", caption: () => "🐾 *Random Neko*" });
