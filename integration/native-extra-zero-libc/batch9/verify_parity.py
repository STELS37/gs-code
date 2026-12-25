#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_diophantine_bezout_gate.elf."""
import json
import math
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_diophantine_bezout_gate.elf")


def run(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def main():
    # 1. Selftest modes
    r0 = run([])
    assert r0.returncode == 0 and r0.stdout.startswith("PASS "), (r0.returncode, r0.stdout, r0.stderr)
    r1 = run(["--selftest"])
    assert r1.returncode == 0 and r1.stdout == r0.stdout
    r2 = run(["--json"])
    assert r2.returncode == 0
    js = json.loads(r2.stdout)
    assert js["ok"] is True and js["unimodular_verified"] is True
    assert js["diophantine2_cases"] == 44
    assert js["diophantine3_cases"] == 25
    assert js["scaled_cases"] == 35
    assert js["infeasible_rejected"] == 6

    # 2. Differential parity: 2-var Diophantine
    d2_cases = [
        (2, 3, 7),
        (2, 3, -19),
        (6, 10, 14),
        (-7, 11, -3),
        (0, 5, -15),
        (12, -18, 30),
        (0, 0, 0),
        (1000003, 1000033, 999999),
    ]
    d2_ok = 0
    for a, b, t in d2_cases:
        r = run(["--solve2", str(a), str(b), str(t)])
        assert r.returncode == 0, (a, b, t, r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) g=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        x, y, g = map(int, m.groups())
        assert g == math.gcd(abs(a), abs(b))
        assert a * x + b * y == t
        d2_ok += 1

    # 3. Differential parity: 3-var Diophantine
    d3_cases = [
        (6, 10, 15, 1),
        (6, 10, 15, -7),
        (6, 10, 15, 42),
        (4, 6, 10, 18),
        (-3, 5, 7, -11),
        (0, 6, 9, 15),
    ]
    d3_ok = 0
    for a, b, c, t in d3_cases:
        r = run(["--solve3", str(a), str(b), str(c), str(t)])
        assert r.returncode == 0, (a, b, c, t, r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) z=(-?\d+) g=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        x, y, z, g = map(int, m.groups())
        assert g == math.gcd(abs(a), abs(b), abs(c))
        assert a * x + b * y + c * z == t
        d3_ok += 1

    # 4. Scaled witness: a*v >= E
    sc_cases = [(1, -10), (1, 0), (1, 7), (3, 100), (999999, -5), (7, 13)]
    sc_ok = 0
    for a, e in sc_cases:
        r = run(["--scaled", str(a), str(e)])
        assert r.returncode == 0, (a, e, r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK v=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        v = int(m.group(1))
        assert v == max(e, 0) and a * v >= e
        sc_ok += 1

    # 5. Negative fail-closed tests
    infeas = [
        ["--solve2", "2", "4", "3"],
        ["--solve2", "6", "9", "10"],
        ["--solve2", "0", "0", "1"],
        ["--solve3", "6", "10", "14", "15"],
        ["--scaled", "0", "5"],
        ["--scaled", "-3", "1"],
    ]
    neg_inf = 0
    for args in infeas:
        r = run(args)
        assert r.returncode == 3, (args, r.returncode, r.stdout, r.stderr)
        neg_inf += 1

    bad_cli = [
        ["--unknown"],
        ["--solve2", "2", "3"],
        ["--solve2", "abc", "3", "5"],
        ["--solve3", "1", "2", "3"],
        ["--scaled", "2", "999999999999999999999"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout, r.stderr)
        neg_cli += 1

    # 6. Hygiene check
    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 D2_OK={d2_ok}/{len(d2_cases)} D3_OK={d3_ok}/{len(d3_cases)} "
        f"SCALED_OK={sc_ok}/{len(sc_cases)} NEG_INF_OK={neg_inf}/{len(infeas)} "
        f"NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r2.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
