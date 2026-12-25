import yts from "yt-search";
import { zapi } from "./zapi.js";

/*
 * Download audio YouTube lewat Zavedya API (api.zavedya.id) saja.
 * Urutan endpoint: v1 (ytdl-core, langsung ke googlevideo) dulu karena cepat dan
 * stabil; v2 (Invidious) hanya cadangan. Tidak ada sumber lain di luar API.
 * Hasil: { title, author, duration, thumbnail, downloads: [{ audioOnly: true, format: "mp3", url }] }
 */
export const videoIdOf = (url) =>
  String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;

const metaOf = async (url) => {
  const id = videoIdOf(url);
  if (!id) return {};
  try { return (await yts({ videoId: id })) ?? {}; } catch { return {}; }
};

// Satu endpoint API → bentuk hasil yang seragam.
// v1: { title, thumbnail, downloadUrl, downloads:[{ format:"MP3", url }] }
// v2: { title, thumbnail, downloads:[{ format:"MP3", url }] } (durasi/uploader tidak selalu ada)
const viaApi = async (url, path) => {
  const d = await zapi(path, { url });
  const list = d.downloads ?? [];
  const audio = list.find((x) => x.audioOnly) ?? list.find((x) => /mp3/i.test(x.format ?? "")) ?? list[0] ?? { url: d.downloadUrl };
  if (!audio?.url) throw new Error("Zavedya API: link audio tidak ditemukan");
  const meta = await metaOf(url);
  const secs = Number(meta.seconds) || Number(d.duration) || 0;
  return {
    title: meta.title ?? d.title,
    author: meta.author?.name ?? d.uploader?.fullName ?? d.uploader?.name ?? d.author,
    duration: secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : (d.durationLabel ?? meta.duration),
    thumbnail: meta.image ?? meta.thumbnail ?? d.thumbnail ?? d.thumbnails?.[0],
    downloads: [{ audioOnly: true, format: "mp3", url: audio.url }],
  };
};

export const ytAudio = async (url) => {
  try {
    return await viaApi(url, "/downloader/ytmp3");
  } catch (first) {
    try {
      return await viaApi(url, "/downloader/ytmp3v2");
    } catch {
      throw first; // pesan error v1 lebih informatif
    }
  }
};
