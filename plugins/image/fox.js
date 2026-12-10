import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/fox → .fox
 */
export default simple({ name: "fox", aliases: ["rubah"], path: "/image/fox", label: "Fox", emoji: "🦊", desc: "Gambar rubah acak", caption: () => "🦊 *Random Fox*" });
