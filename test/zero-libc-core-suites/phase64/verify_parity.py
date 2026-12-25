#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 64 native_collaboration_goals_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_collaboration_goals_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_collaboration_goals=8/8"),
        (["compose_struct", "6", "1", "0"], 0, "status=composition-preview method=structural headRev=0 revisions=1 receiptItems=0 integrated=0"),
        (["compose_struct", "6", "0", "0"], 0, "status=composed method=structural headRev=1 revisions=2 receiptItems=6 integrated=6"),
        (["compose_struct", "6", "0", "1"], 0, "status=already-integrated method=structural headRev=1 revisions=2 receiptItems=6 integrated=6"),
        (["compose_struct", "0", "0", "0"], 2, "ERR=bad_count"),
        (["compose_struct", "65", "0", "0"], 2, "ERR=bad_count"),
        (["compose_exact", "1", "2"], 0, "status=conflicting-goals method=none headRev=0 pending=2 required=1,2"),
        (["compose_exact", "2", "1"], 0, "status=conflicting-goals method=none headRev=0 pending=2 required=1,2"),
        (["compose_exact", "3", "3"], 0, "status=composed method=structural headRev=1 pending=0 required=3,3"),
        (["compose_hist", "0", "4", "1", "4", "0"], 0, "status=conflicting-goals method=none headRev=1 required=4,5 baselines=2"),
        (["compose_hist", "0", "4", "1", "4", "1"], 0, "status=composed method=synthesized headRev=2 required=4,5 baselines=2"),
        (["compose_hist", "0", "4", "0", "4", "0"], 0, "status=composed method=structural headRev=2 required=4,4 baselines=1"),
        (["branch", "-5", "4", "5"], 0, "value=5"),
        (["branch", "0", "4", "5"], 0, "value=4"),
        (["branch", "10", "4", "5"], 0, "value=4"),
        (["unknown"], 2, "ERR=unknown_cmd"),
        ([], 2, "ERR=missing_cmd"),
    ]

    passed = 0
    for args, exp_rc, exp_out in cases:
        rc, out = run(args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL args={args} got=({rc}, {out!r}) exp=({exp_rc}, {exp_out!r})")
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cases)}")


if __name__ == "__main__":
    main()
