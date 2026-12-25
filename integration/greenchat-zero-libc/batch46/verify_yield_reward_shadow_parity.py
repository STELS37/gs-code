#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_yield_reward_shadow.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_eval(p):
    dt1, b1, v1, p1, dt2, b2, v2, p2, init_r = p
    if (not (0 <= dt1 <= 31536000) or not (0 <= b1 <= 20000) or not (0 <= v1 <= 20000) or
            not (0 <= p1 <= 5000000) or not (0 <= dt2 <= 31536000) or not (0 <= b2 <= 20000) or
            not (0 <= v2 <= 20000) or not (0 <= p2 <= 5000000) or not (0 <= init_r <= 100000000)):
        return -1, -1
    denom = 315360000000
    num1 = p1 * (dt1 * (b1 + v1))
    rew1, rem1 = divmod(num1, denom)
    num2 = rem1 + p2 * (dt2 * (b2 + v2))
    rew2, rem2 = divmod(num2, denom)
    return init_r + rew1 + rew2, rem2


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=2/2", f"selftest failed: {rc} {out}"

    parity = 0
    for p in [
        (31536000, 1000, 0, 100000, 0, 0, 0, 0, 50),
        (1000, 500, 250, 1000000, 2000, 500, 500, 1000000, 0),
        (31536000, 20000, 20000, 5000000, 31536000, 20000, 20000, 5000000, 100000000),
        (1, 1, 0, 1, 1, 1, 0, 1, 0),
        (-1, 0, 0, 0, 0, 0, 0, 0, 0),
        (0, 20001, 0, 0, 0, 0, 0, 0, 0),
    ]:
        acc, rem = py_eval(p)
        rc, out, _ = run("eval", *(str(x) for x in p))
        assert rc == (0 if acc >= 0 else 1) and out == f"{acc},{rem}", f"mismatch {p}: {rc} {out} vs {acc},{rem}"
        parity += 1

    neg = 0
    for bad in [(), ("eval", "1"), ("eval", "x", "0", "0", "0", "0", "0", "0", "0", "0")]:
        rc, _, _ = run(*bad)
        assert rc == 2
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
