#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_fee_policy.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for k in ["gcoin", "stable", "gfiat", "demo", "crypto", "unknown", "", "GCOIN"]:
        exp = k if k in ("gcoin", "stable", "demo") else "other"
        assert run("--class", k).stdout.strip() == exp; parity += 1
    for cls in ["gcoin", "stable", "demo", "other"]:
        for fee in [-5, 0, 1, 5, 6, 149, 150, 151, 1000000000, 987654321987654]:
            if fee <= 0:
                tf, tr = 0, 0
            elif cls == "demo":
                tf, tr = fee, 0
            else:
                tr = fee // (6 if cls == "gcoin" else 5)
                tf = fee - tr
            r = run("--split-fee", cls, str(fee))
            assert r.returncode == 0 and r.stdout.strip() == f"{tf} {tr}"
            if fee > 0: assert tf + tr == fee
            parity += 1
    for cost in [0, 1, 150, 10000, 123456789012345, 5000000000000000]:
        for bp in [0, 100, 2500, 5000]:
            for fl in [0, 500, 2000000000]:
                exp = max(fl, cost + (cost * bp) // 10000)
                r = run("--wd-total", str(cost), str(bp), str(fl))
                assert r.returncode == 0 and r.stdout.strip() == str(exp)
                parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--wd-total", "-1", "0", "0").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
