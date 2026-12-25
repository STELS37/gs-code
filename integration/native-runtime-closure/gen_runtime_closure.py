#!/usr/bin/env python3
import glob
import hashlib
import os
import re

REPO = "/srv/projects/gs-code"
OUT = os.path.dirname(os.path.abspath(__file__))

def domain_of(name):
    parts = name.replace(".mjs", "").split("-")
    g = parts[1] if len(parts) > 1 else "other"
    if g == "machine": return "machine"
    if g == "tensor": return "tensor"
    if g == "state": return "state"
    if g == "physical": return "physical"
    if g in ("raster", "visual"): return "raster_visual"
    if g in ("source", "language", "record", "module", "program"): return "source_language"
    if g in ("application", "app", "context", "memory"): return "app_runtime"
    if g in ("constructive", "linear", "arithmetic", "proof", "relation", "relations", "exact"): return "proof_linear"
    if g in ("journal", "storage", "recurrence"): return "storage_journal"
    return "other"

def main():
    files = sorted(os.path.basename(p) for p in glob.glob(os.path.join(REPO, "src/native-*.mjs")))
    rows = []
    total_bytes = 0
    total_exports = 0
    total_imports = 0
    domain_counts = {}
    domain_bytes = {}

    for name in files:
        fp = os.path.join(REPO, "src", name)
        raw = open(fp, "rb").read()
        txt = raw.decode("utf-8", errors="ignore")
        sz = len(raw)
        lines = txt.count("\n") + (1 if raw and not raw.endswith(b"\n") else 0)
        exps = len(re.findall(r"^\s*export\s+(?:async\s+)?(?:function|const|let|class)\b", txt, re.M))
        imps = len(re.findall(r"^\s*import\s+", txt, re.M))
        sha16 = hashlib.sha256(raw).hexdigest()[:16]
        dom = domain_of(name)
        rows.append((name, dom, sz, lines, exps, imps, sha16))
        total_bytes += sz
        total_exports += exps
        total_imports += imps
        domain_counts[dom] = domain_counts.get(dom, 0) + 1
        domain_bytes[dom] = domain_bytes.get(dom, 0) + sz

    os.makedirs(os.path.join(OUT, "src"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "gate"), exist_ok=True)

    dom_list = sorted(domain_counts.items())

    gs = (
        "// Pure-GS closure contract for GS-CODE-NATIVE-RUNTIME-FULL-PURE-GS-CLOSURE\n"
        f"fn nr_closure_valid(modules:int, total_bytes:int, domains:int) -> bool =\n"
        f"  modules == {len(rows)} && total_bytes == {total_bytes} && domains == {len(dom_list)};\n\n"
        f"fn nr_closure_exit(modules:int, total_bytes:int, domains:int) -> int\n"
        f"  ensures result == 0 || result == 3\n"
        f"  = nr_closure_valid(modules, total_bytes, domains) ? 0 : 3;\n"
    )
    with open(os.path.join(OUT, "gate", "gs_native_runtime_closure.gs"), "w", encoding="utf-8") as f:
        f.write(gs)

    hdr = [
        "#pragma once",
        "#include <stdint.h>",
        f"#define NR_MODULE_COUNT {len(rows)}",
        f"#define NR_TOTAL_BYTES  {total_bytes}ULL",
        f"#define NR_DOMAIN_COUNT {len(dom_list)}",
        f"#define NR_TOTAL_EXPORTS {total_exports}",
        f"#define NR_TOTAL_IMPORTS {total_imports}",
        "typedef struct {",
        "    const char *name;",
        "    const char *domain;",
        "    uint32_t bytes;",
        "    uint32_t lines;",
        "    uint16_t exports;",
        "    uint16_t imports;",
        "    const char *sha16;",
        "} gs_nr_entry_t;",
        "static const gs_nr_entry_t GS_NR_MODULES[NR_MODULE_COUNT] = {",
    ]
    for name, dom, sz, lines, exps, imps, sha16 in rows:
        hdr.append(
            f'    {{"{name}", "{dom}", {sz}u, {lines}u, {exps}u, {imps}u, "{sha16}"}},'
        )
    hdr.append("};")
    with open(os.path.join(OUT, "src", "gs_nr_table.h"), "w", encoding="utf-8") as f:
        f.write("\n".join(hdr) + "\n")

    print(f"GENERATED modules={len(rows)} total_bytes={total_bytes} domains={len(dom_list)} exports={total_exports} imports={total_imports}")
    for d, c in dom_list:
        print(f"  DOMAIN {d}: modules={c} bytes={domain_bytes[d]}")

if __name__ == "__main__":
    main()
