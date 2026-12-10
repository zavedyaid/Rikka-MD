#!/usr/bin/env python3
"""Inventory of every Zavedya API endpoint (from the API source doc-blocks),
plus which ones the WhatsApp bot actually calls."""
import json
import os
import re

API = os.environ.get("ZAVEDYA_API_DIR", "/root/webapi/Zavedya-Api-s-main")
BOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(BOT, "docs")


def doc_block(path):
    src = open(path, encoding="utf-8").read()
    m = re.match(r"\s*/\*\*(.*?)\*/", src, re.S)
    if not m:
        return []
    out = []
    for line in m.group(1).splitlines():
        line = line.strip()
        if line.startswith("*"):
            out.append(line.lstrip("*").strip())
    return out


TAG = re.compile(r"@(\w+)(?:\s+(.*))?$")


def parse(path):
    rec = {"file": os.path.relpath(path, API), "fields": []}
    for line in doc_block(path):
        m = TAG.match(line)
        if not m:
            continue
        tag, val = m.group(1), (m.group(2) or "").strip()
        if tag == "field":
            parts = val.split("|")
            rec["fields"].append({
                "name": parts[0] if parts else "",
                "type": parts[1] if len(parts) > 1 else "",
                "required": len(parts) > 2 and parts[2].strip() == "required",
                "desc": parts[3] if len(parts) > 3 else "",
            })
        elif tag in ("name", "path", "method", "category", "subcategory", "description",
                     "request", "response", "healthcheck", "healthtimeout"):
            rec[tag] = val
    # top-level keys of the documented response
    try:
        rec["responseKeys"] = list(json.loads(rec.get("response", "{}")).keys())
    except Exception:
        rec["responseKeys"] = []
    return rec


records = []
for root, dirs, files in os.walk(os.path.join(API, "endpoints")):
    dirs[:] = [d for d in dirs if not d.startswith(".")]
    for name in sorted(files):
        if not name.endswith(".js") or name.startswith("_"):
            continue
        records.append(parse(os.path.join(root, name)))
records.sort(key=lambda r: (r.get("category", ""), r.get("path", "")))
for r in records:
    if not r.get("category"):
        r["category"] = "Akun (user)"

# ---- paths referenced by the bot (any string literal that looks like an API path) ----
refs = set()
for root, dirs, files in os.walk(BOT):
    dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "tmp", "session", "database", "docs")]
    for name in files:
        if not name.endswith(".js"):
            continue
        src = open(os.path.join(root, name), encoding="utf-8", errors="ignore").read()
        for lit in re.findall(r"""["'`](/[a-z0-9][a-z0-9_\-/]{2,})""", src):
            refs.add(lit.rstrip("/"))
        for lit in re.findall(r"""\$\{[^}]+\}/([a-z0-9_\-/]+)""", src):
            refs.add("/" + lit)


def covered(p):
    if not p:
        return False
    p = p.rstrip("/")
    if p in refs:
        return True
    # a bot ref that is a textual prefix counts too: "/downloader/ytmp4" covers "/downloader/ytmp4v2"
    if any(len(r) >= 8 and p.startswith(r) for r in refs):
        return True
    head = "/" + "/".join(p.strip("/").split("/")[:2])
    return any(r == head or r.startswith(head + "/") or p.startswith(r + "/") for r in refs)


for r in records:
    r["covered"] = covered(r.get("path", ""))

json.dump({"endpoints": records, "botRefs": sorted(refs)},
          open(os.path.join(DOCS, "zavedya-endpoints.json"), "w", encoding="utf-8"),
          indent=2, ensure_ascii=False)

# ---------------- markdown ----------------
lines = ["# Inventaris Endpoint Zavedya API (+ peta command bot)", "",
         f"- Sumber: `{API}/endpoints` — {len(records)} endpoint (file helper `_*.js` tidak dihitung).",
         "- `✅` = sudah dipakai plugin bot, `—` = belum dipetakan.",
         "- Auth: header `apikey` (atau `X-API-Key`/`Bearer`/query) untuk `/v1/*`.", ""]
cats = {}
for r in records:
    cats.setdefault(r.get("category", "?"), []).append(r)
for c in sorted(cats):
    lines += [f"## {c} ({len(cats[c])})", "", "| Bot | Endpoint | Method | Fungsi | Field | Response |", "|---|---|---|---|---|---|"]
    for r in cats[c]:
        fields = ", ".join(f"`{f['name']}`{'' if f['required'] else '?'}" for f in r["fields"]) or "-"
        resp = ", ".join(f"`{k}`" for k in r["responseKeys"]) or "-"
        desc = (r.get("description") or "").replace("|", "/").strip()
        if len(desc) > 130:
            desc = desc[:130].rsplit(" ", 1)[0] + "…"
        lines.append(f"| {'✅' if r['covered'] else '—'} | `{r.get('path','?')}` | {r.get('method','?')} | {desc} | {fields} | {resp} |")
    lines.append("")
open(os.path.join(DOCS, "zavedya-endpoints.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")

print(f"endpoints: {len(records)} | bot refs: {len(refs)} | covered: {sum(1 for r in records if r['covered'])}")
for c in sorted(cats):
    print(f"  {c:12} {len(cats[c]):3}  covered {sum(1 for r in cats[c] if r['covered'])}")
print("\nBELUM dipetakan:")
for r in records:
    if not r["covered"]:
        print(f"  [{r.get('category','?')}] {r.get('path','?')}")
