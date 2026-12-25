#!/usr/bin/env python3
"""Differential parity verifier for batch46 (verify-account-suspension.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_account_suspension.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle_verdict(has_s, s_at, has_u, u_val, u_safe, now):
    if not has_s: return 0
    temp = bool(has_u and u_safe and u_val > s_at)
    if temp and u_val <= now: return 0
    return 1 if temp else 2

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    checked = 0
    verdict_cases = [
        (0, 0, 0, 0, 1, 1700000000),
        (1, 1700000000, 0, 0, 1, 1700000500),
        (1, 1700000000, 1, 1700000000, 1, 1700000500),
        (1, 1700000000, 1, 1699999999, 1, 1700000500),
        (1, 1700000000, 1, 1700000100, 0, 1700000500),
        (1, 1700000000, 1, 1700001000, 1, 1700000500),
        (1, 1700000000, 1, 1700001000, 1, 1700000999),
        (1, 1700000000, 1, 1700001000, 1, 1700001000),
        (1, 1700000000, 1, 1700001000, 1, 1700001001),
        (1, 100, 1, 100, 1, 200),
    ]
    for c in verdict_cases:
        res = run("--verdict", *[str(x) for x in c])
        exp = str(oracle_verdict(*c))
        assert res.returncode == 0 and res.stdout.strip() == exp, (c, res.stdout, exp)
        checked += 1
    reason_cases = [
        ("", "NULL"),
        ("   \t\r\n\u00a0\u3000\ufeff ", "NULL"),
        ("  spam policy violation  ", "OK:spam policy violation"),
        ("a" * 500, "OK:" + "a" * 500),
        ("  " + "a" * 500 + "\t\n", "OK:" + "a" * 500),
        ("a" * 501, "ERR"),
        ("line1\nline2", "OK:line1\nline2"),
        ("\u2028reason\u2029", "OK:reason"),
    ]
    for inp, exp in reason_cases:
        res = run("--reason", inp)
        assert res.returncode == 0 and res.stdout[:-1] == exp, (inp, repr(res.stdout), repr(exp))
        checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--verdict", "1").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
