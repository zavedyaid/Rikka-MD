import { buildBoard } from "./_board.js";

// GET /nsfw/danbooru → .danbooru <tag>
export default buildBoard({ name: "danbooru", aliases: ["dan"], board: "danbooru", label: "Danbooru" });
