#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_yield_benchmark_shadow.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_row(as_of, obs, fetched, max_age, max_lag, max_skew, promo, cap, min_cap, row_liq, pol_liq):
    if (as_of < 0 or obs < 0 or fetched < obs or max_age < 0 or max_lag < 0 or
            max_skew < 0 or cap < 0 or min_cap < 0 or
            row_liq < 1 or row_liq > 3 or pol_liq < 0 or pol_liq > 3):
        return -1
    return (
        (1 if obs > as_of + max_skew else 0)
        + (2 if fetched > as_of + max_skew else 0)
        + (4 if (as_of >= obs and as_of - obs > max_age) else 0)
        + (8 if fetched - obs > max_lag else 0)
        + (16 if promo != 0 else 0)
        + (32 if cap <= 0 else 0)
        + (64 if cap < min_cap else 0)
        + (128 if (pol_liq != 0 and row_liq != pol_liq) else 0)
    )


def py_ready(sources, min_sources, domains, min_domains, max_spread, cnt, a0, a1, a2):
    if (sources < 0 or min_sources < 1 or domains < 0 or min_domains < 1 or
            max_spread < 0 or max_spread > 100000 or cnt < 0 or cnt > 3 or
            a0 < 0 or a0 > 100000 or a1 < 0 or a1 > 100000 or a2 < 0 or a2 > 100000):
        return -1
    b_src = 1 if sources < min_sources else 0
    b_dom = 2 if domains < min_domains else 0
    if cnt <= 1:
        spread = 0
    elif cnt == 2:
        spread = max(a0, a1) - min(a0, a1)
    else:
        spread = max(a0, a1, a2) - min(a0, a1, a2)
    b_spr = 4 if (cnt >= 2 and spread > max_spread) else 0
    return b_src + b_dom + b_spr


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", f"selftest failed: {rc} {out}"

    parity = 0
    for args in [
        (1000, 990, 995, 60, 30, 10, 0, 1000, 500, 1, 1),
        (1000, 990, 995, 60, 30, 10, 1, 1000, 500, 1, 1),
        (1000, 1020, 1025, 60, 30, 10, 0, 0, 500, 2, 1),
        (1000, 900, 950, 60, 30, 10, 1, 100, 500, 1, 0),
        (1000, 990, 980, 60, 30, 10, 0, 1000, 500, 1, 1),
        (1000, 990, 995, 60, 30, 10, 0, 1000, 500, 0, 1),
    ]:
        exp = py_row(*args)
        rc, out, _ = run("row", *(str(x) for x in args))
        assert rc == (0 if exp == 0 else 1) and out == str(exp), f"row mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    for args in [
        (3, 2, 2, 2, 50, 3, 400, 420, 450),
        (1, 2, 1, 2, 50, 3, 400, 420, 480),
        (2, 2, 2, 2, 50, 2, 500, 550, 999),
        (2, 2, 2, 2, 10, 1, 500, 900, 900),
        (2, 2, 2, 2, 50, 4, 500, 500, 500),
        (2, 0, 2, 2, 50, 2, 500, 500, 500),
    ]:
        exp = py_ready(*args)
        rc, out, _ = run("ready", *(str(x) for x in args))
        assert rc == (0 if exp == 0 else 1) and out == str(exp), f"ready mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("row", "1"), ("ready", "1", "2"), ("row", "x", "1", "1", "1", "1", "1", "0", "1", "1", "1", "1")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
