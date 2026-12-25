#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 47:
test/native-composition.test.mjs -> native_composition_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_composition_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # Fallback & selective composition reuse
    for d in [-5, -1, 0, 1, 2, 3, 10]:
        f = 1 if d >= 0 else 0
        g = 1 if d == 1 else 0
        h = 1 if d >= 0 else 0
        fb = 1 if d == 1 else 0
        re = 1 if (d >= 0 and d != 1) else 0
        fl = (1 - f) + (1 - g) + (1 - h)
        check(f"fallback_{d}", 0 if fl == 0 else 1, f"{f} {g} {h} {fb} {re} {fl}", "fallback", str(d))

    # Pure component identity & symbolic argument equivalence
    check("pure_same", 0, "PROVEN 1 1", "pure-diff", "1", "0", "1", "0")
    check("pure_same_shifted", 0, "PROVEN 1 1", "pure-diff", "2", "5", "2", "5")
    check("pure_diff_decl", 1, "FAILED 2 2", "pure-diff", "1", "0", "2", "0")
    check("pure_diff_arg", 1, "FAILED 1 2", "pure-diff", "1", "0", "1", "1")
    check("pure_diff_both", 1, "FAILED 2 2", "pure-diff", "1", "3", "2", "4")

    # Premise activation & reuse (including negative call-precondition rejection)
    check("prem_full", 0, "REUSED 4 2", "premise-reuse", "15", "5")
    check("prem_subset", 0, "REUSED 3 2", "premise-reuse", "13", "5")
    check("prem_missing", 1, "CALL_PRECONDITION 3 2", "premise-reuse", "14", "5")
    check("prem_zero_req_full", 0, "REUSED 4 0", "premise-reuse", "15", "0")
    check("prem_zero_req_empty", 0, "REUSED 0 0", "premise-reuse", "0", "0")
    check("prem_empty_fail", 1, "CALL_PRECONDITION 0 1", "premise-reuse", "0", "1")

    # Shared call DAG node count vs tree leaves
    for depth in [0, 1, 8, 16, 36, 48]:
        check(f"dag_{depth}", 0, f"{depth + 2} {1 << depth}", "dag-stats", str(depth))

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
