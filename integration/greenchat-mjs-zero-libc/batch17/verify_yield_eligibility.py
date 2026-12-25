#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_yield_eligibility.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_mask(a):
    pp, pv, en, eff, exp, now, am, js, sa, pa, ta, cm = a
    if not pp: return 1 << 0
    if not pv: return 1 << 1
    if exp >= 0 and exp <= eff: return 1 << 1
    if now < 0 or not ((cm >> 6) & 1): return 1 << 2
    m = 0
    if not en: m |= 1 << 3
    if now < eff: m |= 1 << 4
    if exp >= 0 and now >= exp: m |= 1 << 5
    if not am: m |= 1 << 6
    if js == 0: m |= 1 << 7
    elif js == 1: m |= 1 << 8
    if not sa: m |= 1 << 9
    if not pa: m |= 1 << 10
    if not ta: m |= 1 << 11
    if ((cm >> 0) & 1) and not ((cm >> 1) & 1): m |= 1 << 12
    if ((cm >> 2) & 1) and not ((cm >> 3) & 1): m |= 1 << 13
    if ((cm >> 4) & 1) and not ((cm >> 5) & 1): m |= 1 << 14
    return m

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    cases = [
        (0, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f),
        (1, 0, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 500, 1500, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, -1, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x3f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1000, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1999, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 2000, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 999, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 0, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, -1, 999999, 1, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 0, 2, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 0, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 1, 1, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 0, 1, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 0, 1, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 0, 0x7f),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7d),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x77),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x5f),
        (1, 1, 0, 1000, 2000, 2500, 0, 0, 0, 0, 0, 0x55),
        (1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x40),
    ]
    parity = 0
    for c in cases:
        r = run("--eval", *[str(x) for x in c])
        assert r.returncode == 0, r.stderr
        m = ref_mask(c)
        exp = f"{1 if m == 0 else 0} {m}"
        assert r.stdout.strip() == exp, (parity, r.stdout.strip(), exp)
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--eval", "1", "2").returncode == 2; neg += 1
    assert run("--eval", *["bad"] * 12).returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
