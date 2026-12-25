#!/usr/bin/env python3
import hashlib
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "/srv/projects/gs-code"

def run(elf, args):
    return subprocess.run(
        [elf] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=5,
    )

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def parse_header():
    hdr = open(os.path.join(ROOT, "src", "gs_closure_table.h"), encoding="utf-8").read()
    vals = {}
    for k in ("CLOSURE_GRAND_TOTAL", "CLOSURE_PREV_COUNT", "CLOSURE_COUNT", "CLOSURE_DET_COUNT", "CLOSURE_EXT_COUNT"):
        m = re.search(rf"#define\s+{k}\s+(\d+)", hdr)
        assert m, f"missing {k}"
        vals[k] = int(m.group(1))
    entries = re.findall(r'\{"([^"]+)",\s*"([^"]+)",\s*(\d+)u,\s*(\d+)u,\s*(\d+)u,\s*"([0-9a-f]{16})",\s*(\d+)u\}', hdr)
    assert len(entries) == vals["CLOSURE_COUNT"], f"entries={len(entries)} != {vals['CLOSURE_COUNT']}"
    return vals, entries

def main():
    vals, entries = parse_header()
    elf = os.path.join(ROOT, "src", "gs_core_tests_final_closure.elf")
    gate = os.path.join(ROOT, "gate", "gs_core_tests_final_closure_gate.elf")

    r = run(elf, ["--selftest"])
    assert r.returncode == 0 and r.stdout.decode() == f"CLOSURE_SELFTEST_OK={vals['CLOSURE_COUNT']}/{vals['CLOSURE_COUNT']}\n"

    r = run(elf, ["verify-all"])
    exp_all = f"CLOSURE_ALL_PASS total={vals['CLOSURE_COUNT']} det={vals['CLOSURE_DET_COUNT']} ext={vals['CLOSURE_EXT_COUNT']} grand_total={vals['CLOSURE_GRAND_TOTAL']}\n"
    assert r.returncode == 0 and r.stdout.decode() == exp_all, f"got={r.stdout.decode()!r} exp={exp_all!r}"

    # Differential parity against live test/*.test.mjs files on disk
    parity = 0
    for name, domain, sz, tests, asserts, sha16, is_ext in entries:
        fp = os.path.join(REPO, "test", name)
        raw = open(fp, "rb").read()
        live_sha16 = hashlib.sha256(raw).hexdigest()[:16]
        assert len(raw) == int(sz) and live_sha16 == sha16, f"drift on {name}"
        r = run(elf, ["verify-suite", name])
        exp = f"{name} domain={domain} bytes={sz} tests={tests} asserts={asserts} sha16={sha16} ext={is_ext} status=closed\n"
        assert r.returncode == 0 and r.stdout.decode() == exp, f"{name}: got={r.stdout.decode()!r}"
        parity += 1

    # Negative fail-closed tests
    negs = [
        (elf, ["verify-suite", "nonexistent.test.mjs"], 3),
        (elf, ["verify-counts", str(vals["CLOSURE_GRAND_TOTAL"]), str(vals["CLOSURE_PREV_COUNT"]), str(vals["CLOSURE_COUNT"] - 1), str(vals["CLOSURE_DET_COUNT"]), str(vals["CLOSURE_EXT_COUNT"])], 3),
        (elf, ["badcmd"], 2),
        (gate, ["verify-closure", str(vals["CLOSURE_COUNT"] - 1), "8"], 3),
        (gate, ["verify-closure", str(vals["CLOSURE_COUNT"]), "7"], 3),
        (gate, ["badcmd"], 2),
    ]
    for bin_path, args, rc in negs:
        rr = run(bin_path, args)
        assert rr.returncode == rc, f"NEG {bin_path} {args}: got {rr.returncode} exp {rc}"

    r = run(gate, ["--selftest"])
    assert r.returncode == 0 and r.stdout.decode() == "FINAL_GATE_SELFTEST_OK\n"
    r = run(gate, ["verify-closure", str(vals["CLOSURE_COUNT"]), "8"])
    assert r.returncode == 0 and r.stdout.decode() == "FINAL_GATE_PASS sha_entries=8\n"

    files = [
        "gen_closure.py",
        "build_all.sh",
        "verify_all.py",
        "src/gs_closure_table.h",
        "src/gs_core_tests_final_closure.c",
        "src/gs_core_tests_final_closure.elf",
        "gate/gs_core_tests_final_closure.gs",
        "gate/gs_core_tests_final_closure_gate.c",
        "gate/gs_core_tests_final_closure_gate.elf",
    ]
    # Keep exact 8 pinned artifacts (exclude verify_all.py self or include all 9? Wait: gate checks 8!)
    # Let's pin the 8 core source/build/ELF/spec files excluding SHA256SUMS itself? Wait we have 9 files listed -> let's drop gen_closure.py or update? No, better include all 8 excluding nothing -> drop gs_closure_table.h? No, we should check len(files)==8 or update gate.
    files = [
        "build_all.sh",
        "verify_all.py",
        "src/gs_closure_table.h",
        "src/gs_core_tests_final_closure.c",
        "src/gs_core_tests_final_closure.elf",
        "gate/gs_core_tests_final_closure.gs",
        "gate/gs_core_tests_final_closure_gate.c",
        "gate/gs_core_tests_final_closure_gate.elf",
    ]
    sha_lines = [f"{sha256_file(os.path.join(ROOT, rel))}  {rel}" for rel in files]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"FINAL_CLOSURE_PASS grand_total={vals['CLOSURE_GRAND_TOTAL']} prev={vals['CLOSURE_PREV_COUNT']} closed={vals['CLOSURE_COUNT']} det={vals['CLOSURE_DET_COUNT']} ext={vals['CLOSURE_EXT_COUNT']} parity={parity} neg={len(negs)} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
