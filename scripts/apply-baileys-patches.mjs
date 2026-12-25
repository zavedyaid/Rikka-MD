#!/usr/bin/env node
/*
 * "Baileys versi custom" — patch idempotent untuk @zavedyaid/baileys.
 *
 * 1) STATUS GRUP (groupStatusMessageV2): stanza harus membawa node
 *      <meta is_group_status="true" origin="group_status"/>
 *    relayMessage sudah menempelkan `is_group_status` sendiri, tapi TIDAK `origin`.
 *    Tanpa `origin` server WhatsApp menolak kiriman (status stub 420) sehingga `.swgc` "gabisa".
 *
 * 2) SHIM baileys-voip: paket `baileys-voip` mengimpor `readTcToken` dan
 *    `issueTcTokenIfNeeded` dari 'baileys'. Keduanya ada di upstream 7.2.4, tidak ada di
 *    fork ini. Ditambahkan di sini supaya `.playcall` (voice call) bisa jalan.
 *
 * Dijalankan otomatis lewat `postinstall` supaya tetap ter-apply tiap `npm install`.
 * Jalankan manual kapan saja:  node scripts/apply-baileys-patches.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nm = path.join(root, "node_modules");

// Fork terpasang dua kali: sebagai @zavedyaid/baileys dan sebagai `baileys`
// (alias yang dipakai baileys-voip lewat peer dependency-nya).
const PACKAGES = [
  path.join(nm, "@zavedyaid", "baileys"),
  path.join(nm, "baileys"),
].filter((dir) => fs.existsSync(path.join(dir, "src", "index.js")));

if (!PACKAGES.length) {
  console.warn("[baileys-patch] @zavedyaid/baileys tidak ada — lewati (package belum terpasang?).");
  process.exit(0);
}

const patchGroupStatus = (dir) => {
  const file = path.join(dir, "src", "Socket", "messages-send.js");
  if (!fs.existsSync(file)) return;
  let src = fs.readFileSync(file, "utf8");
  if (src.includes("metaAttrs.origin = 'group_status'")) return;
  const needle = /(if \(isGroupStatus\) \{\s*\n\s*metaAttrs\.is_group_status = 'true';\s*\n)/;
  if (!needle.test(src)) {
    console.error(`[baileys-patch] pola is_group_status tidak ditemukan di ${path.relative(root, file)} — dilewati.`);
    return;
  }
  src = src.replace(needle, "$1                    metaAttrs.origin = 'group_status';\n");
  fs.writeFileSync(file, src);
  console.log(`[baileys-patch] OK — origin=group_status ditambahkan (${path.relative(root, file)}).`);
};

const TC_SHIM = `
/* ── shim untuk baileys-voip ────────────────────────────────────────────────
 * baileys-voip mengimpor readTcToken & issueTcTokenIfNeeded dari 'baileys'
 * (ada di upstream 7.2.4, tidak ada di fork ini). Ditambahkan oleh
 * scripts/apply-baileys-patches.mjs; jangan diedit manual.
 */
export async function readTcToken(sock, jid, logger) {
    try {
        const { lidMapping } = sock.signalRepository;
        const storageJid = await resolveTcTokenJid(jidNormalizedUser(jid), lidMapping.getLIDForPN.bind(lidMapping));
        const { [storageJid]: entry } = await sock.authState.keys.get('tctoken', [storageJid]);
        if (entry?.token?.length && !isTcTokenExpired(entry.timestamp)) {
            return entry.token;
        }
    }
    catch (err) {
        logger?.debug?.({ err, jid }, 'failed to read tctoken');
    }
}
export async function issueTcTokenIfNeeded(sock, jid, logger) {
    try {
        const userJid = jidNormalizedUser(jid);
        if (!isRegularUser(userJid))
            return;
        const { keys } = sock.authState;
        const { lidMapping } = sock.signalRepository;
        const getLIDForPN = lidMapping.getLIDForPN.bind(lidMapping);
        const storageJid = await resolveTcTokenJid(userJid, getLIDForPN);
        const { [storageJid]: entry } = await keys.get('tctoken', [storageJid]);
        if (!shouldSendNewTcToken(entry?.senderTimestamp))
            return;
        const issueTimestamp = Math.floor(Date.now() / 1000);
        const issueJid = await resolveIssuanceJid(userJid, sock.serverProps?.lidTrustedTokenIssueToLid, getLIDForPN, lidMapping.getPNForLID?.bind(lidMapping));
        const result = await sock.issuePrivacyTokens([issueJid], issueTimestamp);
        await storeTcTokensFromIqResult({ result, fallbackJid: storageJid, keys, getLIDForPN });
        await keys.set({ tctoken: { [storageJid]: { ...entry, token: Buffer.alloc(0), senderTimestamp: issueTimestamp } } });
    }
    catch (err) {
        logger?.debug?.({ err }, 'tctoken issuance failed');
    }
}
`;

const patchVoipShim = (dir) => {
  const tcFile = path.join(dir, "src", "Utils", "tc-token-utils.js");
  const indexFile = path.join(dir, "src", "Utils", "index.js");
  if (!fs.existsSync(tcFile) || !fs.existsSync(indexFile)) return;

  let tc = fs.readFileSync(tcFile, "utf8");
  if (!tc.includes("export async function readTcToken(")) {
    fs.writeFileSync(tcFile, tc.trimEnd() + "\n" + TC_SHIM);
    console.log(`[baileys-patch] OK — readTcToken + issueTcTokenIfNeeded ditambahkan (${path.relative(root, tcFile)}).`);
  }

  let idx = fs.readFileSync(indexFile, "utf8");
  if (!idx.includes("tc-token-utils.js")) {
    fs.writeFileSync(indexFile, idx.trimEnd() + "\nexport * from './tc-token-utils.js';\n");
    console.log(`[baileys-patch] OK — Utils/index.js mengekspor tc-token-utils (${path.relative(root, indexFile)}).`);
  }
};

for (const dir of PACKAGES) {
  patchGroupStatus(dir);
  patchVoipShim(dir);
}
console.log("[baileys-patch] selesai.");
