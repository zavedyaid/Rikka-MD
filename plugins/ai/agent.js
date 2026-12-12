import { definePlugin } from "../../lib/core/plugins.js";
import { agentSession, closeAgent, openAgent } from "../../lib/ai/agent.js";

const ON = ["on", "aktif", "aktifkan", "start", "mulai", "masuk"];
const OFF = ["off", "mati", "matikan", "nonaktif", "stop", "keluar", "batal"];

export default definePlugin({
  name: "agent",
  aliases: ["agen"],
  category: "ai",
  description: "Mode agent AutoAI — owner memberi tugas, agent menjalankannya lewat perintah bot",
  usage: "agent on | off | status",
  access: { owner: true },
  async run({ ctx }) {
    const arg = String(ctx.args[0] ?? "").toLowerCase();

    if (ON.includes(arg)) {
      openAgent(ctx.chatId);
      return ctx.reply("🤖 *Agent aktif.* Kirim tugasnya. Ketik *agent off* untuk keluar.", { preview: {} });
    }
    if (OFF.includes(arg)) {
      closeAgent(ctx.chatId);
      return ctx.reply("🤖 Agent dimatikan.", { preview: {} });
    }

    const active = Boolean(agentSession(ctx.chatId));
    return ctx.reply(`🤖 *Mode agent*: ${active ? "AKTIF" : "nonaktif"}\n\nPakai: *${ctx.pfx}agent on* | *${ctx.pfx}agent off*`, { preview: {} });
  },
});
