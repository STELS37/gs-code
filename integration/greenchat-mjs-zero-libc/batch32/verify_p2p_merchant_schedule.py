#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_p2p_merchant_schedule.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_tz(raw):
    s = raw.strip()
    if not s or len(s) > 80: return "ERR"
    if s[0] in ("+", "-"): return "ERR"
    if s.lower().startswith("etc/gmt"): return "ERR"
    return f"OK:{len(s)}"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for tz in ["  UTC  ", "Europe/Berlin", "America/New_York", "", "   ", " " * 81,
               "+03:00", "-0500", "+03", "Etc/GMT+3", "etc/gmt-12"]:
        assert run("--tz-check", tz).stdout.strip() == ref_tz(tz); parity += 1
    for wd, s, e in [(1, 540, 1080), (5, 0, 1440), (0, 0, 60), (8, 0, 60), (1, 600, 600), (1, 700, 600), (1, 0, 1441)]:
        exp = "1" if (1 <= wd <= 7 and 0 <= s < e <= 1440) else "0"
        assert run("--window-ok", str(wd), str(s), str(e)).stdout.strip() == exp; parity += 1
    for s, e, c in [(540, 1080, 539), (540, 1080, 540), (540, 1080, 570), (540, 1080, 1079), (540, 1080, 1080)]:
        exp = "1" if s <= c < e else "0"
        assert run("--in-window", str(s), str(e), str(c)).stdout.strip() == exp; parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--window-ok", "x", "0", "60").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
