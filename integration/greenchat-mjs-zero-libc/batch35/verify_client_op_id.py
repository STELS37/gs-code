#!/usr/bin/env python3
"""Differential parity verifier for batch35 (verify-client-op-id.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_client_op_id.elf")

JS_WS = set("\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle(raw, max_len, min_len):
    if not isinstance(raw, str):
        return "NULL"
    if not (isinstance(min_len, int) and isinstance(max_len, int)) or min_len < 1 or max_len < min_len:
        return "ERR"
    if len(raw) < min_len or len(raw) > max_len:
        return "NULL"
    if raw[0] in JS_WS or raw[-1] in JS_WS:
        return "NULL"
    return f"OK:{raw}"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    inputs = [
        None, 123, "", " ", "a", "op-123", "op 123", " op-123", "op-123 ",
        "\top-123", "op-123\n", "\u00a0op", "op\u3000", "\ufeffop", "a" * 64, "a" * 65,
    ]
    bounds = [(64, 1), (10, 3), (0, 1), (5, 0), (3, 5), (1.5, 1)]
    checked = 0
    for raw in inputs:
        for max_l, min_l in bounds:
            exp = oracle(raw, max_l, min_l)
            if not isinstance(raw, str):
                res = run("--exact-nonstring", str(max_l), str(min_l))
            else:
                res = run("--exact", raw, str(max_l), str(min_l))
            assert res.returncode == 0, res.stderr
            assert res.stdout[:-1] == exp, (raw, max_l, min_l, res.stdout, exp)
            checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--exact", "op", "64").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
