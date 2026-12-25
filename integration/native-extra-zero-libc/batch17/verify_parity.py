#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_linear_cases_gate.elf."""
import json
from pathlib import Path
import subprocess
import sys

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_linear_cases_gate.elf"


def run_elf(*args):
    return subprocess.run(
        [str(ELF), *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def main():
    r = run_elf("--selftest")
    assert r.returncode == 0, f"selftest failed: {r.stdout} {r.stderr}"
    st = json.loads(r.stdout)
    assert st == {"ok": True, "elim": 512, "div": 512, "floor": 63, "named": 5}, st

    # Differential parity on all 63 GCD/floor boundaries against Python //
    M = 2147483647
    ds = [2, 3, 7, 1024, 1073741824, 2147483646, M]
    bs = [-M, -1073741824, -7, -1, 0, 1, 7, 1073741824, M]
    floor_checked = 0
    for d in ds:
        for b in bs:
            res = run_elf("--floor-div", str(b), str(d))
            assert res.returncode == 0, f"floor {b}/{d} failed: {res.stdout}"
            got = json.loads(res.stdout)["q"]
            exp = b // d
            assert got == exp, f"floor {b}/{d}: got {got}, expected {exp}"
            floor_checked += 1

    # Negative logic fail-closed tests
    neg_logic = [
        ("--floor-div", "10", "0"),            # zero divisor
        ("--floor-div", "10", "-2"),           # negative divisor
        ("--floor-div", "-2147483648", "2"),   # INT32_MIN coefficient rejected
        ("--floor-div", "2147483648", "2"),    # > INT32_MAX rejected
        ("--check-gen", "-1", "0"),            # negative count
        ("--check-gen", "100001", "0"),        # over bound
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3, f"expected rc=3 for {args}, got {res.returncode} {res.stdout}"
        assert json.loads(res.stdout)["ok"] is False

    # Negative CLI tests
    neg_cli = [
        (),
        ("--unknown",),
        ("--floor-div", "abc", "2"),
        ("--check-gen", "10", "xyz"),
    ]
    for args in neg_cli:
        res = run_elf(*args)
        assert res.returncode == 2, f"expected rc=2 for {args}, got {res.returncode}"

    forbidden = [
        p.name for p in DIR.iterdir()
        if p.suffix in (".js", ".mjs") or ".mcpbackup" in p.name
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK=1/1 GEN_CASES=1024/1024 FLOOR_PARITY={floor_checked}/{floor_checked} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
