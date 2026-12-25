#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_economic_policy.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_env(w, pr, sf, v):
    table = {
        0: (80, 0, 9999),
        1: (0, 0, 0),
        2: (5000, 0, 10000),
        3: (100, 0, 10000),
        4: (100, 0, 10000),
        5: (100, 0, 10000),
        6: (0, 0, 10000),
    }
    fb, lo, hi = table.get(w, (300, 0, 10000))
    if pr != 1:
        return fb
    return v if (sf == 1 and lo <= v <= hi) else fb


def py_withdraw(raw):
    t = raw.strip(" \t\n\r\v\f")
    if 1 <= len(t) <= 5 and t.isdigit():
        v = int(t)
        if 0 <= v <= 10000:
            return v
    return 5000


def py_reserve(a, b):
    a_res = 1 if a in (2, 3) else 0
    b_res = 1 if b in (2, 3) else 0
    par = 1 if ((a == 1 and b_res == 1) or (b == 1 and a_res == 1)) else 0
    return f"{a_res},{par}"


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=6/6", f"selftest failed: {rc} {out}"

    parity = 0
    for args in [
        (0, 1, 1, 120),
        (0, 1, 1, 10000),
        (1, 1, 1, 50),
        (2, 0, 1, 123),
        (3, 1, 0, 250),
        (4, 1, 1, 500),
        (5, 1, 1, -1),
        (6, 1, 1, 10000),
        (7, 1, 1, 10001),
    ]:
        exp = str(py_env(*args))
        rc, out, _ = run("env", *(str(x) for x in args))
        assert rc == 0 and out == exp, f"env mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    for raw in ["2500", "  0\t", "10000", "10001", "123456", "abc", ""]:
        exp = str(py_withdraw(raw))
        rc, out, _ = run("withdraw", raw)
        assert rc == 0 and out == exp, f"withdraw mismatch {raw!r}: {rc} {out} vs {exp}"
        parity += 1

    for a, b in [(1, 2), (2, 1), (3, 1), (1, 0), (2, 3), (0, 0)]:
        exp = py_reserve(a, b)
        rc, out, _ = run("reserve", str(a), str(b))
        assert rc == 0 and out == exp, f"reserve mismatch {(a,b)}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("env", "0"), ("env", "x", "1", "1", "1"), ("reserve", "1", "abc")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
