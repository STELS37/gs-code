#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_finance_technical_preflight.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_rail(p):
    if p[0] != 1:
        return 1
    m = 0
    for idx, bit in [(1, 2), (2, 4), (3, 8), (4, 16), (5, 32), (6, 64), (7, 128)]:
        if p[idx] != 1:
            m += bit
    if p[8] != 0:
        m += 256
    return m


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", f"selftest failed: {rc} {out}"

    ok_r = [1, 1, 1, 1, 1, 1, 1, 1, 0]
    parity = 0
    for r in [
        ok_r,
        [0, 1, 1, 1, 1, 1, 1, 1, 0],
        [1, 0, 1, 1, 1, 1, 1, 1, 0],
        [1, 1, 0, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1],
    ]:
        exp = py_rail(r)
        rc, out, _ = run("rail", *(str(x) for x in r))
        assert rc == (0 if exp == 0 else 1) and out == str(exp), f"rail mismatch {r}: {rc} {out} vs {exp}"
        parity += 1

    # multi-rail `all`
    for n, rails, exp in [
        (0, [], 1),
        (1, [ok_r], 1),
        (2, [ok_r, ok_r], 1),
        (2, [ok_r, [1, 1, 1, 1, 1, 1, 1, 0, 0]], 0),
        (4, [ok_r, ok_r, ok_r, ok_r], 1),
    ]:
        flat = [str(x) for r in rails for x in r]
        rc, out, _ = run("all", str(n), *flat)
        assert rc == (0 if exp == 1 else 1) and out == str(exp), f"all mismatch n={n}: {rc} {out} vs {exp}"
        parity += 1

    # out of range n
    rc, out, _ = run("all", "5")
    assert rc == 1 and out == "-1", f"all n=5 failed: {rc} {out}"
    parity += 1

    neg = 0
    for bad in [(), ("rail", "1"), ("all", "1", "1"), ("rail", "x", "1", "1", "1", "1", "1", "1", "1", "0")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
