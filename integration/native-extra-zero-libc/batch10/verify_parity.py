#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_sequence_write_laws_gate.elf."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_sequence_write_laws_gate.elf")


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
    assert js["ok"] is True and js["laws_verified"] is True
    assert js["overwrite_cases"] == 72
    assert js["undo_cases"] == 72
    assert js["oob_cases"] == 36
    assert js["neg_rejected"] == 4

    ow_cases = [
        ("0", "0", "1", "2"),
        ("5", "0", "10", "20"),
        ("5", "4", "-7", "99"),
        ("8", "-1", "11", "22"),
        ("8", "9", "11", "22"),
        ("16", "15", "0", "-1"),
    ]
    ow_ok = 0
    for args in ow_cases:
        r = run(["--check-overwrite", *args])
        assert r.returncode == 0 and r.stdout == "OK overwrite=true\n", (args, r.returncode, r.stdout)
        ow_ok += 1

    undo_cases = [
        ("0", "0", "100"),
        ("5", "2", "-50"),
        ("5", "-2", "7"),
        ("5", "5", "7"),
        ("16", "15", "42"),
    ]
    undo_ok = 0
    for args in undo_cases:
        r = run(["--check-undo", *args])
        assert r.returncode == 0 and r.stdout == "OK undo=true\n", (args, r.returncode, r.stdout)
        undo_ok += 1

    get_cases = [
        (5, 0, -9, 1),
        (5, 4, -9, 41),
        (5, -1, -9, -9),
        (5, 5, -9, -9),
        (0, 0, 77, 77),
    ]
    get_ok = 0
    for ln, idx, fb, expected in get_cases:
        r = run(["--check-get", str(ln), str(idx), str(fb)])
        assert r.returncode == 0 and r.stdout == f"OK val={expected}\n", (ln, idx, fb, r.stdout)
        get_ok += 1

    bad_cli = [
        ["--unknown"],
        ["--check-overwrite", "5", "1"],
        ["--check-overwrite", "17", "0", "1", "2"],
        ["--check-undo", "-1", "0", "1"],
        ["--check-get", "5", "abc", "0"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout, r.stderr)
        neg_cli += 1

    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 OVERWRITE_OK={ow_ok}/{len(ow_cases)} UNDO_OK={undo_ok}/{len(undo_cases)} "
        f"GET_OK={get_ok}/{len(get_cases)} NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r2.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
