import { definePlugin } from "../../lib/core/plugins.js";
import { autoReply } from "../../lib/ai/autoai.js";

export default definePlugin({
  name: "autoai",
  aliases: ["ai"],
  category: "ai",
  description: "AutoAI — Rikka membalas chat otomatis (chat pribadi / saat di-mention di grup)",
  passive(env) {
    autoReply(env).catch(() => {});
  },
});
