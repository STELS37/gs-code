#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_choice_route_gate.elf."""
import json
from pathlib import Path
import subprocess
import sys

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_choice_route_gate.elf"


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
    assert json.loads(r.stdout)["ok"] is True

    # Exact v17 cases (incl. BigInt 10^30 + 1)
    big_s = str(10**30 + 1)
    route_cases = [
        ("11", "5", "true", "Ok"),
        ("-5", "-5", "true", "Err"),
        (big_s, "0", "true", "Ok"),
        ("11", "5", "false", "Err"),
        ("1", "0", "true", "Ok"),
    ]
    for s, lo, enf, expect_tag in route_cases:
        res = run_elf("--route", s, lo, enf)
        assert res.returncode == 0, f"route {s},{lo},{enf} failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == expect_tag and obj["caller"] == 0
        si, loi = int(s), int(lo)
        if expect_tag == "Ok":
            a, b = int(obj["a"]), int(obj["b"])
            assert a >= loi and b >= loi and a + b == si and a != b
            v = run_elf("--verify-ok", s, lo, enf, str(a), str(b))
            assert v.returncode == 0 and json.loads(v.stdout)["verified"] == "Ok"
        else:
            ev = int(obj["value"])
            assert ev == (0 if enf == "false" else si)
            v = run_elf("--verify-err", s, lo, enf, str(ev))
            assert v.returncode == 0 and json.loads(v.stdout)["verified"] == "Err"

    # Negative logic fail-closed tests
    neg_logic = [
        ("--route", "10", "5", "true"),                 # precond violated: 10 < 11
        ("--verify-ok", "11", "5", "true", "4", "7"),   # a < lo
        ("--verify-ok", "11", "5", "true", "7", "4"),   # b < lo
        ("--verify-ok", "11", "5", "true", "5", "5"),   # a + b != s
        ("--verify-ok", "12", "6", "true", "6", "6"),   # a == b and precond fail
        ("--verify-err", "-5", "-5", "true", "0"),      # wrong Err payload
        ("--verify-err", "11", "5", "false", "99"),     # disabled guard != Err(0)
        ("--verify-err", "11", "5", "true", "11"),      # Err on s >= 0 enforced
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3, f"expected rc=3 for {args}, got {res.returncode} {res.stdout}"
        assert json.loads(res.stdout)["ok"] is False

    # Negative CLI tests
    neg_cli = [
        (),
        ("--unknown",),
        ("--route", "abc", "0", "true"),
        ("--route", "11", "5", "maybe"),
        ("--route", "9" * 40, "0", "true"),  # i128 overflow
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
        f"SELFTEST_OK=1/1 ROUTE_OK={len(route_cases)}/{len(route_cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
