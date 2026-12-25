#!/usr/bin/env python3
import os, subprocess
DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_finance_technical_preflight.elf")
def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)
def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout
    parity = 0
    for vec, exp in [
        ([1,1,1,1,1,1,1,1,0], 0),
        ([0,1,1,1,1,1,1,1,0], 1),
        ([1,0,1,1,1,1,1,1,0], 2),
        ([1,1,0,0,1,1,1,1,1], 4|8|256),
        ([1,0,0,0,0,0,0,0,1], 2|4|8|16|32|64|128|256),
    ]:
        r = run_elf("--rail-mask", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1
    for vec, exp in [
        ([0], 1),
        ([1, 1,1,1,1,1,1,1,1,0], 1),
        ([2, 1,1,1,1,1,1,1,1,0, 1,1,1,1,1,1,1,1,0], 1),
        ([2, 1,1,1,1,1,1,1,1,0, 1,1,1,1,1,1,1,0,0], 0),
        ([5], -1),
    ]:
        r = run_elf("--all-ready", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1
    neg = 0
    for bad in [[], ["--bogus"], ["--rail-mask", "x"]]:
        assert run_elf(*bad).returncode != 0; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")
if __name__ == "__main__":
    main()
