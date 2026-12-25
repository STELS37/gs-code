#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_yield_margin_retention.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr

    base = [1000, 400, 900, 100, 150, 50, 7000, 50, 300, 100, 800, 50, 100000, 50000, 50, 1, 8000, 950]
    cases = [
        (base, 1800, 0),
        (base[:15]+[0]+base[16:], 0, 2|32),           # missing forecast
        (base[:17]+[1100], 0, 4|32),                  # future forecast
        (base[:17]+[600], 0, 8|32),                   # stale forecast
        (base[:9]+[10]+base[10:], 2520, 1),           # low premium
        (base[:12]+[0]+base[13:], 0, 128),            # zero aum
        (base[:10], -1, -1),                          # short vector
    ]
    parity = 0
    for vec, exp_res, exp_mask in cases:
        rr = run_elf("--residual", *vec)
        rm = run_elf("--blocker-mask", *vec)
        assert rr.returncode == 0 and int(rr.stdout.strip()) == exp_res, (exp_res, rr.stdout)
        assert rm.returncode == 0 and int(rm.stdout.strip()) == exp_mask, (exp_mask, rm.stdout)
        parity += 2

    neg = 0
    for bad in [[], ["--bogus"], ["--residual", "bad"]]:
        assert run_elf(*bad).returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
