#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 46:
test/native-generic-sequence.test.mjs -> native_generic_sequence_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_generic_sequence_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # stats parity
    for name, vals in [
        ("stats_mixed", [100, -4, 3]),
        ("stats_all_pos", [1, 2, 3, 4]),
        ("stats_empty", []),
        ("stats_zero", [0, 0]),
    ]:
        total = sum(vals)
        valid = 1 if all(v >= 0 for v in vals) else 0
        cnt_pos = sum(1 for v in vals if v > 0)
        check(name, 0, f"{total} {valid} {cnt_pos}", "stats", str(len(vals)), *[str(v) for v in vals])

    # selected parity
    check("sel_min4", 0, "100", "selected", "4", "3", "100", "-4", "3")
    check("sel_min0", 0, "100 3", "selected", "0", "3", "100", "-4", "3")
    check("sel_none", 0, "EMPTY", "selected", "200", "3", "100", "-4", "3")

    # named-map parity
    check("named_map_k2", 0, "102 -1 7", "named-map", "2", "3", "100", "-4", "3")
    check("named_map_kneg", 0, "-10 -4 11", "named-map", "-10", "3", "0", "5", "19")
    check("named_map_empty", 0, "EMPTY", "named-map", "5", "0")

    # seq-get parity (in-bounds + out-of-bounds)
    for i, exp in [(-1, "999"), (0, "10"), (1, "20"), (2, "30"), (3, "999"), (1000000, "999")]:
        check(f"seq_get_{i}", 0, exp, "seq-get", str(i), "999", "3", "10", "20", "30")

    # seq-set parity (in-bounds + out-of-bounds noop)
    check("seq_set_0", 0, "55 20 30", "seq-set", "0", "55", "3", "10", "20", "30")
    check("seq_set_neg", 0, "10 20 30", "seq-set", "-1", "55", "3", "10", "20", "30")
    check("seq_set_oob", 0, "10 20 30", "seq-set", "99", "55", "3", "10", "20", "30")
    check("seq_set_empty", 0, "EMPTY", "seq-set", "0", "55", "0")

    # concat capacity checks (positive + fail-closed overflow)
    check("concat_ok", 0, "OK 64", "concat-cap", "32", "32")
    check("concat_overflow", 1, "ERR_OVERFLOW", "concat-cap", "40", "25")
    check("concat_neg", 1, "ERR_OVERFLOW", "concat-cap", "-1", "10")

    # put/get axiom (PROVEN for valid shift=0, DISPROVEN for buggy shift=1)
    for i in [-1, 0, 1, 3]:
        for j in [-1, 0, 1, 3]:
            check(f"axiom_ok_{i}_{j}", 0, "PROVEN", "axiom-put", "0", str(i), "42", str(j), "999", "3", "10", "20", "30")
    check("axiom_bug_shift1_at_1", 1, "DISPROVEN", "axiom-put", "1", "1", "42", "1", "999", "3", "10", "20", "30")
    check("axiom_bug_shift1_at_2", 1, "DISPROVEN", "axiom-put", "1", "1", "42", "2", "999", "3", "10", "20", "30")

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
