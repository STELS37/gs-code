#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_dex_spot_economics.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=6/6" in r.stdout, r.stdout + r.stderr

    elig = [10000, 10000, 100, 200, 120, 100, 0, 0, 0, 1, 0, 100, 200, 50, 20, 10, 10, 5, 4]
    parity = 0
    for vec, exp_reason, exp_mc in [
        (elig, 0, 1),
        (elig[:18]+[5], 6, 0),
        (elig[:18]+[6], 6, -1),
        (elig[:10]+[1]+elig[11:], 0, 81),  # customer pays native 80
        (elig[:3]+[120]+elig[4:], 1, 1),    # quote_expired
        (elig[:7]+[1, 9950]+elig[9:], 3, 1), # customer_limit (min_net=9900 < 9950)
        (elig[:9]+[0]+elig[10:], 4, -1000000000), # costs_unknown
        (elig[:12]+[120]+elig[13:], 5, 1),  # costs_expired
        (elig[:1]+[10001]+elig[2:], -1, -1000000000), # minBuy > buy
        (elig[:5]+[10000]+elig[6:], -1, -1000000000), # takerBp == 10000
        (elig[:10]+[2]+elig[11:], -1, -1000000000),   # payerCode == 2
        (elig[:10], -1, -1000000000),                 # short vector
    ]:
        rr = run_elf("--reason", *vec)
        rm = run_elf("--min-contribution", *vec)
        assert rr.returncode == 0 and int(rr.stdout.strip()) == exp_reason, (exp_reason, rr.stdout)
        assert rm.returncode == 0 and int(rm.stdout.strip()) == exp_mc, (exp_mc, rm.stdout)
        parity += 2

    neg = 0
    for bad in [[], ["--bogus"], ["--reason", "xyz"]]:
        r = run_elf(*bad)
        assert r.returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
