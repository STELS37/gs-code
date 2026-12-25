#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 51:
test/native-verification-economy.test.mjs -> native_verification_economy_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_verification_economy_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def ref_verify(bounded, x0, x1, y0, y1, mode):
    if not bounded:
        return 2, "UNKNOWN"
    if x1 < x0 or y1 < y0:
        return 0, "PROVEN 0 0 0"
    nx = x1 - x0 + 1
    ny = y1 - y0 + 1
    if nx > 1024 or ny > 1024 or nx * ny > 1024:
        return 2, "UNKNOWN"
    dom = nx * ny
    exam = 0
    adm = 0
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            exam += 1
            prod = x * y
            if mode != 2 and prod < 0:
                continue
            adm += 1
            res = -prod if mode == 3 else prod
            if mode in (0, 3):
                ok = res >= 0
            elif mode == 1:
                ok = res > 0
            else:
                ok = prod > 0
            if not ok:
                tag = "CALL_PRECONDITION" if mode == 2 else "FAILED"
                return 1, f"{tag} {x} {y} {res}"
    return 0, f"PROVEN {dom} {exam} {adm}"


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    vectors = [
        ("box_2x2_m0", 1, -2, 2, -2, 2, 0),
        ("box_2x2_m1", 1, -2, 2, -2, 2, 1),
        ("box_2x2_m2", 1, -2, 2, -2, 2, 2),
        ("box_2x2_m3", 1, -2, 2, -2, 2, 3),
        ("pos_only_m1", 1, 1, 4, 1, 4, 1),
        ("pos_only_m2", 1, 1, 4, 1, 4, 2),
        ("pos_only_m3", 1, 1, 4, 1, 4, 3),
        ("strict_1x0", 1, -1, 1, 0, 1, 0),
        ("empty_x", 1, 3, 2, 0, 1, 0),
        ("empty_y", 1, 0, 1, 5, 4, 0),
        ("unbounded", 0, -2, 2, -2, 2, 0),
        ("oversized_100", 1, 0, 100, 0, 100, 0),
        ("oversized_33", 1, 0, 32, 0, 32, 0),
        ("exact_cap_1024", 1, 0, 31, 0, 31, 0),
    ]
    for name, b, x0, x1, y0, y1, m in vectors:
        rc, out = ref_verify(b, x0, x1, y0, y1, m)
        check(name, rc, out, "verify", str(b), str(x0), str(x1), str(y0), str(y1), str(m))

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
