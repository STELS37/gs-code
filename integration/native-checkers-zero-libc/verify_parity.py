#!/usr/bin/env python3
"""Differential parity + negative fail-closed test suite for native_linear_checker.elf."""

import json
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "native_linear_checker.elf")
M = 2147483647
DEFAULT_WORK = 2000000


def pack_frame(width, rows, steps, contradiction, budget=DEFAULT_WORK, version=1):
    words = [version, width, len(rows), len(steps), contradiction, budget]
    for a, b in rows:
        words.extend(a)
        words.append(b)
    for step in steps:
        if step[0] == "d":
            words.extend([0, step[1], 0, 0])
        elif step[0] == "e":
            words.extend([1, step[1], step[2], step[3]])
        else:
            raise ValueError(f"bad step {step}")
    return struct.pack("<" + "i" * len(words), *words)


def run_bin(data, args=None):
    cmd = [BIN] + (args or [])
    p = subprocess.run(cmd, input=data, capture_output=True, env={}, timeout=10)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    try:
        parsed = json.loads(out)
    except json.JSONDecodeError as e:
        raise AssertionError(f"Non-JSON stdout: {out!r}, stderr={p.stderr!r}, rc={p.returncode}") from e
    return p.returncode, parsed


def boundary_cases():
    cases = [
        ("constant contradiction", 0, [([], -1)], [], 0, "verified", 1),
        ("constant noncontradiction", 0, [([], 0)], [], 0, "rejected", 2),
        ("exact large product cancellation", 1, [([M], 0), ([-M], -1)], [("e", 0, 1, 0)], 2, "verified", 1),
        ("unrepresentable derived bound", 1, [([M], M), ([-M], M)], [("e", 0, 1, 0)], 2, "unknown", 3),
        ("unsupported input coefficient", 1, [([-2147483648], -1)], [], 0, "unknown", 3),
    ]
    for d in [2, 3, 7, 1024, 1073741824, 2147483646, M]:
        for b in [-M, -1073741824, -7, -1, 0, 1, 7, 1073741824, M]:
            q = b // d
            cases.append((
                f"floor {b}/{d}",
                1,
                [([d], b), ([-1], -q - 1)],
                [("d", 0), ("e", 2, 1, 0)],
                3,
                "verified",
                1,
            ))
    return cases


def generated_cases(count=1024, seed=0x59C0DE):
    state = seed & 0xFFFFFFFF

    def nxt(n):
        nonlocal state
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        return state % n

    cases = []
    for i in range(count):
        width = 1 + nxt(8)
        coeff = [1 if j == 0 else nxt(21) - 10 for j in range(width)]
        bound = nxt(1001) - 500
        factor = 2 + nxt(100)
        if i % 2 == 0:
            other = 1 + nxt(30)
            rows = [
                ([v * factor for v in coeff], factor * bound),
                ([-v * other for v in coeff], -other * (bound + 1)),
            ]
            cases.append((f"elimination-{i}", width, rows, [("e", 0, 1, 0)], 2, "verified", 1))
        else:
            rows = [
                ([v * factor for v in coeff], factor * bound - 1),
                ([-v for v in coeff], -bound),
            ]
            cases.append((f"division-{i}", width, rows, [("d", 0), ("e", 2, 1, 0)], 3, "verified", 1))
    return cases


def adversarial_cases():
    return [
        ("truncated_header", b"\x01\x00\x00\x00\x01\x00", 2),
        ("unaligned_len", b"\x01" * 25, 2),
        ("wrong_version", pack_frame(0, [([], -1)], [], 0, version=2), 2),
        ("length_mismatch", pack_frame(0, [([], -1)], [], 0) + b"\x00\x00\x00\x00", 2),
        ("contra_oob", pack_frame(0, [([], -1)], [], 5), 2),
        ("same_sign_elim", pack_frame(1, [([1], 0), ([1], -1)], [("e", 0, 1, 0)], 2), 2),
        ("bad_pivot_idx", pack_frame(1, [([1], 0), ([-1], -1)], [("e", 0, 1, 1)], 2), 2),
        ("div_gcd_1", pack_frame(1, [([3], 5), ([1], 2)], [("d", 1)], 2), 2),
        ("nonzero_contra_coeff", pack_frame(1, [([1], -1)], [], 0), 2),
        ("budget_exhausted", pack_frame(1, [([1], 0), ([-1], -1)], [("e", 0, 1, 0)], 2, budget=1), 5),
        ("bad_step_kind", struct.pack("<6i2i4i", 1, 1, 1, 1, 0, 100, 1, -1, 99, 0, 0, 0), 2),
    ]


def main():
    # 1. --laws under empty environment
    rc, laws = run_bin(b"", ["--laws"])
    assert rc == 0, f"laws rc={rc} {laws}"
    assert laws["laws"] == 4 and laws["passed"] == 4, laws
    assert laws["pointwise-undo-write"] == "inconclusive", laws
    print("LAWS=4/4 PASS")

    # 2. Boundary cases (68)
    bc = boundary_cases()
    for name, w, rows, steps, contra, exp_status, exp_code in bc:
        data = pack_frame(w, rows, steps, contra)
        rc, res = run_bin(data)
        assert res["status"] == exp_status and res["code"] == exp_code, (
            f"BOUNDARY FAIL {name}: got {res} rc={rc}, expected {exp_status}/{exp_code}"
        )
    print(f"BOUNDARY={len(bc)}/{len(bc)} PASS")

    # 3. Generated cases (1024)
    gc = generated_cases(1024)
    for name, w, rows, steps, contra, exp_status, exp_code in gc:
        data = pack_frame(w, rows, steps, contra)
        rc, res = run_bin(data)
        assert rc == 0 and res["status"] == exp_status and res["code"] == exp_code, (
            f"GEN FAIL {name}: got {res} rc={rc}"
        )
    print(f"GENERATED={len(gc)}/{len(gc)} PASS")

    # 4. Adversarial fail-closed cases (11)
    adv = adversarial_cases()
    for name, data, exp_code in adv:
        rc, res = run_bin(data)
        assert rc == exp_code and res["code"] == exp_code, (
            f"ADV FAIL {name}: got {res} rc={rc}, expected code={exp_code}"
        )
    print(f"ADVERSARIAL={len(adv)}/{len(adv)} PASS")

    total = len(bc) + len(gc) + len(adv) + 4
    print(f"ALL_PASS total={total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
