/*
 * lib/thumb.js — bikin thumbnail JPEG untuk link preview.
 * Resize pakai sharp, sisi terpanjang maks 200px, tidak pernah diperbesar.
 * Kalau sharp belum terpasang / gagal, mengembalikan null (pesan tetap terkirim tanpa gambar).
 */

export const THUMB_MAX_SIZE = 200;

let sharpLoader;
const loadSharp = () => {
  sharpLoader ??= import("sharp")
    .then((m) => m.default ?? m)
    .catch(() => null);
  return sharpLoader;
};

/**
 * @param {Buffer} input  gambar mentah (jpg/png/webp)
 * @returns {Promise<{jpegThumbnail: Buffer, thumbnailWidth: number, thumbnailHeight: number} | null>}
 */
export const makeThumb = async (input, max = THUMB_MAX_SIZE) => {
  if (!Buffer.isBuffer(input) || input.length === 0) return null;

  const sharp = await loadSharp();
  if (!sharp) {
    console.warn("[thumb] sharp belum terpasang — jalankan: npm i sharp");
    return null;
  }

  try {
    const { data, info } = await sharp(input)
      .resize(max, max, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 75 })
      .toBuffer({ resolveWithObject: true });

    return { jpegThumbnail: data, thumbnailWidth: info.width, thumbnailHeight: info.height };
  } catch (err) {
    console.error("[thumb] gagal resize:", err.message);
    return null;
  }
};
