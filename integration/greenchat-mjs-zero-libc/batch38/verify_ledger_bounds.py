#!/usr/bin/env python3
"""Differential parity verifier for batch38 (verify-ledger-bounds.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_ledger_bounds.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    for val, exp in [
        (-1, 0), (0, 0), (1, 1), (42, 1), (9007199254740991, 1),
        (9223372036854775807, 1), (9223372036854775808, 0),
        (-9223372036854775808, 0), (-9223372036854775809, 0),
    ]:
        res = run("--money-bigint", str(val))
        assert res.returncode == 0 and res.stdout.strip() == str(exp), (val, res.stdout)
        checked += 1
    for other in ["null", "undefined", "0", "1", "str1"]:
        res = run("--money-other", other)
        assert res.returncode == 0 and res.stdout.strip() == "0"
        checked += 1
    for raw, exp in [
        ("-1", "ERR"), ("0", "ERR"), ("1", "OK:1"), ("42", "OK:42"),
        ("1.5", "ERR"), ("NaN", "ERR"), ("Infinity", "ERR"), ("-Infinity", "ERR"),
        ("9007199254740991", "OK:9007199254740991"),
        ("9007199254740992", "ERR"),
        ("9223372036854775807", "ERR"),
        ("9223372036854775808", "ERR"),
    ]:
        res = run("--rowid", raw)
        assert res.returncode == 0 and res.stdout.strip() == exp, (raw, res.stdout)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--rowid").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
