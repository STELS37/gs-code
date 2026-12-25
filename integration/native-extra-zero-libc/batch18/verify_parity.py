#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_order3_gate.elf."""
import itertools
import json
from pathlib import Path
import subprocess
import sys

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_order3_gate.elf"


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

    cases = [
        *[(*p, True) for p in itertools.permutations([1, 2, 3])],
        (5, 5, 1, True),
        (10**30, -(10**30), 0, True),
        (9, 4, 7, False),
    ]
    for a, b, c, en in cases:
        res = run_elf("--order3", str(a), str(b), str(c), "true" if en else "false")
        assert res.returncode == 0, f"order3 failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        exp = sorted([a, b, c]) if en else [a, b, c]
        assert obj == {"ok": True, "x": exp[0], "y": exp[1], "z": exp[2], "tag": 97, "caller": 97}, obj
        v = run_elf("--verify", str(a), str(b), str(c), "true" if en else "false",
                    str(exp[0]), str(exp[1]), str(exp[2]), "97")
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--verify", "3", "1", "2", "true", "3", "1", "2", "97"),
        ("--verify", "3", "1", "2", "true", "1", "2", "4", "97"),
        ("--verify", "3", "1", "2", "true", "1", "2", "3", "98"),
        ("--verify", "9", "4", "7", "false", "4", "7", "9", "97"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--order3", "abc", "1", "2", "true"),
        ("--order3", "1", "2", "3", "maybe"),
        ("--order3", "9" * 40, "0", "0", "true"),
    ]
    for args in neg_cli:
        res = run_elf(*args)
        assert res.returncode == 2

    forbidden = [
        p.name for p in DIR.iterdir()
        if p.suffix in (".js", ".mjs") or ".mcpbackup" in p.name
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK=1/1 ORDER3_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
