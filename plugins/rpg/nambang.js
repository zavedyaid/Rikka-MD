import * as game from "../../lib/rpg/rpg.js";
import { action } from "./_shared.js";

export default action({ name: "Menambang", cost: 8, hp: false, play: game.mine, meta: { name: "nambang", aliases: ["mine", "tambang"], description: "Menambang bijih (8 stamina)", usage: "nambang" } });
