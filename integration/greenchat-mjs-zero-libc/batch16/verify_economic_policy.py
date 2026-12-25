#!/usr/bin/env python3
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_economic_policy.elf")

FALLBACK = [80, 0, 5000, 100, 100, 100, 0, 300]
MAXV     = [9999, 0, 10000, 10000, 10000, 10000, 10000, 10000]

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_env(idx, is_undef, raw):
    fb, mx = FALLBACK[idx], MAXV[idx]
    if is_undef: return fb
    s = raw.strip()
    if s == "": return 0 if (0 <= mx) else fb
    if not re.fullmatch(r"[+-]?[0-9]+", s): return fb
    v = int(s)
    return v if 0 <= v <= mx else fb

def ref_withdraw(is_undef, raw):
    if is_undef: return 5000
    s = raw.strip()
    if not re.fullmatch(r"[0-9]{1,5}", s): return 5000
    v = int(s)
    return v if v <= 10000 else 5000

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=8/8" in r.stdout, r.stdout + r.stderr
    parity = 0
    vals = [(True, ""), (False, ""), (False, "0"), (False, "50"), (False, "9999"),
            (False, "10000"), (False, "10001"), (False, "-1"), (False, "abc"), (False, "12.5")]
    for idx in range(8):
        for is_u, raw in vals:
            r = run("--env", str(idx), "undef" if is_u else "val", raw)
            assert r.returncode == 0
            assert r.stdout.strip() == str(ref_env(idx, is_u, raw)), (idx, is_u, raw, r.stdout.strip())
            parity += 1
    for is_u, raw in [(True, ""), (False, ""), (False, "0"), (False, "  2500 "),
                      (False, "10000"), (False, "10001"), (False, "99999"), (False, "100000"), (False, "-5"), (False, "abc")]:
        r = run("--withdraw", "undef" if is_u else "val", raw)
        assert r.returncode == 0
        assert r.stdout.strip() == str(ref_withdraw(is_u, raw)), (is_u, raw, r.stdout.strip())
        parity += 1
    assets = ["GUSD", "USDT", "USDC", "BTC", "GCN", ""]
    for a in assets:
        r = run("--reserve", a)
        assert r.returncode == 0 and r.stdout.strip() == ("1" if a in ("USDT", "USDC") else "0")
        parity += 1
        for b in assets:
            exp = 1 if ((a == "GUSD" and b in ("USDT", "USDC")) or (b == "GUSD" and a in ("USDT", "USDC"))) else 0
            r = run("--par", a, b)
            assert r.returncode == 0 and r.stdout.strip() == str(exp)
            parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--env", "0", "bad", "1").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
