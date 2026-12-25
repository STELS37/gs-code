#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_paired_median_gate.elf."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_paired_median_gate.elf")


def run(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def py_median(vals):
    s = sorted(vals)
    m = len(s) >> 1
    return s[m] if len(s) % 2 else (s[m - 1] + s[m]) // 2


def main():
    r0 = run([])
    assert r0.returncode == 0 and r0.stdout.startswith("PASS "), (r0.returncode, r0.stdout, r0.stderr)
    r1 = run(["--selftest"])
    assert r1.returncode == 0 and r1.stdout == r0.stdout
    r2 = run(["--json"])
    assert r2.returncode == 0
    js = json.loads(r2.stdout)
    assert js["ok"] is True
    assert js["sample15_ppm"] == 2000000
    assert js["even_median"] == 25
    assert js["paired_vs_indep_distinct"] is True
    assert js["regression_ppm"] == 500000
    assert js["zero_div_rejected"] is True

    med_cases = [
        [42],
        [10, 30, 20],
        [40, 10, 30, 20],
        [100, 1, 50, 2, 99, 3],
    ]
    med_ok = 0
    for vals in med_cases:
        arg = ",".join(map(str, vals))
        r = run(["--median", arg])
        exp = py_median(vals)
        assert r.returncode == 0 and r.stdout == f"OK median={exp}\n", (vals, r.stdout, exp)
        med_ok += 1

    pair_cases = [
        ([100, 200, 300], [50, 100, 150]),
        ([10, 20, 100], [5, 100, 20]),
        ([50, 60, 70], [100, 120, 140]),
        ([1000, 1500, 2000, 2500], [500, 500, 1000, 500]),
    ]
    pair_ok = 0
    for b, c in pair_cases:
        r = run(["--paired-ppm", ",".join(map(str, b)), ",".join(map(str, c))])
        ratios = [(bi * 1_000_000) // ci for bi, ci in zip(b, c)]
        exp = py_median(ratios)
        assert r.returncode == 0 and r.stdout == f"OK ppm={exp}\n", (b, c, r.stdout, exp)
        pair_ok += 1

    # Negative fail-closed tests
    r_z = run(["--paired-ppm", "10,20", "5,0"])
    assert r_z.returncode == 3
    r_c = run(["--check-count", "14", "15"])
    assert r_c.returncode == 3
    r_cok = run(["--check-count", "15", "15"])
    assert r_cok.returncode == 0 and r_cok.stdout == "OK\n"

    bad_cli = [
        ["--unknown"],
        ["--median", ""],
        ["--median", "1,abc,3"],
        ["--paired-ppm", "1,2", "1,2,3"],
        ["--check-count", "15"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout)
        neg_cli += 1

    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 MED_OK={med_ok}/{len(med_cases)} PAIR_OK={pair_ok}/{len(pair_cases)} "
        f"NEG_LOGIC_OK=2/2 NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r2.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
