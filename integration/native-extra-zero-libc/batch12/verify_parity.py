#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_constructive_affine_gate.elf."""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_constructive_affine_gate.elf")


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
    r0 = run([])
    assert r0.returncode == 0 and r0.stdout.startswith("PASS "), (r0.returncode, r0.stdout, r0.stderr)
    r1 = run(["--selftest"])
    assert r1.returncode == 0 and r1.stdout == r0.stdout
    r2 = run(["--json"])
    assert r2.returncode == 0
    js = json.loads(r2.stdout)
    assert js["ok"] is True
    assert js["sum_diff_ok"] == 221
    assert js["bounded_sum_ok"] == 3
    assert js["shard3_ok"] == 21
    assert js["payout_reserve_ok"] == 2
    assert js["infeasible_rejected"] == 225

    sd_cases = [(10, 4), (-11, -3), (0, 0), (1000000000, -2)]
    sd_ok = 0
    for s, d in sd_cases:
        r = run(["--sum-diff", str(s), str(d)])
        assert r.returncode == 0, (s, d, r.returncode, r.stdout)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        x, y = map(int, m.groups())
        assert x + y == s and x - y == d
        sd_ok += 1

    bs_cases = [(10, 0, 6, 4, 8), (0, -5, 5, -5, 5), (15, 5, 10, 5, 10)]
    bs_ok = 0
    for s, lx, hx, ly, hy in bs_cases:
        r = run(["--bounded-sum", str(s), str(lx), str(hx), str(ly), str(hy)])
        assert r.returncode == 0
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        x, y = map(int, m.groups())
        assert lx <= x <= hx and ly <= y <= hy and x + y == s
        bs_ok += 1

    sh_cases = [0, 1, 2, 3, 100, 1000001]
    sh_ok = 0
    for s in sh_cases:
        r = run(["--shard3", str(s)])
        assert r.returncode == 0
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) z=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        x, y, z = map(int, m.groups())
        assert x >= 0 and y >= 0 and z >= 0 and x + y + z == s and max(x, y, z) - min(x, y, z) <= 1
        sh_ok += 1

    pr_cases = [(1000, 250), (500, 500), (999999999999, 0)]
    pr_ok = 0
    for bal, mr in pr_cases:
        r = run(["--payout-reserve", str(bal), str(mr)])
        assert r.returncode == 0
        m = re.fullmatch(r"OK payout=(-?\d+) reserve=(-?\d+)\n", r.stdout)
        assert m, r.stdout
        p, rv = map(int, m.groups())
        assert p >= 0 and rv >= mr and p + rv == bal
        pr_ok += 1

    infeas = [
        ["--sum-diff", "5", "2"],
        ["--bounded-sum", "25", "0", "10", "0", "10"],
        ["--shard3", "-5"],
        ["--payout-reserve", "100", "101"],
        ["--payout-reserve", "100", "-1"],
    ]
    neg_inf = 0
    for args in infeas:
        r = run(args)
        assert r.returncode == 3, (args, r.returncode, r.stdout)
        neg_inf += 1

    bad_cli = [
        ["--unknown"],
        ["--sum-diff", "1"],
        ["--sum-diff", "abc", "2"],
        ["--shard3", "999999999999999999999"],
        ["--payout-reserve", "10"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout)
        neg_cli += 1

    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 SD_OK={sd_ok}/{len(sd_cases)} BS_OK={bs_ok}/{len(bs_cases)} "
        f"SHARD3_OK={sh_ok}/{len(sh_cases)} PR_OK={pr_ok}/{len(pr_cases)} "
        f"NEG_INF_OK={neg_inf}/{len(infeas)} NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r2.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
