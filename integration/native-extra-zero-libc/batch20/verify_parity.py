#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_split_distinct_gate.elf."""
import json
from pathlib import Path
import subprocess
import sys

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_split_distinct_gate.elf"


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
        (11, 5, True),
        (-9, -5, True),
        (10**30 + 1, 0, True),
        (11, 5, False),
        (1, 0, True),
    ]
    for s, lo, en in cases:
        res = run_elf("--split", str(s), str(lo), "true" if en else "false")
        assert res.returncode == 0, f"split failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["caller"] == 0
        a, b = obj["a"], obj["b"]
        if not en:
            assert a == 0 and b == 0
        else:
            assert a >= lo and b >= lo and a + b == s and a != b
        v = run_elf("--verify", str(s), str(lo), "true" if en else "false", str(a), str(b))
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--split", "10", "5", "true"),
        ("--verify", "11", "5", "true", "4", "7"),
        ("--verify", "11", "5", "true", "7", "4"),
        ("--verify", "11", "5", "true", "5", "5"),
        ("--verify", "11", "5", "false", "5", "6"),
        ("--verify", "12", "6", "true", "6", "6"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--split", "abc", "5", "true"),
        ("--split", "11", "5", "maybe"),
        ("--split", "9" * 40, "0", "true"),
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
        f"SELFTEST_OK=1/1 SPLIT_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
