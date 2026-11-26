import * as game from "../../lib/rpg/rpg.js";
import { action } from "./_shared.js";

export default action({ name: "Berburu", cost: 10, hp: true, play: game.hunt, meta: { name: "berburu", aliases: ["hunt", "buru"], description: "Berburu monster (10 stamina)", usage: "berburu" } });
