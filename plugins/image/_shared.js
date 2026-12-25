import { definePlugin } from "../../lib/core/plugins.js";
import { zapi, sendMedia } from "../../lib/net/zapi.js";

/*
 * Pembangun plugin gambar sederhana — dipakai plugins/image/{cat,dog,fox,neko,meme,picsum}.js.
 * Satu endpoint satu gambar acak: GET /image/<name> → .<name>
 */
export const simple = ({ name, aliases, path, label, emoji, desc, params = () => ({}), caption = () => "" }) =>
  definePlugin({
    name,
    aliases,
    category: "image",
    description: desc,
    usage: `${name}${name === "meme" || name === "picsum" ? " [opsi]" : ""}`,
    async run({ ctx }) {
      ctx.react("🖼️");
      try {
        const data = await zapi(path, params(ctx));
        await sendMedia(ctx, data.url, { caption: caption(data) });
        ctx.react("✅");
      } catch (err) {
        ctx.react("❌");
        throw err;
      }
    },
  });
