#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_recurrence_state_core_harness.elf")


def T(n):
    return 0 if n <= 1 else n * (n - 1) // 2


def C(n):
    return 0 if n <= 2 else n * (n - 1) * (n - 2) // 6


def S2(n):
    return 0 if n <= 1 else n * (n - 1) * (2 * n - 1) // 6


def S4(n):
    return 0 if n <= 1 else n * (n - 1) * (2 * n - 1) * (3 * n * n - 3 * n - 1) // 30


def cascade(n):
    return 0 if n <= 1 else (2 * S4(n) - 3 * T(n) ** 2 + S2(n)) // 6


def run(args):
    p = subprocess.run([ELF] + args, env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip()


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {name}: {detail}", file=sys.stderr)

    # 1. Selftest
    rc, out = run(["--selftest"])
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_recurrence_state=8/8", f"{rc} {out}")

    # 2-8. Poly across edge and max values
    for n in [-2, 0, 1, 2, 5, 17, 50]:
        exp = f"POLY T={T(n)} C={C(n)} S2={S2(n)} S4={S4(n)} cascade={cascade(n)}"
        rc, out = run(["poly", str(n)])
        check(f"poly_{n}", rc == 0 and out == exp, f"{rc} {out} != {exp}")

    # 9-10. Motion
    rc, out = run(["motion", "100", "3"])
    check("motion_100_3", rc == 0 and out == f"MOTION pos={3*T(100)} vel=300", f"{rc} {out}")
    rc, out = run(["motion", "-3", "5"])
    check("motion_neg", rc == 0 and out == "MOTION pos=0 vel=0", f"{rc} {out}")

    # 11-13. Alternating period-2
    for n, x, want in [(-1, 17, 17), (1, 17, -17), (1000000, -13, -13)]:
        rc, out = run(["alt", str(n), str(x)])
        check(f"alt_{n}_{x}", rc == 0 and out == f"ALT val={want}", f"{rc} {out}")

    # 14-16. Reset transient-2 period-1
    for n, x, y, c, want in [(0, 5, 7, -3, 7), (1, 5, 7, -3, -75), (999999, 5, 7, -3, 0)]:
        rc, out = run(["reset", str(n), str(x), str(y), str(c)])
        check(f"reset_{n}", rc == 0 and out == f"RESET val={want}", f"{rc} {out}")

    # 17-18. Involution period-2
    rc, out = run(["involution", "1", "2", "3", "7"])
    check("inv_odd", rc == 0 and out == "INV x=-2 y=25", f"{rc} {out}")
    rc, out = run(["involution", "1000000000000", "2", "3", "7"])
    check("inv_even", rc == 0 and out == "INV x=2 y=3", f"{rc} {out}")

    # 19-20. Rotation period-3
    rc, out = run(["rotate", "1000000000000", "7", "13", "29"])
    check("rot_1e12", rc == 0 and out == "ROT s0=13 s1=29 s2=7", f"{rc} {out}")
    rc, out = run(["rotate", "-2", "7", "13", "29"])
    check("rot_neg", rc == 0 and out == "ROT s0=7 s1=13 s2=29", f"{rc} {out}")

    # 21. Negative fail-closed: n > 50 for poly
    rc, out = run(["poly", "51"])
    check("poly_oob", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 22. Negative fail-closed: unknown command
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
