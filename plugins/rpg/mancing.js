import * as game from "../../lib/rpg/rpg.js";
import { action } from "./_shared.js";

export default action({ name: "Memancing", cost: 6, hp: false, play: game.fish, meta: { name: "mancing", aliases: ["fish", "pancing"], description: "Memancing ikan (6 stamina)", usage: "mancing" } });
