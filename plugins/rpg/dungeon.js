import * as game from "../../lib/rpg/rpg.js";
import { action } from "./_shared.js";

export default action({ name: "Dungeon", cost: 30, hp: true, minLevel: 5, play: game.dungeon, meta: { name: "dungeon", aliases: ["dg", "ekspedisi"], description: "Dungeon 3 musuh + boss (30 stamina, Lv 5+)", usage: "dungeon" } });
