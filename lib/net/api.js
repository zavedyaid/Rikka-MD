import { config } from "../core/config.js";
import { t as tl } from "../i18n/i18n.js";

/*
 * Multi-API router — sambungan saja, daftar base URL disimpan di database (settings.apis).
 *   Default   : "zavedya" → https://api.zavedya.id (bawaan, selalu ada)
 *   Kelola    : .addapi <nama> <url> • .delapi <nama> • .setapi <nama> • .listapi  (plugins/owner/api.js)
 *   Pakai     : const data = await api.get("/search/pinterest", { query: "anime" });          → API default
 *               const data = await api.get("/ai/gpt", { prompt }, "custom");                  → API bernama
 *               const z = api.use("custom"); await z.get("/x"); await z.post("/y", { a: 1 }); → objek terikat nama
 * Semua base URL di-share path /v1/... sama seperti sebelumnya; URL boleh mengandung path sendiri.
 *
 * CATATAN: database di-import DINAMIS (bukan statis) untuk memutus circular import
 * lib/api → lib/database → lib/config → … — tanpa ini semua plugin yang import modul ini gagal load.
 */

export const API_BASE = "https://api.zavedya.id"; // base bawaan (kompatibilitas tqto.js dkk.)
export const DEFAULT_API_NAME = "zavedya";
export const DEFAULT_API_URL = API_BASE;
export const API_TIMEOUT = 60_000;

export class ApiError extends Error {
  constructor(message, { status = 0, data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

let dbMod;
const getDb = async () => (dbMod ??= await import("../core/database.js")).db;

/*
 * API per-plugin: plugin bisa mendeklarasikan `api: "nama"` di definePlugin — semua panggilan
 * api.get/api.post (tanpa nama eksplisit) di dalam run() itu otomatis diarahkan ke API tersebut.
 * Diatur dengan AsyncLocalStorage supaya menembus await/api.use tanpa mengubah tanda tangan apa pun.
 */
import { AsyncLocalStorage } from "node:async_hooks";
const pluginApiScope = new AsyncLocalStorage();
export const withPluginApi = (name, fn) => (name ? pluginApiScope.run(String(name).toLowerCase(), fn) : fn());

const resolve = async (name) => {
  const db = await getDb();
  db.settings.apis ??= { [DEFAULT_API_NAME]: API_BASE };
  const key = (name ?? pluginApiScope.getStore() ?? db.settings.defaultApi ?? DEFAULT_API_NAME).toLowerCase();
  const url = db.settings.apis[key];
  if (!url) throw new ApiError(`API "${key}" tidak terdaftar — pakai .addapi ${key} <url> atau .listapi`);
  return { key, base: String(url).replace(/\/+$/, "") };
};

export const apiList = async () => {
  const db = await getDb();
  db.settings.apis ??= { [DEFAULT_API_NAME]: API_BASE };
  return { default: db.settings.defaultApi ?? DEFAULT_API_NAME, apis: { ...db.settings.apis } };
};

const userAgent = () => `${String(config.name).replace(/\s+/g, "")}/${config.version} (+${config.social?.website ?? "https://zavedya.id"})`;

const send = async (method, path, { params = {}, body, name, timeout = API_TIMEOUT } = {}) => {
  const { key, base } = await resolve(name);
  // Base boleh sudah memuat prefix sendiri (mis. https://api.zavedya.id/api → tanpa /v1).
  const root = String(base).replace(/\/+$/, "");
  const prefix = /\/(?:v1|api)$/.test(root) ? "/" : "/v1/";
  const url = new URL(`${root}${prefix}${String(path).replace(/^\/+/, "")}`);
  for (const [key_, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key_, String(value));
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        "User-Agent": userAgent(),
        Accept: "application/json",
        // API key Zavedya (config.json → apiKey). Dikirim sebagai header `apikey`;
        // dibiarkan kosong bila belum diisi supaya API lain tetap jalan.
        ...(config.apiKey && { apikey: String(config.apiKey) }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (err) {
    throw new ApiError(err.name === "TimeoutError" ? tl("lb.api.api.1") : tl("lb.api.api.2", { message: err.message }));
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data || (data.status && data.status !== "success")) {
    throw new ApiError(data?.message ?? data?.error ?? `API error @${key} (HTTP ${res.status})`, { status: res.status, data });
  }
  return data;
};

export const api = {
  get: (path, params, name, timeout) => send("GET", path, { params, name, timeout }),
  post: (path, body, params, name, timeout) => send("POST", path, { body, params, name, timeout }),
  // Objek terikat ke satu API bernama: api.use("custom").get("/x")
  use: (name) => ({
    name,
    get: (path, params, timeout) => send("GET", path, { params, name, timeout }),
    post: (path, body, params, timeout) => send("POST", path, { body, params, name, timeout }),
  }),
};
