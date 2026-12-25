#!/usr/bin/env python3
"""Differential parity verifier for batch39 (verify-telegram-compat.mjs)."""
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_telegram_compat.elf")
MAX_SAFE = 9007199254740991

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle_str(s):
    if not re.fullmatch(r"[1-9][0-9]*", s):
        return "NULL"
    v = int(s)
    return s if 0 < v <= MAX_SAFE else "NULL"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    str_cases = [
        "", "0", "00", "01", "+1", "-1", " 1", "1 ", "1e3", "0x10", "1.0", "1_000", "abc", "12a",
        "1", "9", "10", "42", "123456789", "9007199254740990", "9007199254740991",
        "9007199254740992", "9007199254740999", "9999999999999999", "10000000000000000",
        "99999999999999999999", "\u0661\u0662\u0663", "1\n",
    ]
    for s in str_cases:
        res = run("--id-str", s)
        assert res.returncode == 0 and res.stdout.strip() == oracle_str(s), (s, res.stdout)
        checked += 1
    for n in ["0", "-1", "1", "42", "9007199254740991", "9007199254740992", "1.5", "NaN", "Infinity"]:
        res = run("--id-num", n)
        assert res.returncode == 0 and res.stdout.strip() == oracle_str(n), (n, res.stdout)
        checked += 1
    for o in ["null", "undefined", "obj", "arr", "123n"]:
        res = run("--id-other", o)
        assert res.returncode == 0 and res.stdout.strip() == "NULL"
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--id-str").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
