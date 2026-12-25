#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 60 native_constructive_affine_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_constructive_affine_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_constructive_affine=8/8"),
        (["balance", "10"], 0, "a=6 b=4"),
        (["balance", "11"], 0, "a=7 b=4"),
        (["balance", "100"], 0, "a=51 b=49"),
        (["balance", "9"], 2, "ERR=infeasible"),
        (["allocate", "0"], 0, "primary=0 backup=0"),
        (["allocate", "10"], 0, "primary=10 backup=0"),
        (["allocate", "15"], 0, "primary=10 backup=5"),
        (["allocate", "16"], 2, "ERR=infeasible"),
        (["shard", "0"], 0, "a=0 b=0 c=0"),
        (["shard", "6"], 0, "a=3 b=3 c=0"),
        (["shard", "12"], 0, "a=3 b=4 c=5"),
        (["shard", "13"], 2, "ERR=infeasible"),
        (["payout", "0", "0", "0"], 0, "net=0 fee=0 res=0"),
        (["payout", "150", "10", "60"], 0, "net=100 fee=10 res=40"),
        (["payout", "170", "10", "60"], 0, "net=100 fee=10 res=60"),
        (["payout", "5", "10", "60"], 2, "ERR=infeasible"),
        (["mix_upper", "26"], 0, "fast=2 slow=10"),
        (["mix_upper", "100"], 0, "fast=2 slow=10"),
        (["mix_upper", "20"], 2, "ERR=infeasible"),
        (["mix_lower", "40"], 0, "a=5 b=10"),
        (["mix_lower", "45"], 2, "ERR=infeasible"),
        (["baseline", "7", "8"], 0, "a=7 b=8 preserved=1"),
        (["baseline", "0", "0"], 0, "a=10 b=0 preserved=0"),
        (["baseline", "15", "10"], 0, "a=10 b=10 preserved=0"),
        (["tiered", "0", "12"], 0, "primary=0 backup=0"),
        (["tiered", "1", "12"], 0, "primary=10 backup=2"),
        (["tiered", "2", "12"], 2, "ERR=bad_mode"),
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
