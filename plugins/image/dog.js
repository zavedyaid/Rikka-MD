import { simple } from "./_shared.js";

/*
 * Endpoint Image — https://api.zavedya.id/playground
 *   GET /image/dog → .dog
 */
export default simple({ name: "dog", aliases: ["anjing"], path: "/image/dog", label: "Dog", emoji: "🐶", desc: "Gambar anjing acak", caption: (d) => `🐶 *Random Dog* — ${d.breed ?? "-"}` });
