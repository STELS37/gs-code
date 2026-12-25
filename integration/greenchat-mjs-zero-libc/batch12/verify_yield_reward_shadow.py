#!/usr/bin/env python3
import os, subprocess
DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_yield_reward_shadow.elf")
def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)
def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout
    checks = [
        ([31536000, 1000, 0, 100000, 0, 0, 0, 0, 0], 10000, 0),
        ([15768000, 1000, 0, 100000, 15768000, 1000, 0, 100000, 50], 10050, 0),
        ([1, 1, 0, 1, 1, 1, 0, 1, 0], 0, 2),
        ([0, 0, 0, 0, 0, 0, 0, 0, 123], 123, 0),
        ([-1, 0, 0, 0, 0, 0, 0, 0, 0], -1, -1),
        ([1, 2, 3], -1, -1),
    ]
    parity = 0
    for vec, exp_a, exp_r in checks:
        ra = run_elf("--accrued", *vec)
        rr = run_elf("--remainder", *vec)
        assert ra.returncode == 0 and int(ra.stdout.strip()) == exp_a, (exp_a, ra.stdout)
        assert rr.returncode == 0 and int(rr.stdout.strip()) == exp_r, (exp_r, rr.stdout)
        parity += 2
    neg = 0
    for bad in [[], ["--bogus"], ["--accrued", "x"]]:
        assert run_elf(*bad).returncode != 0; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")
if __name__ == "__main__":
    main()
