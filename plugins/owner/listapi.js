import { definePlugin } from "../../lib/core/plugins.js";
import { apiList } from "../../lib/net/api.js";
import { db } from "../../lib/core/database.js";

const listapi = definePlugin({
  name: "listapi",
  aliases: ["apis"],
  category: "owner",
  description: "Lihat daftar API terdaftar",
  usage: "listapi",
  access: { owner: true },
  async run({ ctx }) {
    const { default: def, apis } = await apiList();
    const lines = Object.entries(apis).map(([name, url]) => `${name === def ? "★" : "•"} *${name}* → ${url}`);
    await ctx.reply(`📡 *Daftar API* (★ = default)\n\n${lines.join("\n")}\n\nKelola: ${ctx.pfx}addapi / ${ctx.pfx}delapi / ${ctx.pfx}setapi`, { preview: {} });
  },
});

export default listapi;
