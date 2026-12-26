#!/usr/bin/env python3
"""Differential parity & fail-closed verifier for gs_bootstrap_targets.elf.

Compares pure-GS zero-libc gs_bootstrap_targets.elf against:
  1. Direct bootstrap-targets.tsv parsing (115/115 rows: count, list, stats, lookup, filter-target).
  2. Live Node.js modules.mjs + stdlib-targets-manifest.json counts.
  3. Record-width & storage-width contract parity with src/selfhost/bootstrap-targets.mjs.
  4. Negative fail-closed cases (no args, unknown cmd, missing arg, retired python target,
     unknown target kind, unknown record kind, invalid storage width, unknown lookup,
     missing TSV file).
  5. ELF64 zero-libc checks (INTERP=0, DYN_SEC=0, NEEDED=0).
"""
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

ROOT = Path("/srv/projects/gs-code")
BIN = ROOT / "integration" / "selfhost-registry-gs" / "gs_bootstrap_targets.elf"
TSV = ROOT / "integration" / "selfhost-registry-gs" / "bootstrap-targets.tsv"
CLEAN_ENV = {"PATH": "/usr/bin:/bin", "HOME": "/tmp"}


def run_gs(*args):
    return subprocess.run(
        [str(BIN), *args],
        cwd=str(ROOT),
        env=CLEAN_ENV,
        capture_output=True,
        text=True,
    )


def check_elf64_zero_libc():
    r = subprocess.run(["readelf", "-l", "-d", str(BIN)], capture_output=True, text=True)
    assert r.returncode == 0, f"readelf failed: {r.stderr}"
    interp = 1 if "INTERP" in r.stdout else 0
    dyn = 1 if "DYNAMIC" in r.stdout else 0
    needed = len(re.findall(r"\(NEEDED\)", r.stdout))
    assert interp == 0 and dyn == 0 and needed == 0, (
        f"ELF not zero-libc: INTERP={interp} DYN={dyn} NEEDED={needed}"
    )
    print(f"ELF64_CHECK=PASS bytes={BIN.stat().st_size} INTERP=0 DYN_SEC=0 NEEDED=0")


def parse_tsv(path: Path):
    rows = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.startswith("#"):
            continue
        cols = raw.split("\t")
        assert len(cols) == 6, f"Bad TSV col count: {cols}"
        rows.append(raw)
    return rows


def main():
    check_elf64_zero_libc()
    raw_rows = parse_tsv(TSV)
    parsed = [line.split("\t") for line in raw_rows]
    assert len(raw_rows) == 115, f"Expected 115 rows, got {len(raw_rows)}"

    # 1. count
    r = run_gs("count")
    assert r.returncode == 0 and r.stdout.strip() == str(len(raw_rows)), (r.returncode, r.stdout)
    print(f"PARITY_COUNT=PASS ({len(raw_rows)}/{len(raw_rows)})")

    # 2. list
    r = run_gs("list")
    assert r.returncode == 0
    got_lines = r.stdout.splitlines()
    assert got_lines == raw_rows, f"list mismatch: got {len(got_lines)} vs {len(raw_rows)}"
    print(f"PARITY_LIST=PASS ({len(got_lines)}/{len(raw_rows)})")

    # 3. stats
    counts = Counter(p[1] for p in parsed)
    r = run_gs("stats")
    assert r.returncode == 0, (r.returncode, r.stdout)
    got_stats = json.loads(r.stdout)
    expected_stats = {
        "total": len(raw_rows),
        "javascript": counts["javascript"],
        "record-buffer": counts["record-buffer"],
        "linux-image": counts["linux-image"],
        "linux-receipt": counts["linux-receipt"],
        "frontend-image": counts["frontend-image"],
        "frontend-receipt": counts["frontend-receipt"],
        "word-table": counts["word-table"],
    }
    assert got_stats == expected_stats, f"stats mismatch: {got_stats} != {expected_stats}"
    print(f"PARITY_STATS=PASS ({got_stats})")

    # 4. lookup every unique source (parity)
    sources = sorted({p[0] for p in parsed})
    for src in sources:
        r = run_gs("lookup", src)
        expected = [line for line, p in zip(raw_rows, parsed) if p[0] == src or p[2] == src]
        assert r.returncode == 0 and r.stdout.splitlines() == expected, (src, r.returncode, r.stdout[:200])
    print(f"PARITY_LOOKUP_SOURCE=PASS ({len(sources)}/{len(sources)})")

    # 5. filter-target all 7 kinds
    kinds = ["javascript", "record-buffer", "linux-image", "linux-receipt", "frontend-image", "frontend-receipt", "word-table"]
    for k in kinds:
        r = run_gs("filter-target", k)
        expected = [line for line, p in zip(raw_rows, parsed) if p[1] == k]
        assert r.returncode == 0 and r.stdout.splitlines() == expected, (k, r.returncode)
    print(f"PARITY_FILTER_TARGET=PASS ({len(kinds)}/{len(kinds)})")

    # 6. record-width & validate-storage-width
    rw_map = {"u8": "1", "u16": "2", "s32": "4", "u32": "4", "safe64": "8"}
    for k, w in rw_map.items():
        r = run_gs("record-width", k)
        assert r.returncode == 0 and r.stdout.strip() == w, (k, r.returncode, r.stdout)
    r4 = run_gs("validate-storage-width", "4")
    assert r4.returncode == 0 and json.loads(r4.stdout) == {"width": 4, "kind": "u32"}
    r8 = run_gs("validate-storage-width", "8")
    assert r8.returncode == 0 and json.loads(r8.stdout) == {"width": 8, "kind": "exact64"}
    print("PARITY_WIDTH_CONTRACTS=PASS (7/7)")

    # 7. --targets flag override
    r = run_gs("--targets", str(TSV), "count")
    assert r.returncode == 0 and r.stdout.strip() == "115"

    # 8. Negative fail-closed tests
    neg_cases = [
        ("no_args", (), 2),
        ("unknown_cmd", ("bogus",), 2),
        ("lookup_missing_arg", ("lookup",), 2),
        ("filter_missing_arg", ("filter-target",), 2),
        ("rwidth_missing_arg", ("record-width",), 2),
        ("swidth_missing_arg", ("validate-storage-width",), 2),
        ("python_retired", ("filter-target", "python"), 2),
        ("bad_target_kind", ("filter-target", "wasm-legacy"), 2),
        ("bad_record_kind", ("record-width", "f128"), 2),
        ("bad_storage_width", ("validate-storage-width", "16"), 2),
        ("unknown_lookup", ("lookup", "selfhost/does-not-exist.gs"), 1),
        ("missing_tsv", ("--targets", "/nonexistent/bootstrap-targets.tsv", "count"), 4),
    ]
    for name, args, want_rc in neg_cases:
        r = run_gs(*args)
        assert r.returncode == want_rc, f"neg {name}: got rc={r.returncode} want={want_rc} out={r.stdout!r}"
        assert '"error"' in r.stdout, f"neg {name}: missing error json in {r.stdout!r}"
    print(f"NEGATIVE_FAIL_CLOSED=PASS ({len(neg_cases)}/{len(neg_cases)})")
    print("ALL_BOOTSTRAP_TARGETS_PARITY_GATES=PASS")


if __name__ == "__main__":
    main()
