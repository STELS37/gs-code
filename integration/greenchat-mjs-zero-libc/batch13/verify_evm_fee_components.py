#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_evm_fee_components.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_eval(chain_id, gas_limit, gas_price, raw_l1=0, raw_op=0):
    if chain_id in (10, 8453, 42220):
        model = "op_stack"
    elif chain_id in (1, 56, 137, 42161, 43114):
        model = "execution"
    else:
        model = "null"
    ok = 1 if (model != "null" and gas_limit > 0 and gas_price > 0) else 0
    ex = gas_limit * gas_price
    l1 = (raw_l1 * 5 + 3) // 4 if model == "op_stack" else 0
    op = (raw_op * 5 + 3) // 4 if model == "op_stack" else 0
    return f"{ok} {model} {ex} {l1} {op} {ex + l1 + op}"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr
    chains = [1, 10, 56, 137, 8453, 42161, 42220, 43114, 999, 0]
    l1_vals = [0, 1, 2, 3, 4, 100, 99999, 123456789]
    parity = 0
    for c in chains:
        for l1 in l1_vals:
            r = run("--eval", str(c), "21000", "1000000", str(l1), "777")
            assert r.returncode == 0, r.stderr
            exp = ref_eval(c, 21000, 1000000, l1, 777)
            assert r.stdout.strip() == exp, f"chain={c} l1={l1}: got={r.stdout.strip()} exp={exp}"
            parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--eval", "1", "2", "3").returncode == 2; neg += 1
    assert run("--eval", "abc", "1", "1", "0", "0").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
