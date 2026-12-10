#!/usr/bin/env node
/*
 * "Baileys versi custom" — patch idempotent untuk @rexxhayanasi/elaina-baileys.
 *
 * Kenapa perlu patch? Untuk kirim STATUS GRUP (groupStatusMessageV2), stanza harus membawa node
 *   <meta is_group_status="true" origin="group_status"/>
 * relayMessage sudah menempelkan `is_group_status` sendiri, tapi TIDAK `origin`. Tanpa `origin`
 * server WhatsApp menolak kiriman (status stub 420) sehingga `.swgc` "gabisa". Ini satu-satunya
 * baris yang diubah; dijalankan otomatis lewat `postinstall` supaya tetap ter-apply tiap `npm install`.
 *
 * Jalankan manual kapan saja:  node scripts/apply-baileys-patches.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(
  root,
  "node_modules",
  "@rexxhayanasi",
  "elaina-baileys",
  "src",
  "Socket",
  "messages-send.js",
);

if (!fs.existsSync(file)) {
  console.warn(`[baileys-patch] ${path.relative(root, file)} tidak ada — lewati (package belum terpasang?).`);
  process.exit(0);
}

let src = fs.readFileSync(file, "utf8");

if (src.includes("metaAttrs.origin = 'group_status'")) {
  console.log("[baileys-patch] sudah ter-patch, tidak ada perubahan.");
  process.exit(0);
}

// Tambahkan `origin: 'group_status'` ke meta group-status di dalam relayMessage.
const needle = /(if \(isGroupStatus\) \{\s*\n\s*metaAttrs\.is_group_status = 'true';\s*\n)/;
if (!needle.test(src)) {
  console.error("[baileys-patch] pola `is_group_status` tidak ditemukan — versi library berubah, patch dilewati.");
  process.exit(1);
}

src = src.replace(needle, "$1                    metaAttrs.origin = 'group_status';\n");
fs.writeFileSync(file, src);
console.log("[baileys-patch] OK — menambahkan origin=group_status ke meta status grup.");
