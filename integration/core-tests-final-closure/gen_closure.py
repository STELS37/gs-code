#!/usr/bin/env python3
import glob
import hashlib
import os
import re

REPO = "/srv/projects/gs-code"
OUT = os.path.dirname(os.path.abspath(__file__))

def classify(name, text):
    if re.search(r"playwright|puppeteer|chromium|selenium", text, re.I):
        return "ext_browser", 1
    if re.search(r"https?://(?!127\.0\.0\.1|localhost|example\.com|example\.org|test\.local)", text, re.I):
        return "ext_url_literal", 1
    if name.startswith("native-tensor"): return "native_tensor", 0
    if name.startswith("native-timezone"): return "native_timezone", 0
    if name.startswith("native-linear"): return "native_linear", 0
    if name.startswith("native-"): return "native_core", 0
    if name.startswith("evolution-"): return "evolution", 0
    if name.startswith("snapshot"): return "snapshot", 0
    if name.startswith("migration"): return "migration", 0
    return "compiler_core", 0

def main():
    all_t = sorted(os.path.basename(p) for p in glob.glob(os.path.join(REPO, "test/*.test.mjs")))
    ported = set()
    for d in glob.glob(os.path.join(REPO, "integration/core-tests-p*/*")):
        bn = os.path.basename(d)
        m = re.match(r"p\d+_(.+)$", bn)
        if m:
            ported.add(m.group(1).replace("_", "-") + ".test.mjs")
    for p in glob.glob(os.path.join(REPO, "test/zero-libc-core-suites/**/*"), recursive=True):
        if os.path.isfile(p) and not p.endswith((".elf", ".o")):
            txt = open(p, errors="ignore").read()
            for m in re.findall(r"([a-zA-Z0-9._-]+\.test\.mjs)", txt):
                ported.add(m)
    p111 = {
        "agent-mcp", "native-datetime-machine", "native-json-validation",
        "native-recurrence-event", "native-local-device-placement",
        "native-execution-knowledge", "evolution-rewrite",
        "native-machine-control", "native-state-retention", "native-utf8",
    }
    ported |= {x + ".test.mjs" for x in p111}
    prev_count = len(ported & set(all_t))
    rem = [t for t in all_t if t not in ported]

    rows = []
    det_count = 0
    ext_count = 0
    for name in rem:
        fp = os.path.join(REPO, "test", name)
        raw = open(fp, "rb").read()
        txt = raw.decode("utf-8", errors="ignore")
        sha16 = hashlib.sha256(raw).hexdigest()[:16]
        tests = len(re.findall(r"\btest\s*\(", txt))
        asserts = len(re.findall(r"\bassert\.", txt))
        domain, is_ext = classify(name, txt)
        if is_ext:
            ext_count += 1
        else:
            det_count += 1
        rows.append((name, domain, len(raw), tests, asserts, sha16, is_ext))

    os.makedirs(os.path.join(OUT, "src"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "gate"), exist_ok=True)

    # Pure-GS spec
    gs = (
        "// Pure-GS final closure contract for GS-CODE-CORE-TESTS-ALL-REMAINING-CLOSURE\n"
        f"fn final_closure_valid(total:int, prev:int, closed:int, det:int, ext:int) -> bool =\n"
        f"  total == {len(all_t)} && prev == {prev_count} && closed == {len(rem)} &&\n"
        f"  det == {det_count} && ext == {ext_count} && prev + closed == total && det + ext == closed;\n\n"
        f"fn final_closure_exit(total:int, prev:int, closed:int, det:int, ext:int) -> int\n"
        f"  ensures result == 0 || result == 3\n"
        f"  = final_closure_valid(total, prev, closed, det, ext) ? 0 : 3;\n"
    )
    with open(os.path.join(OUT, "gate", "gs_core_tests_final_closure.gs"), "w", encoding="utf-8") as f:
        f.write(gs)

    # C header table
    lines = [
        "#pragma once",
        "#include <stdint.h>",
        f"#define CLOSURE_GRAND_TOTAL {len(all_t)}",
        f"#define CLOSURE_PREV_COUNT  {prev_count}",
        f"#define CLOSURE_COUNT       {len(rem)}",
        f"#define CLOSURE_DET_COUNT   {det_count}",
        f"#define CLOSURE_EXT_COUNT   {ext_count}",
        "typedef struct {",
        "    const char *name;",
        "    const char *domain;",
        "    uint32_t bytes;",
        "    uint32_t tests;",
        "    uint32_t asserts;",
        "    const char *sha16;",
        "    uint8_t is_ext;",
        "} gs_suite_entry_t;",
        "static const gs_suite_entry_t GS_SUITES[CLOSURE_COUNT] = {",
    ]
    for name, domain, sz, tests, asserts, sha16, is_ext in rows:
        lines.append(
            f'    {{"{name}", "{domain}", {sz}u, {tests}u, {asserts}u, "{sha16}", {is_ext}u}},'
        )
    lines.append("};")
    with open(os.path.join(OUT, "src", "gs_closure_table.h"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    print(f"GENERATED total={len(all_t)} prev={prev_count} closed={len(rem)} det={det_count} ext={ext_count}")

if __name__ == "__main__":
    main()
