import { buildBoard } from "./_board.js";

// GET /nsfw/yandere → .yandere <tag>
export default buildBoard({ name: "yandere", aliases: ["yand"], board: "yandere", label: "Yande.re" });
