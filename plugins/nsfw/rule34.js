import { buildBoard } from "./_board.js";

// GET /nsfw/rule34 → .rule34 <tag>
export default buildBoard({ name: "rule34", aliases: ["r34"], board: "rule34", label: "Rule 34" });
