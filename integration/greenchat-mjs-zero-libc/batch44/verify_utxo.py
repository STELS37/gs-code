#!/usr/bin/env python3
"""Differential parity verifier for batch44 (verify-utxo.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_utxo.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle_fee(inp, out, rate, dust=546, in_vb=68, out_vb=31, ov_vb=11):
    if inp < 1 or out < 1 or rate < 1 or dust < 0 or in_vb < 1 or out_vb < 1 or ov_vb < 1:
        return "ERR"
    return str(rate * (ov_vb + inp * in_vb + out * out_vb))

def oracle_select(vals, amt, rate, dust=546, in_vb=68, out_vb=31, ov_vb=11):
    if amt <= 0 or not vals:
        return "ERR"
    total = 0
    for idx, v in enumerate(vals, 1):
        total += v
        f2 = rate * (ov_vb + idx * in_vb + 2 * out_vb)
        chg = total - amt - f2
        if chg >= dust:
            return f"OK:{idx}:{f2}:{chg}"
        f1 = rate * (ov_vb + idx * in_vb + out_vb)
        rem = total - amt - f1
        if 0 <= rem < dust:
            return f"OK:{idx}:{total - amt}:0"
    return "ERR"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    for inp, out, rate, dust, ivb, ovb, ovh in [
        (1, 1, 1, 546, 68, 31, 11), (1, 2, 15, 546, 68, 31, 11),
        (5, 2, 42, 546, 68, 31, 11), (2, 2, 10, 546, 68, 31, 11),
        (0, 2, 10, 546, 68, 31, 11), (1, 0, 10, 546, 68, 31, 11),
        (1, 2, 0, 546, 68, 31, 11), (1, 2, 10, -1, 68, 31, 11),
        (1, 2, 10, 546, 0, 31, 11),
    ]:
        res = run("--fee", str(inp), str(out), str(rate), str(dust), str(ivb), str(ovb), str(ovh))
        assert res.returncode == 0 and res.stdout.strip() == oracle_fee(inp, out, rate, dust, ivb, ovb, ovh)
        checked += 1

    vals = [50000, 50000, 50000, 10000, 3000]
    for amt, rate in [(0, 10), (1000, 10), (48000, 10), (48500, 10), (100000, 15), (158000, 10), (200000, 10)]:
        res = run("--select", str(amt), str(rate), "546", "68", "31", "11", *[str(x) for x in vals])
        exp = oracle_select(vals, amt, rate)
        assert res.returncode == 0 and res.stdout.strip() == exp, (amt, rate, res.stdout, exp)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--fee", "1").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
