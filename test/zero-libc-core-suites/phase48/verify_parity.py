#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 48:
test/evolution-intent.test.mjs -> evolution_intent_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "evolution_intent_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def fnv1a_set(items):
    h = 14695981039346656037
    mask = (1 << 64) - 1
    for x in sorted(set(items)):
        for b in range(4):
            h ^= (x >> (b * 8)) & 0xff
            h = (h * 1099511628211) & mask
    return str(h)


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # Evidence classification
    check("ev_proposal", 0, "hypothesis", "ev-class", "0")
    check("ev_observation", 0, "reported-measurement", "ev-class", "1")
    check("ev_evidence", 0, "current-evaluator", "ev-class", "2")
    check("ev_unknown", 1, "unknown", "ev-class", "9")

    # Canonical set hash parity (reordering & dedup)
    for name, items in [
        ("hash_empty", []),
        ("hash_dedup", [20, 10, 20, 30, 10]),
        ("hash_sorted", [10, 20, 30]),
        ("hash_rev", [30, 20, 10]),
        ("hash_diff", [10, 21]),
    ]:
        check(name, 0, fnv1a_set(items), "canon-hash", str(len(items)), *[str(v) for v in items])

    # Applicability
    check("app_exact", 0, "exact", "applicability", "1", "100", "100", "0")
    check("app_unresolved", 0, "unresolved", "applicability", "0", "100", "0", "0")
    check("app_historical", 0, "historical", "applicability", "1", "100", "200", "1")
    check("app_other", 0, "other-revision", "applicability", "1", "100", "200", "0")

    # Visibility across review dispositions & history flags
    for disp in [0, 1, 2]:
        for sup in [0, 1]:
            for ii in [0, 1]:
                for ih in [0, 1]:
                    exp = "1" if ((ii or disp == 0) and (ih or not sup)) else "0"
                    check(f"vis_{disp}_{sup}_{ii}_{ih}", 0, exp, "visible", str(disp), str(sup), str(ii), str(ih))

    # Fail-closed validation rejections
    check("val_ok", 0, "OK", "validate", "1", "1", "1", "0")
    check("val_fn_absent", 1, "ERR 1", "validate", "0", "1", "1", "0")
    check("val_diff_subj", 1, "ERR 2", "validate", "1", "0", "1", "0")
    check("val_missing_ref", 1, "ERR 3", "validate", "1", "1", "0", "0")
    check("val_cycle", 1, "ERR 4", "validate", "1", "1", "1", "1")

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
