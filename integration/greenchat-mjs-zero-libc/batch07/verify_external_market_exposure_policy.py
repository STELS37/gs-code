#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_external_market_exposure_policy.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr

    buy_ok = [1000, 500, 1000000, 60000, 0, 100, 10000, 5000, 8000, 5000, 1000, 0, 200]
    cases = [
        (buy_ok, 2, 77000),
        (buy_ok[:11]+[1, 300], 1, 22000),            # sell risk-reducing
        (buy_ok[:11]+[1, 2000], 10, -1),              # sell exceeds liability
        (buy_ok[:7]+[1100]+buy_ok[8:], 11, 77000),    # gross liability limit
        (buy_ok[:3]+[1000]+buy_ok[4:], 12, 77000),    # under-reserved
        (buy_ok[:4]+[750000]+buy_ok[5:], 13, 77000),  # util already exceeded
        (buy_ok[:4]+[730000]+buy_ok[5:], 14, 77000),  # hedge reserve limit
        (buy_ok[:9]+[100]+buy_ok[10:], 15, 77000),    # single trade limit
        (buy_ok[:10], -1, -1),                        # short vector
    ]
    parity = 0
    for vec, exp_d, exp_r in cases:
        rd = run_elf("--decision", *vec)
        rr = run_elf("--reserve-after", *vec)
        assert rd.returncode == 0 and int(rd.stdout.strip()) == exp_d, (exp_d, rd.stdout)
        assert rr.returncode == 0 and int(rr.stdout.strip()) == exp_r, (exp_r, rr.stdout)
        parity += 2

    neg = 0
    for bad in [[], ["--bogus"], ["--decision", "bad"]]:
        assert run_elf(*bad).returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
