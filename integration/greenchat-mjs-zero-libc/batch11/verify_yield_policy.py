#!/usr/bin/env python3
import os, subprocess
DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_yield_policy.elf")
def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)
def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout
    checks = [
        ("--deployable", [100000, 10000, 5000, 2000, 1000], 83000),
        ("--deployable", [100000, 0, 0, 0, 2500], 75000),
        ("--deployable", [100, 0, 0, 0, 10001], -1),
        ("--target-apr", [400, 50, 25, 25, 600, 800, 100, 150], 500),
        ("--target-apr", [600, 100, 0, 0, 600, 800, 100, 150], 550),
        ("--user-reward", [10000, 8000, 500, 400, 1000, 1500], 7900),
        ("--platform-rev", [10000, 8000, 500, 400, 1000, 1500], 1500),
        ("--borrow-apr", [4000, 8000, 200, 400, 1000, 1500], 400),
        ("--borrow-apr", [9000, 8000, 200, 400, 1000, 1500], 1100),
        ("--borrow-apr", [10000, 8000, 200, 400, 1000, 1200], 1200),
    ]
    parity = 0
    for mode, vec, exp in checks:
        r = run_elf(mode, *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (mode, exp, r.stdout)
        parity += 1
    neg = 0
    for bad in [[], ["--bogus"], ["--deployable", "x"]]:
        assert run_elf(*bad).returncode != 0; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")
if __name__ == "__main__":
    main()
