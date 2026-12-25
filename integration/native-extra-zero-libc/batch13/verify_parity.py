#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_formula_cases_gate.elf."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_formula_cases_gate.elf")
DEFAULT_SEED = 0x6174C29D


def run(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def py_rng4(seed, mod_n):
    s = seed & 0xFFFFFFFF
    out = []
    for _ in range(4):
        s = (s ^ ((s << 13) & 0xFFFFFFFF)) & 0xFFFFFFFF
        s = (s ^ (s >> 17)) & 0xFFFFFFFF
        s = (s ^ ((s << 5) & 0xFFFFFFFF)) & 0xFFFFFFFF
        out.append(str(s % mod_n))
    return ",".join(out)


def main():
    r0 = run([])
    assert r0.returncode == 0 and r0.stdout.startswith("PASS "), (r0.returncode, r0.stdout, r0.stderr)
    r1 = run(["--selftest"])
    assert r1.returncode == 0 and r1.stdout == r0.stdout
    r2 = run(["--json"])
    assert r2.returncode == 0
    js = json.loads(r2.stdout)
    assert js["ok"] is True
    assert js["split_evals"] == (1 << 6) * 11
    assert js["unit_steps"] == 32
    assert js["ordering_evals"] == 201
    assert js["mutated_sat_caught"] is True
    assert js["rng_checks"] == 64

    sp_ok = 0
    for d in [0, 1, 4, 6, 8]:
        r = run(["--split", str(d)])
        assert r.returncode == 0 and r.stdout == f"UNSAT evals={(1 << d) * 11}\n", (d, r.stdout)
        sp_ok += 1

    uc_ok = 0
    for c in [2, 8, 32, 128, 256]:
        r = run(["--unit-chain", str(c)])
        assert r.returncode == 0 and r.stdout == f"UNSAT steps={c}\n", (c, r.stdout)
        uc_ok += 1

    rng_cases = [(DEFAULT_SEED, 1000), (1, 17), (42, 4), (0, 99)]
    rng_ok = 0
    for seed, m in rng_cases:
        r = run(["--rng", str(seed), str(m)])
        exp = py_rng4(seed, m)
        assert r.returncode == 0 and r.stdout.strip() == exp, (seed, m, r.stdout, exp)
        rng_ok += 1

    bad_cli = [
        ["--unknown"],
        ["--split", "11"],
        ["--unit-chain", "1"],
        ["--unit-chain", "257"],
        ["--rng", "1", "0"],
        ["--rng", "abc", "10"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout)
        neg_cli += 1

    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 SPLIT_OK={sp_ok}/5 UNIT_OK={uc_ok}/5 RNG_PARITY={rng_ok}/4 "
        f"NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r2.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
