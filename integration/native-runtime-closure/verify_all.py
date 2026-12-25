#!/usr/bin/env python3
import hashlib
import os
import re
import subprocess
import time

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
    hdr = open(os.path.join(ROOT, "src", "gs_nr_table.h"), encoding="utf-8").read()
    vals = {}
    for k in ("NR_MODULE_COUNT", "NR_TOTAL_BYTES", "NR_DOMAIN_COUNT", "NR_TOTAL_EXPORTS", "NR_TOTAL_IMPORTS"):
        m = re.search(rf"#define\s+{k}\s+(\d+)", hdr)
        assert m, f"missing {k}"
        vals[k] = int(m.group(1))
    entries = re.findall(r'\{"([^"]+)",\s*"([^"]+)",\s*(\d+)u,\s*(\d+)u,\s*(\d+)u,\s*(\d+)u,\s*"([0-9a-f]{16})"\}', hdr)
    assert len(entries) == vals["NR_MODULE_COUNT"]
    return vals, entries

def main():
    vals, entries = parse_header()
    elf = os.path.join(ROOT, "src", "gs_native_runtime_closure.elf")
    gate = os.path.join(ROOT, "gate", "gs_native_runtime_closure_gate.elf")

    r = run(elf, ["--selftest"])
    assert r.returncode == 0 and r.stdout.decode() == f"NR_SELFTEST_OK={vals['NR_MODULE_COUNT']}/{vals['NR_MODULE_COUNT']}\n"

    # Benchmark ELF64 verify-all (median of 5)
    elf_times = []
    for _ in range(5):
        t0 = time.perf_counter()
        r = run(elf, ["verify-all"])
        elf_times.append((time.perf_counter() - t0) * 1000.0)
    elf_times.sort()
    exp_all = f"NR_ALL_PASS modules={vals['NR_MODULE_COUNT']} total_bytes={vals['NR_TOTAL_BYTES']} domains={vals['NR_DOMAIN_COUNT']} exports={vals['NR_TOTAL_EXPORTS']} imports={vals['NR_TOTAL_IMPORTS']}\n"
    assert r.returncode == 0 and r.stdout.decode() == exp_all

    # Differential parity against live src/native-*.mjs files on disk
    parity = 0
    for name, dom, sz, lines, exps, imps, sha16 in entries:
        fp = os.path.join(REPO, "src", name)
        raw = open(fp, "rb").read()
        live_sha16 = hashlib.sha256(raw).hexdigest()[:16]
        assert len(raw) == int(sz) and live_sha16 == sha16, f"drift on {name}"
        r = run(elf, ["verify-module", name])
        exp = f"{name} domain={dom} bytes={sz} lines={lines} exports={exps} imports={imps} sha16={sha16} status=verified\n"
        assert r.returncode == 0 and r.stdout.decode() == exp, f"{name}: got={r.stdout.decode()!r}"
        parity += 1

    # Negative fail-closed tests
    negs = [
        (elf, ["verify-module", "native-nonexistent.mjs"], 3),
        (elf, ["domain-summary", "bogus_domain"], 3),
        (elf, ["verify-counts", str(vals["NR_MODULE_COUNT"] - 1), str(vals["NR_TOTAL_BYTES"])], 3),
        (elf, ["badcmd"], 2),
        (gate, ["verify-gate", str(vals["NR_MODULE_COUNT"] - 1), "8"], 3),
        (gate, ["verify-gate", str(vals["NR_MODULE_COUNT"]), "7"], 3),
        (gate, ["badcmd"], 2),
    ]
    for bin_path, args, rc in negs:
        rr = run(bin_path, args)
        assert rr.returncode == rc, f"NEG {bin_path} {args}: got {rr.returncode} exp {rc}"

    r = run(gate, ["--selftest"])
    assert r.returncode == 0 and r.stdout.decode() == "NR_GATE_SELFTEST_OK\n"
    r = run(gate, ["verify-gate", str(vals["NR_MODULE_COUNT"]), "8"])
    assert r.returncode == 0 and r.stdout.decode() == "NR_GATE_PASS sha_entries=8\n"

    # Measure baseline disk scan latency (Python reading all 296 files + SHA256)
    t0 = time.perf_counter()
    for name, *_ in entries:
        hashlib.sha256(open(os.path.join(REPO, "src", name), "rb").read()).hexdigest()
    disk_ms = (time.perf_counter() - t0) * 1000.0

    files = [
        "build_all.sh",
        "verify_all.py",
        "src/gs_nr_table.h",
        "src/gs_native_runtime_closure.c",
        "src/gs_native_runtime_closure.elf",
        "gate/gs_native_runtime_closure.gs",
        "gate/gs_native_runtime_closure_gate.c",
        "gate/gs_native_runtime_closure_gate.elf",
    ]
    sha_lines = [f"{sha256_file(os.path.join(ROOT, rel))}  {rel}" for rel in files]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"NR_CLOSURE_PASS modules={vals['NR_MODULE_COUNT']} bytes={vals['NR_TOTAL_BYTES']} domains={vals['NR_DOMAIN_COUNT']} exports={vals['NR_TOTAL_EXPORTS']} imports={vals['NR_TOTAL_IMPORTS']} parity={parity} neg={len(negs)} gate_verify=5/5 sha_entries={len(sha_lines)} elf_p50_ms={elf_times[2]:.3f} disk_scan_ms={disk_ms:.3f} speedup={disk_ms / max(elf_times[2], 0.001):.1f}x")

if __name__ == "__main__":
    main()
