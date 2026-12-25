import { buildBoard } from "./_board.js";

// GET /nsfw/konachan → .konachan <tag>
export default buildBoard({ name: "konachan", aliases: ["kona"], board: "konachan", label: "Konachan" });
