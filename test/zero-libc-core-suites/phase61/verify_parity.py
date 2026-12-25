#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 61 native_json_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_json_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_json=8/8"),
        (["parse", "null"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "true"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "false"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "0"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "-0"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "-9223372036854775808"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "18446744073709551617"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "0.1"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "-12.50e+1234"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "1E-7"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "[]"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "{}"], 0, "status=1 nodes=1 err=-1"),
        (["parse", "[[]]"], 0, "status=1 nodes=2 err=-1"),
        (["parse", '{"a":[0,true,false,null,"x",{"b":[]}]}'], 0, "status=1 nodes=11 err=-1"),
        (["parse", ' \t\n\r { "a" : [ 1 , 2 ] } \r\n'], 0, "status=1 nodes=5 err=-1"),
        # Invalid JSON
        (["parse", ""], 2, "status=2 nodes=0 err=0"),
        (["parse", " "], 2, "status=2 nodes=0 err=1"),
        (["parse", "undefined"], 2, "status=2 nodes=0 err=0"),
        (["parse", "NaN"], 2, "status=2 nodes=0 err=0"),
        (["parse", "+1"], 2, "status=2 nodes=0 err=0"),
        (["parse", "01"], 2, "status=2 nodes=0 err=1"),
        (["parse", "-01"], 2, "status=2 nodes=0 err=2"),
        (["parse", "1."], 2, "status=2 nodes=0 err=2"),
        (["parse", "1e"], 2, "status=2 nodes=0 err=2"),
        (["parse", "[1,]"], 2, "status=2 nodes=0 err=3"),
        (["parse", "[,1]"], 2, "status=2 nodes=0 err=1"),
        (["parse", '{"a":1,}'], 2, "status=2 nodes=0 err=7"),
        (["parse", "{1:2}"], 2, "status=2 nodes=0 err=1"),
        (["parse", "[] []"], 2, "status=2 nodes=0 err=3"),
        (["parse", '"a\\v"'], 2, "status=2 nodes=0 err=3"),
        (["parse", '"\\u123"'], 2, "status=2 nodes=0 err=6"),
        (["parse", '"\\uGGGG"'], 2, "status=2 nodes=0 err=3"),
        # Malformed UTF-8 via parse_hex
        (["parse_hex", "228022"], 2, "status=2 nodes=0 err=1"),
        (["parse_hex", "22c08022"], 2, "status=2 nodes=0 err=1"),
        (["parse_hex", "22eda08022"], 2, "status=2 nodes=0 err=1"),
        (["parse_hex", "22f490808022"], 2, "status=2 nodes=0 err=1"),
        (["parse_hex", "22f0908022"], 2, "status=2 nodes=0 err=1"),
        (["parse_hex", "226122"], 0, "status=1 nodes=1 err=-1"),
        # Capacity check
        (["cap", "15"], 3, "status=3 nodes=0"),
        (["cap", "16"], 0, "status=1 cap=16"),
        # CLI fail-closed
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
