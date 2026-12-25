#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_dex_spot_costs.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr

    gcoin = [15000, 100, 100, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 1, 5, 2, 0, 0, 1]
    stable = [15000, 100, 100, 10, 0, 1, 50, 10, 0, 0, 0, 0, 100, 10, 1, 5, 2, 1000, 2000, 2]
    bad_share = gcoin[:17] + [6000, 5000, 1]
    bad_fc = gcoin[:19] + [4]
    bad_ac = gcoin[:5] + [3] + gcoin[6:]
    bad_taker = gcoin[:1] + [10000] + gcoin[2:]
    bad_val = gcoin[:13] + [0] + gcoin[14:]

    parity = 0
    # gcoin: fee=150, ear=125, net=100, app=0, fail=0, infra=5, partner=2 => 232
    # stable: fee=150, ear=ceil(150*2000/10000)=30, net=100, app=50, fail=10, infra=5, partner=2+15=17 => 212
    for vec, exp_ear, exp_tot in [
        (gcoin, 125, 232),
        (stable, 30, 212),
        (bad_share, -1, -1),
        (bad_fc, -1, -1),
        (bad_ac, -1, -1),
        (bad_taker, -1, -1),
        (bad_val, -1, -1),
        (gcoin[:18], -1, -1),
    ]:
        re = run_elf("--earmarked-fee", *vec)
        rt = run_elf("--total-budget", *vec)
        assert re.returncode == 0 and int(re.stdout.strip()) == exp_ear, (exp_ear, re.stdout)
        assert rt.returncode == 0 and int(rt.stdout.strip()) == exp_tot, (exp_tot, rt.stdout)
        parity += 2

    neg = 0
    for bad in [[], ["--bogus"], ["--total-budget", "notanint"]]:
        r = run_elf(*bad)
        assert r.returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
