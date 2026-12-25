#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_capital_risk_gates.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=6/6" in r.stdout, r.stdout + r.stderr

    base = [
        5000, 3000, 3000, 2000, 1000000, 1500000, 50, 15,
        10000000, 4000000, 1000000, 500000, 500000, 200000,
        0, 20, 1, 1, 1, 1, 1, 1, 500000, 1
    ]
    parity = 0
    for vec, exp_mask, exp_lim in [
        (base, 0, 1000000),
        (base[:7]+[127]+base[8:14]+[4]+base[15:], 4096, 0),
        (base[:7]+[127]+base[8:14]+[5]+base[15:], 4096, 0),
        (base[:7]+[127]+base[8:14]+[6]+base[15:], 4096, 0),
        (base[:7]+[1]+base[8:14]+[2]+base[15:], 8192, 0),
        (base[:15]+[51]+base[16:], 16384, 0),
        (base[:16]+[0]+base[17:], 2, 0),
        (base[:17]+[0]+base[18:], 4, 0),
        (base[:23]+[0], -1, -1),
        (base[:22], -1, -1),
        (base[:9]+[300000]+base[10:], 32768, 0),
        (base[:22]+[1500000, 1], 65536 | 131072, 0),
    ]:
        rm = run_elf("--blocker-mask", *vec)
        rl = run_elf("--shadow-limit", *vec)
        assert rm.returncode == 0 and int(rm.stdout.strip()) == exp_mask, (exp_mask, rm.stdout)
        assert rl.returncode == 0 and int(rl.stdout.strip()) == exp_lim, (exp_lim, rl.stdout)
        parity += 2

    neg = 0
    for bad in [[], ["--bogus"], ["--blocker-mask", "x"]]:
        r = run_elf(*bad)
        assert r.returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
