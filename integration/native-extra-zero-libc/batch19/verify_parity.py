#!/usr/bin/env python3
"""Differential parity and negative fail-closed tests for native_classify3_gate.elf."""
import json
from pathlib import Path
import subprocess
import sys

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_classify3_gate.elf"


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
        (-5, 0, 10, True, "Low", 5),
        (4, 0, 10, True, "Mid", 4),
        (10**30, 0, 10**29, True, "High", 10**30 - 10**29),
        (99, 0, 10, False, "Low", 0),
        (0, 0, 10, True, "Mid", 0),
        (10, 0, 10, True, "Mid", 10),
        (7, 7, 7, True, "Mid", 0),
    ]
    for x, lo, hi, en, exp_tag, exp_val in cases:
        res = run_elf("--classify", str(x), str(lo), str(hi), "true" if en else "false")
        assert res.returncode == 0, f"classify failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj == {"ok": True, "tag": exp_tag, "value": exp_val, "caller": 0}, obj
        v = run_elf("--verify", str(x), str(lo), str(hi), "true" if en else "false",
                    exp_tag, str(exp_val))
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--classify", "4", "10", "0", "true"),
        ("--verify", "-5", "0", "10", "true", "Mid", "5"),
        ("--verify", "4", "0", "10", "true", "Mid", "5"),
        ("--verify", "99", "0", "10", "false", "High", "89"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--classify", "abc", "0", "10", "true"),
        ("--classify", "1", "0", "10", "maybe"),
        ("--verify", "1", "0", "10", "true", "BadTag", "1"),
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
        f"SELFTEST_OK=1/1 CLASSIFY_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )


if __name__ == "__main__":
    sys.exit(main())
