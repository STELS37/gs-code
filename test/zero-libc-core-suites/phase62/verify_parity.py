#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 62 native_effect_schedule_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_effect_schedule_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_effect_schedule=8/8"),
        (["plan", "1:0", "1:0", "0:1", "1:0"], 0, "waves=3 comps=1 map=0,0,1,2"),
        (["plan", "1:0", "1:0"], 0, "waves=1 comps=2 map=0,0"),
        (["plan", "1:1", "2:2", "4:4", "8:8", "1:1", "2:2", "4:4", "8:8"], 0, "waves=2 comps=4 map=0,0,0,0,1,1,1,1"),
        (["plan", "bad"], 2, "ERR=bad_effect"),
        (["verify", "4", "1:0", "1:0", "0:1", "1:0", "0", "0", "1", "2"], 0, "verified=1"),
        (["verify", "4", "1:0", "1:0", "0:1", "1:0", "0", "0", "0", "1"], 2, "ERR=unordered"),
        (["verify", "4", "1:0", "1:0", "0:1", "1:0", "1", "1", "0", "2"], 2, "ERR=unordered"),
        (["verify", "4", "1:0", "1:0", "0:1", "1:0", "0", "0", "1"], 2, "ERR=coverage"),
        (["mem", "9007199254740991", "1"], 0, "valid=1 base=9007199254740991 size=1"),
        (["mem", "9007199254740991", "2"], 2, "ERR=physical_access_range"),
        (["mem", "9007199254740992", "1"], 2, "ERR=physical_access_range"),
        (["mem", "0", "0"], 2, "ERR=physical_access_range"),
        (["idx", "0", "1024"], 0, "valid=1 idx=0"),
        (["idx", "1023", "1024"], 0, "valid=1 idx=1023"),
        (["idx", "1024", "1024"], 2, "ERR=index_argument"),
        (["idx", "-1", "1024"], 2, "ERR=index_argument"),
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
