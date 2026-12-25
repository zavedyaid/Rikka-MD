// Jalankan dari root bot:  node fix-imports.mjs   (tambah --dry untuk simulasi)
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dry = process.argv.includes("--dry");
const libDir = path.join(root, "lib");

// peta nama file -> path baru di dalam lib/
const idx = {};
(function index(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    e.isDirectory() ? index(p) : (idx[e.name] ??= []).push(p);
  }
})(libDir);

// modul yang sudah dilebur ke file lain
const alias = {
  "tr.js": "i18n/i18n.js",
  "preview.js": "messaging/linkpreview.js",
};

let changed = 0, files = 0, unresolved = [];
const re = /((?:from\s+|import\s*\(\s*|import\s+)["'])(\.{1,2}\/(?:\.\.\/)*lib\/)([^"'/]+\.js)(["'])/g;

function fix(file) {
  const src = fs.readFileSync(file, "utf8");
  const out = src.replace(re, (m, pre, _lib, name, post) => {
    let target;
    if (alias[name]) target = path.join(libDir, alias[name]);
    else if (idx[name]?.length === 1) target = idx[name][0];
    else { unresolved.push(`${path.relative(root, file)} -> ${name}`); return m; }
    let rel = path.relative(path.dirname(file), target).split(path.sep).join("/");
    if (!rel.startsWith(".")) rel = "./" + rel;
    changed++;
    return pre + rel + post;
  });
  if (out !== src) { files++; if (!dry) fs.writeFileSync(file, out); }
}

(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (["node_modules", ".git", "session", "database"].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|cjs)$/.test(e.name) && !p.startsWith(libDir)) fix(p);
  }
})(root);

console.log(`${dry ? "[DRY] " : ""}${changed} import diperbaiki di ${files} file`);
if (unresolved.length) console.log("Tidak terselesaikan:\n" + unresolved.join("\n"));
