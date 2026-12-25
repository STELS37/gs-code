#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_yield_benchmark_shadow.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr

    row = [1000, 950, 960, 100, 50, 10, 0, 500000, 100000, 1, 1]
    parity = 0
    for vec, exp in [
        (row, 0),
        (row[:6]+[1]+row[7:], 16),                  # promo
        (row[:1]+[1050, 1060]+row[3:], 1|2),        # future obs & fetched
        (row[:1]+[800, 810]+row[3:], 4),            # stale obs
        (row[:2]+[1010]+row[3:], 8),                # lag > max_lag
        (row[:7]+[0]+row[8:], 32|64),               # zero cap < min_cap
        (row[:9]+[2]+row[10:], 128),                # liquidity mismatch
        (row[:9]+[0]+row[10:], -1),                 # invalid row_liq
    ]:
        r = run_elf("--row-mask", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1

    for vec, exp in [
        ([3, 2, 2, 2, 100, 3, 400, 450, 480], 0),
        ([1, 2, 1, 2, 100, 2, 400, 600, 0], 1|2|4),
        ([3, 2, 2, 2, 100, 1, 400, 900, 900], 0),
        ([3, 2, 2, 2, 100, 4, 400, 450, 480], -1),
    ]:
        r = run_elf("--readiness-mask", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1

    neg = 0
    for bad in [[], ["--bogus"], ["--row-mask", "x"]]:
        assert run_elf(*bad).returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
