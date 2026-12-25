#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_linear_boundary_gate.elf")
M = 2147483647
DS = [2, 3, 7, 1024, 1073741824, 2147483646, M]
BS = [-M, -1073741824, -7, -1, 0, 1, 7, 1073741824, M]


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )


def main():
    # 1. Selftest modes
    selftest_ok = 0
    for flags in [[], ["--selftest"], ["--json"]]:
        r = run_elf(flags)
        assert r.returncode == 0, f"flags={flags} rc={r.returncode} err={r.stderr!r}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d == {"ok": True, "corners": 5, "floor_cases": 63, "checks": 63}, d
        selftest_ok += 1

    # 2. Differential parity against Python exact integer floor division for all 63 pairs
    pos_ok = 0
    for d_val in DS:
        for b_val in BS:
            r = run_elf(["--floor-div", str(b_val), str(d_val)])
            assert r.returncode == 0, f"b={b_val} d={d_val} rc={r.returncode}"
            data = json.loads(r.stdout.decode("utf-8"))
            assert data["ok"] is True
            assert data["floor"] == (b_val // d_val), f"{b_val}//{d_val}: got {data['floor']} != {b_val//d_val}"
            pos_ok += 1

    # 3. Negative fail-closed out-of-domain checks (exit 3)
    neg_dom = 0
    for b_s, d_s in [("1", "0"), ("1", "-2"), ("-2147483648", "2"), ("2147483648", "2"), ("1", "2147483648")]:
        r = run_elf(["--floor-div", b_s, d_s])
        assert r.returncode == 3, f"expected rc=3 for ({b_s},{d_s}), got {r.returncode}"
        neg_dom += 1

    # 4. Negative fail-closed CLI / invalid integer checks (exit 2)
    neg_cli = 0
    for args in [["--floor-div", "abc", "2"], ["--floor-div", "1", ""], ["--unknown"], ["--floor-div", "1"]]:
        r = run_elf(args)
        assert r.returncode == 2, f"expected rc=2 for {args}, got {r.returncode}"
        neg_cli += 1

    # 5. Hygiene check
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden={forbidden}"

    print(
        f"SELFTEST_OK={selftest_ok}/3 "
        f"FLOOR_PARITY_OK={pos_ok}/63 "
        f"NEG_DOM_OK={neg_dom}/5 "
        f"NEG_CLI_OK={neg_cli}/4 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
