import yts from "yt-search";
import { config } from "../core/config.js";

/*
 * Download audio YouTube — rantai fallback:
 *   Instance Cobalt publik (config.cobaltInstances, dipakai bergantian)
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

export const ytAudio = async (url) => {
  const meta = await metaOf(url);
  const tunnel = await cobalt(url);
  return shape(meta, tunnel);
};
