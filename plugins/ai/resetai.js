import { definePlugin } from "../../lib/core/plugins.js";

import { autoReply, clearHistory } from "../../lib/ai/autoai.js";

import { t as tl } from "../../lib/i18n/i18n.js";

const reset = definePlugin({
  name: "resetai",
  aliases: ["clearai", "lupakan"],
  category: "ai",
  description: "Hapus ingatan percakapan AutoAI di chat ini",
  async run({ ctx }) {
    clearHistory(ctx.chatId);
    await ctx.reply(tl("ai.autoai.1"));
  },
});

export default reset;
