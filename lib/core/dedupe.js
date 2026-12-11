/*
 * Kunci anti-dobel: satu pesan masuk (key.id) hanya diproses sekali.
 *
 * Kenapa perlu: Baileys bisa mengirim ulang pesan yang sama ke messages.upsert
 * (reconnect / retry receipt / dekripsi ulang), dan kalau itu terjadi satu command
 * bisa jalan dua kali ("ketik 1 malah kerespon 2"). Kuncinya disimpan di disk supaya
 * reconnect atau restart pun tidak memutar ulang command lama; yang tersimpan hanya
 * id pesan terakhir (ring), jadi file tetap kecil.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

const FILE = () => path.join(config.paths.database, "processed-ids.json");
const MAX = 4000;

const load = () => {
  try {
    const data = JSON.parse(fs.readFileSync(FILE(), "utf8"));
    return { ids: Array.isArray(data.ids) ? data.ids : [], set: new Set(data.ids ?? []) };
  } catch {
    return { ids: [], set: new Set() };
  }
};

const state = load();

export const alreadyProcessed = (id) => Boolean(id) && state.set.has(id);

export const markProcessed = (id) => {
  if (!id || state.set.has(id)) return;
  state.set.add(id);
  state.ids.push(id);
  if (state.ids.length > MAX) {
    for (const old of state.ids.splice(0, state.ids.length - MAX)) state.set.delete(old);
  }
  try {
    fs.mkdirSync(path.dirname(FILE()), { recursive: true });
    fs.writeFileSync(FILE(), JSON.stringify({ ids: state.ids }));
  } catch {
    /* disk penuh / izin salah → tetap jalan, hanya kehilangan kunci antar restart */
  }
};
