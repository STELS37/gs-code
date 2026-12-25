#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "native_record_path_refinement_core_harness.elf")


def run(*args):
    p = subprocess.run(
        [BIN, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def ref_mix_ops(a, b, c):
    lo = min(a, b)
    hi = max(a, b)
    ab = abs(a)
    cl = max(lo, min(hi, c))
    wide = 0
    if 0 <= a <= 1000000 and 0 <= b <= 1000000:
        v = a * 100000 + b
        wide = (v // 64) + (v % 64) + (a // 1) + (b % 1)
    p2 = ((c // 16) + (c % 16)) if (0 <= c <= 1000000) else 0
    return lo + hi * 2 + ab * 3 + cl * 5 + wide + p2


CASES = [
    (("--selftest",), 0, "SELFTEST_PASS native_record_path_refinement=8/8"),
    # parse_dec
    (("parse_dec", ""), 0, "OK parse_dec val=-1"),
    (("parse_dec", "0"), 0, "OK parse_dec val=0"),
    (("parse_dec", "7"), 0, "OK parse_dec val=7"),
    (("parse_dec", "42"), 0, "OK parse_dec val=42"),
    (("parse_dec", "9007199254740990"), 0, "OK parse_dec val=9007199254740990"),
    (("parse_dec", "9007199254740991"), 0, "OK parse_dec val=9007199254740991"),
    (("parse_dec", "9007199254740992"), 0, "OK parse_dec val=-1"),
    (("parse_dec", "9999999999999999"), 0, "OK parse_dec val=-1"),
    (("parse_dec", "12a3"), 0, "OK parse_dec val=-1"),
    (("parse_dec", "00000000000000000001"), 0, "OK parse_dec val=1"),
    # guarded_mul
    (("guarded_mul", "-1", "5"), 0, "OK guarded_mul val=-1"),
    (("guarded_mul", "0", "0"), 0, "OK guarded_mul val=0"),
    (("guarded_mul", "17", "23"), 0, "OK guarded_mul val=391"),
    (("guarded_mul", "1000000000", "1000000000"), 0, "OK guarded_mul val=1000000000000000000"),
    (("guarded_mul", "1000000001", "2"), 0, "OK guarded_mul val=-1"),
    # demorgan_sq, negated_sq, ne_endpoint
    (("demorgan_sq", "-1"), 0, "OK demorgan_sq val=-1"),
    (("demorgan_sq", "42"), 0, "OK demorgan_sq val=1764"),
    (("demorgan_sq", "1000000000"), 0, "OK demorgan_sq val=1000000000000000000"),
    (("demorgan_sq", "1000000001"), 0, "OK demorgan_sq val=-1"),
    (("negated_sq", "42"), 0, "OK negated_sq val=1764"),
    (("ne_endpoint", "999999999"), 0, "OK ne_endpoint val=999999998000000001"),
    (("ne_endpoint", "1000000000"), 0, "OK ne_endpoint val=-1"),
    # narrow_guarded
    (("narrow_guarded", "65535", "65535"), 0, f"OK narrow_guarded val={(65535+65535)**2}"),
    (("narrow_guarded", "65536", "1"), 0, "OK narrow_guarded val=-1"),
    # dead_overflow & fold_eq
    (("dead_overflow", "50"), 0, "OK dead_overflow val=51"),
    (("dead_overflow", "101"), 0, "OK dead_overflow val=0"),
    (("fold_eq", "42"), 0, "OK fold_eq val=7"),
    (("fold_eq", "41"), 0, "OK fold_eq val=0"),
    # mix_ops triples
    *[
        (("mix_ops", str(a), str(b), str(c)), 0, f"OK mix_ops val={ref_mix_ops(a, b, c)}")
        for (a, b, c) in [
            (0, 0, 0), (-100, 50, 20), (50, -100, -200), (50, -100, 200),
            (12345, 67890, 55555), (-999, -10, -500), (1000000, 999999, 1000000),
            (17, 17, 16), (0, 1024, 63), (-1, 1, 0),
        ]
    ],
    # Soundness fail-closed checks
    (("check_soundness", "1", "0"), 0, "OK check_soundness proven=1"),
    (("check_soundness", "0", "0"), 1, "ERR=exact_i64_range"),
    (("check_soundness", "1", "1"), 1, "ERR=exact_i64_range"),
]


def main():
    passed = 0
    for idx, (args, exp_rc, exp_out) in enumerate(CASES, 1):
        rc, out, err = run(*args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL [{idx}] args={args} got rc={rc} out={out!r} err={err!r} expected rc={exp_rc} out={exp_out!r}")
            sys.exit(1)
        passed += 1
    print(f"PARITY_PASS {passed}/{len(CASES)}")


if __name__ == "__main__":
    main()
