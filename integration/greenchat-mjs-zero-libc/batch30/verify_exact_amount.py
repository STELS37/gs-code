#!/usr/bin/env python3
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_exact_amount.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_parse(s):
    return "OK" if (len(s) <= 4096 and re.fullmatch(r"0|-?[1-9][0-9]*", s)) else "ERR"

def ref_i64(s):
    if ref_parse(s) != "OK": return "ERR"
    v = int(s)
    return "OK" if (-2**63 <= v <= 2**63 - 1) else "ERR"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for s in ["0", "1", "-1", "42", "-9223372036854775808", "9223372036854775807",
              "9" * 4096, "9" * 4097, "", "-0", "00", "01", "+1", "1.0", " 1", "1 ", "1a", "-"]:
        assert run("--parse-int", s).stdout.strip() == ref_parse(s); parity += 1
    for s in ["0", "1", "-1", "9223372036854775807", "9223372036854775808",
              "-9223372036854775808", "-9223372036854775809", "99999999999999999999"]:
        assert run("--i64", s).stdout.strip() == ref_i64(s); parity += 1
    for s, exp in [("0", "1"), ("18", "1"), ("255", "1"), ("256", "0"), ("-1", "0"), ("", "0")]:
        assert run("--scale-ok", s).stdout.strip() == exp; parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--i64").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
