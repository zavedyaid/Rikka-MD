import { buildBoard } from "./_board.js";

// GET /nsfw/e621 → .e621 <tag>
export default buildBoard({ name: "e621", aliases: ["e6"], board: "e621", label: "e621", emoji: "🐾" });
