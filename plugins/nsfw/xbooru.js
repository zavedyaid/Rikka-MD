import { buildBoard } from "./_board.js";

// GET /nsfw/xbooru → .xbooru <tag>
export default buildBoard({ name: "xbooru", aliases: ["xbo"], board: "xbooru", label: "Xbooru" });
