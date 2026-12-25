#!/usr/bin/env python3
"""Differential parity verifier for batch42 (verify-sticker-cutout.mjs)."""
import math, os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_sticker_cutout.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def js_round(x):
    return math.floor(x + 0.5)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    for a in [0, 1, 16, 63, 64, 127, 128, 191, 200, 254, 255]:
        for m in [0, 1, 32, 64, 127, 128, 191, 200, 254, 255]:
            exp = js_round(a * m / 255.0)
            res = run("--blend", str(a), str(m))
            assert res.returncode == 0 and int(res.stdout.strip()) == exp, (a, m, res.stdout, exp)
            checked += 1
    for vis, chg in [(0, 0), (10, 0), (400, 1), (400, 2), (400, 396), (400, 397), (100, 50), (100, 99), (100, 100)]:
        exp = 1 if (vis > 0 and chg / vis >= 0.005 and chg / vis <= 0.99) else 0
        res = run("--ratio-valid", str(vis), str(chg))
        assert res.returncode == 0 and int(res.stdout.strip()) == exp, (vis, chg, res.stdout, exp)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--blend", "256", "1").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
