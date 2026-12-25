#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 49:
test/incremental.test.mjs -> incremental_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "incremental_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def ref_frag(seed, cfg):
    if cfg:
        return "63 6 0"
    rev = {0: [1, 3], 1: [2], 2: [], 3: [], 4: [5], 5: []}
    dirty = {i for i in range(6) if (seed >> i) & 1}
    stack = list(dirty)
    while stack:
        u = stack.pop()
        for v in rev[u]:
            if v not in dirty:
                dirty.add(v)
                stack.append(v)
    mask = sum(1 << i for i in dirty)
    return f"{mask} {len(dirty)} {6 - len(dirty)}"


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # Component capture reuse & fail-closed manifest rejection
    check("cap_cold", 0, "2 0 1", "capture", "1", "2", "0", "0", "101", "202")
    check("cap_warm", 0, "0 2 0", "capture", "1", "2", "101", "202", "101", "202")
    check("cap_edit_one", 0, "1 1 1", "capture", "1", "2", "101", "202", "109", "202")
    check("cap_edit_both", 0, "2 0 1", "capture", "1", "2", "101", "202", "109", "209")
    check("cap_bad_manifest", 1, "ERR_BAD_MANIFEST", "capture", "0", "2", "101", "202", "109", "202")
    check("cap_bad_arity", 1, "ERR_ARGS", "capture", "1", "2", "101")

    # Transitive semantic fragment invalidation across 6-node graph
    for seed in [0, 1, 2, 4, 8, 16, 32, 18, 1 | 16]:
        check(f"frag_{seed}_0", 0, ref_frag(seed, 0), "frag-inv", str(seed), "0")
    check("frag_cfg_change", 0, "63 6 0", "frag-inv", "0", "1")
    check("frag_cfg_and_seed", 0, "63 6 0", "frag-inv", "4", "1")

    passed = sum(1 for c in cases if c[1])
    total = len(cases)
    if passed != total:
        for name, ok, rc, erc, out, eout in cases:
            if not ok:
                print(f"FAIL {name}: rc={rc} (exp {erc}) out={out!r} (exp {eout!r})")
        sys.exit(1)
    print(f"PARITY_PASS {passed}/{total}")


if __name__ == "__main__":
    main()
