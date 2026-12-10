import { definePlugin } from "../../lib/core/plugins.js";
import { zapi } from "../../lib/net/zapi.js";

/*
 * Endpoint AI (Pollinations) — https://api.zavedya.id/playground
 *   POST /ai/pollinations/chat → .aichat <prompt>
 */
export default definePlugin({
  name: "aichat",
  aliases: ["polli", "askai"],
  category: "ai",
  description: "Chat dengan model AI gratis (Pollinations)",
  usage: "aichat <pertanyaan> [model]",
  limit: 1,
  async run({ ctx }) {
    const args = [...ctx.args];
    const last = (args.at(-1) ?? "").toLowerCase();
    const model = ["openai-fast", "openai", "gpt-oss"].includes(last) && args.length > 1 ? args.pop().toLowerCase() : undefined;
    const prompt = args.join(" ") || ctx.quotedText;
    if (!prompt) return ctx.reply(`🤖 *AI Chat*\nContoh: *${ctx.pfx}aichat* apa itu API?`, { preview: {} });

    ctx.react("⏳");
    try {
      const data = await zapi("/ai/pollinations/chat", { prompt, ...(model ? { model } : {}) });
      await ctx.reply(`🤖 *${data.model ?? "AI"}*\n\n${data.response ?? "-"}`, { preview: {} });
      ctx.react("✅");
    } catch (err) {
      ctx.react("❌");
      throw err;
    }
  },
});
