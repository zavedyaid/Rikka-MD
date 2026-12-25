#!/usr/bin/env node
/*
 * Ambil RESPON ASLI dari API (bukan contoh @response di kode) untuk setiap endpoint
 * yang terdaftar di katalognya, lalu bandingkan dengan contoh terdokumentasi.
 *
 *   node scripts/fetch-live-responses.mjs [--base http://127.0.0.1:3000] [--only <path>] [--delay 1.6]
 *
 * Output:
 *   docs/api-live-responses.json  → { scannedAt, base, results: [{path,method,request,status,ms,body|error,keys,liveKeys,newKeys,missingKeys}] }
 *
 * Penting: API auto-ban di atas 60 request/menit per IP+UA → satu worker + delay.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = argOf("--base", "http://127.0.0.1:3000");
const ONLY = argOf("--only", null);
const DELAY = Number(argOf("--delay", "1.6"));
const TIMEOUT_MS = Number(argOf("--timeout", "60000"));
const KEY = process.env.ZAVEDYA_KEY || "zav_ierne8";
const UA = process.env.ZAVEDYA_UA || "Zavedya-Audit/1.0 (+https://zavedya.id)";

const catalog = await (await fetch(`${BASE}/api/docs/catalog`, { headers: { "User-Agent": UA, apikey: KEY } })).json();
const list = [];
const walk = (c) => {
  for (const s of c.subcategories ?? []) walk(s);
  for (const e of c.endpoints ?? []) list.push(e);
};
for (const c of catalog.categories ?? []) walk(c);

const OUT = path.join(ROOT, "docs", "api-live-responses.json");
const RETRY_FAILED = args.includes("--retry-failed");
const REPORT_ONLY = args.includes("--report-only");
let previous = null;
let retryIds = null;
if (RETRY_FAILED || REPORT_ONLY) {
  previous = JSON.parse(fs.readFileSync(OUT, "utf8"));
  retryIds = REPORT_ONLY ? new Set() : new Set(previous.results.filter((r) => !r.ok).map((r) => r.id));
  console.log(`${REPORT_ONLY ? "report-only" : "retry-failed"}: ${retryIds.size} endpoint dari ${previous.results.length}`);
}

let targets = ONLY ? list.filter((e) => e.path === ONLY) : list;
if (retryIds) targets = targets.filter((e) => retryIds.has(e.id));
console.log(`katalog: ${list.length} endpoint | diuji: ${targets.length} | base ${BASE}`);

const parseExample = (raw) => {
  try {
    const v = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
};

const keysOf = (v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v) : []);

const results = [];
let done = 0;
for (const e of targets) {
  const body = parseExample(e.requestExample);
  const url = `${BASE}/v1${e.path}`;
  const started = Date.now();
  let rec = { id: e.id, path: e.path, method: e.method ?? "POST", category: e.category, request: body, status: 0, ms: 0 };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "User-Agent": UA, apikey: KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* media / non-json */ }
    rec.status = res.status;
    rec.ct = res.headers.get("content-type");
    rec.bytes = text.length;
    rec.body = json ?? text.slice(0, 600);
    rec.keys = keysOf(json);
    const doc = parseExample(e.responseExample);
    rec.docKeys = Object.keys(doc);
    rec.newKeys = rec.keys.filter((k) => !rec.docKeys.includes(k));
    rec.missingKeys = rec.docKeys.filter((k) => !rec.keys.includes(k));
    rec.ok = res.ok && json?.status !== "error";
  } catch (err) {
    rec.error = err.name === "TimeoutError" ? `timeout ${TIMEOUT_MS}ms` : err.message;
    rec.ok = false;
  }
  rec.ms = Date.now() - started;
  results.push(rec);
  done++;
  if (done % 10 === 0) console.log(`  ${done}/${targets.length} … (${e.path} → ${rec.status || rec.error})`);
  await new Promise((r) => setTimeout(r, DELAY));
}

const merged = previous ? previous.results.map((old) => results.find((r) => r.id === old.id) ?? old) : results;
const out = OUT;
fs.writeFileSync(out, JSON.stringify({ scannedAt: new Date().toISOString(), base: BASE, total: merged.length, results: merged }, null, 2));
const results_ = merged;

const ok = results_.filter((r) => r.ok);
console.log(`\nselesai: ${ok.length}/${results_.length} sukses → ${out}`);
console.log("\nGAGAL:");
for (const r of results_.filter((x) => !x.ok)) console.log(`  ${r.status || "-"} ${r.path} — ${r.error ?? String(r.body).slice(0, 90)}`);
const withNew = results_.filter((r) => r.newKeys?.length);
console.log(`\nRespon ASLI punya key yang TIDAK ada di contoh @response (${withNew.length} endpoint):`);
for (const r of withNew) console.log(`  ${r.path}: +${r.newKeys.join(", ")}${r.missingKeys.length ? ` (-${r.missingKeys.join(", ")})` : ""}`);

/*
 * Ringkasan yang bisa dibaca manusia: satu baris per endpoint dengan key ASLI dari
 * API (bukan contoh di kode) + penanda field yang tidak terdokumentasi.
 */
const byCat = {};
for (const r of results_) (byCat[r.category ?? "?"] ??= []).push(r);
const md = [
  "# Respon ASLI Zavedya API (hasil eksekusi langsung)",
  "",
  `- Diambil: ${new Date().toISOString()} dari \`${BASE}\``,
  `- ${ok.length}/${results_.length} endpoint berhasil; 120-an dieksekusi dengan contoh request resminya.`,
  "- `+` = field yang ADA di respon asli tapi TIDAK ada di contoh `@response` di kode (dokumentasi ketinggalan).",
  "- `-` = field yang ada di contoh tapi tidak muncul di respon asli (contoh basi / bergantung data).",
  "- Data mentah + body tiap endpoint: `docs/api-live-responses.json`. Regenerate: `node scripts/fetch-live-responses.mjs`.",
  "",
];
for (const cat of Object.keys(byCat).sort()) {
  md.push(`## ${cat}`, "", "| Endpoint | Status | Key respon ASLI | Beda dari contoh |", "|---|---|---|---|");
  for (const r of byCat[cat]) {
    const keys = (r.keys ?? []).map((k) => `\`${k}\``).join(", ") || "_(non-JSON / media)_";
    const diff = [r.newKeys?.length ? `+${r.newKeys.join(", ")}` : "", r.missingKeys?.length ? `-${r.missingKeys.join(", ")}` : ""].filter(Boolean).join(" · ") || "—";
    md.push(`| \`${r.path}\` | ${r.ok ? "✅" : `${r.status || "✗"}`} | ${keys} | ${diff} |`);
  }
  md.push("");
}
fs.writeFileSync(path.join(ROOT, "docs", "api-live-summary.md"), md.join("\n") + "\n");
console.log(`ringkasan → docs/api-live-summary.md`);
