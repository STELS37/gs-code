#!/usr/bin/env python3
import os, subprocess
DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_capital_liquidity_stress.elf")
def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)
def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout
    base = [1000, 950, 100, 500000, 200000, 300000,300000,300000,300000,300000,300000, 50000,50000,50000,50000,50000,50000, 5000,5000,5000,5000,5000,5000]
    cases = [
        (base, 500000, 0),
        (base[:1]+[800]+base[2:], 0, 1),          # stale snapshot
        (base[:5]+[-1]+base[6:], 0, 2|128),       # negative h0 headroom
        (base[:4]+[600000]+base[5:], 500000, 128|256|512|1024|2048|4096|8192), # exceeds dep & residuals
        (base[:11]+[60000, 50000]+base[13:], -1, -1), # non-monotonic outflow
        (base[:10], -1, -1),
    ]
    parity = 0
    for vec, exp_ms, exp_vm in cases:
        rm = run_elf("--max-safe", *vec)
        rv = run_elf("--verdict-mask", *vec)
        assert rm.returncode == 0 and int(rm.stdout.strip()) == exp_ms, (exp_ms, rm.stdout)
        assert rv.returncode == 0 and int(rv.stdout.strip()) == exp_vm, (exp_vm, rv.stdout)
        parity += 2
    neg = 0
    for bad in [[], ["--bogus"], ["--max-safe", "bad"]]:
        assert run_elf(*bad).returncode != 0; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")
if __name__ == "__main__":
    main()
