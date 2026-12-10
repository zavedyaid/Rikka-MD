import yts from "yt-search";
import { config } from "../core/config.js";
import { zapi } from "./zapi.js";

/*
 * Download audio YouTube — sumber utama Zavedya API, cadangan instance Cobalt publik.
 * Alasan urutan: instance Cobalt publik kini hampir semuanya mati / minta auth
 * (dwnld.nichind.dev pun membalas content.no_valid_content karena backend
 * YouTube-nya error semua), sedangkan api.zavedya.id milik sendiri dan jalan.
 * Hasil: { title, author, duration, thumbnail, downloads: [{ audioOnly: true, format: "mp3", url }] }
 */
const COBALT_INSTANCES = [
  "https://dwnld.nichind.dev",
];

export const videoIdOf = (url) =>
  String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/)?.[1] ?? null;

const cobalt = async (url) => {
  const list = Array.isArray(config.cobaltInstances) && config.cobaltInstances.length ? config.cobaltInstances : COBALT_INSTANCES;
  const errors = [];
  for (const base of list) {
    try {
      const res = await fetch(`${base.replace(/\/+$/, "")}/`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ url, downloadMode: "audio" }),
        signal: AbortSignal.timeout(60_000),
      });
      const j = await res.json().catch(() => null);
      if ((j?.status === "tunnel" || j?.status === "redirect") && j.url) return j.url;
      errors.push(j?.error?.code ?? res.status);
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(`Cobalt: ${errors.join(", ")}`);
};

const metaOf = async (url) => {
  const id = videoIdOf(url);
  if (!id) return {};
  try { return (await yts({ videoId: id })) ?? {}; } catch { return {}; }
};

const shape = (meta, audioUrl) => {
  const dur = meta.seconds || meta.duration;
  return {
    title: meta.title,
    author: meta.author?.name,
    duration: Number.isFinite(dur) && dur ? `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, "0")}` : meta.duration,
    thumbnail: meta.image ?? meta.thumbnail,
    downloads: [{ audioOnly: true, format: "mp3", url: audioUrl }],
  };
};

// Zavedya API: POST /downloader/ytmp3v2 → { title, thumbnail, downloads:[{ format:"MP3", url }] }.
// Field durasi/uploader TIDAK selalu ada di respons, jadi metadata diambil dari yt-search
// (metaOf) dan hanya URL audio yang dipakai dari API.
const viaApi = async (url) => {
  const d = await zapi("/downloader/ytmp3v2", { url });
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
  // Zavedya API dulu; kalau gagal (mis. video >45 menit di API) baru coba Cobalt.
  try {
    return await viaApi(url);
  } catch (apiErr) {
    try {
      return shape(await metaOf(url), await cobalt(url));
    } catch {
      throw apiErr; // pesan error API lebih informatif daripada "Cobalt: …"
    }
  }
};
