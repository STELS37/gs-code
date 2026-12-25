#!/usr/bin/env python3
"""Differential parity verifier for batch45 (verify-external-market-quote-policy.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_external_market_quote_policy.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ceil_div(v, d):
    return 0 if v == 0 else ((v - 1) // d) + 1

def oracle(risk, venue, slip, max_spread, max_age, now, obs, bid, ask):
    if not (0 <= risk <= 5000) or not (0 <= venue <= 5000) or not (0 <= slip <= 5000): return 1
    if not (1 <= max_spread <= 5000): return 2
    if not (1 <= max_age <= 3600): return 3
    prot = risk + venue + slip
    if not (1 <= prot <= 9999): return 4
    if now < 0 or obs < 0: return 5
    if obs > now: return 6
    if now - obs > max_age: return 7
    if bid <= 0 or ask <= 0: return 8
    if bid > ask: return 9
    mid = (ask + bid) // 2
    if ceil_div((ask - bid) * 10000, mid) > max_spread: return 10
    return 0

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    cases = [
        (300, 10, 20, 200, 60, 1700000000, 1700000000, 1000000, 1005000),
        (300, 10, 20, 50, 60, 1700000000, 1699999940, 1000000, 1000000),
        (1, 0, 0, 1, 1, 100, 99, 100000, 100000),
        (0, 5000, 4999, 5000, 3600, 1700000000, 1699996400, 1000000, 1400000),
        (-1, 10, 20, 200, 60, 1000, 1000, 1000, 1001),
        (5001, 10, 20, 200, 60, 1000, 1000, 1000, 1001),
        (10, -1, 20, 200, 60, 1000, 1000, 1000, 1001),
        (10, 10, 5001, 200, 60, 1000, 1000, 1000, 1001),
        (10, 10, 10, 0, 60, 1000, 1000, 1000, 1001),
        (10, 10, 10, 5001, 60, 1000, 1000, 1000, 1001),
        (10, 10, 10, 200, 0, 1000, 1000, 1000, 1001),
        (10, 10, 10, 200, 3601, 1000, 1000, 1000, 1001),
        (0, 0, 0, 200, 60, 1000, 1000, 1000, 1001),
        (5000, 5000, 0, 200, 60, 1000, 1000, 1000, 1001),
        (4000, 4000, 2000, 200, 60, 1000, 1000, 1000, 1001),
        (100, 10, 10, 200, 60, -1, 0, 1000, 1001),
        (100, 10, 10, 200, 60, 100, -1, 1000, 1001),
        (100, 10, 10, 200, 60, 100, 101, 1000, 1001),
        (100, 10, 10, 200, 60, 100, 39, 1000, 1001),
        (100, 10, 10, 200, 60, 100, 100, 0, 1000),
        (100, 10, 10, 200, 60, 100, 100, 1000, 0),
        (100, 10, 10, 200, 60, 100, 100, -5, 1000),
        (100, 10, 10, 200, 60, 100, 100, 1001, 1000),
        (100, 10, 10, 100, 60, 100, 100, 1000, 1010),
        (100, 10, 10, 99, 60, 100, 100, 1000, 1010),
        (100, 10, 10, 100, 60, 100, 100, 995, 1005),
        (100, 10, 10, 100, 60, 100, 100, 994, 1005),
        (100, 10, 10, 1, 60, 100, 100, 10000, 10001),
        (100, 10, 10, 1, 60, 100, 100, 9999, 10000),
        (100, 10, 10, 200, 60, 100, 100, 1, 100),
    ]
    checked = 0
    for c in cases:
        res = run("--status", *[str(x) for x in c])
        exp = str(oracle(*c))
        assert res.returncode == 0 and res.stdout.strip() == exp, (c, res.stdout, exp)
        checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--status", "1").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
