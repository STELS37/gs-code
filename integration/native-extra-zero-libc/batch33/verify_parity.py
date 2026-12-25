#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_balance_dioph_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (1, 1, 5, True),
    (0, 0, 5, True),
    (-4, 3, 1, True),
    (0, 0, 5, False),
    (0, 0, BIG, True),
    (0, 0, -BIG, True),
]

def ref_balance(x, y, t, enforced):
    if not enforced or (2 * x + 3 * y == t):
        return (x, y, 11)
    return (-t, t, 11)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=6/6 neg=4/4", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (x, y, t, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_balance(x, y, t, enf)
        r = run_elf(["--balance", x, y, t, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 4))
        assert got == exp, f"mismatch for {(x,y,t,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, t, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--verify", 0, 0, 5, "true", -5, 5, 12],    # wrong tag
        ["--verify", 0, 0, 5, "true", 0, 0, 11],     # 2x+3y != t
        ["--verify", 0, 0, 5, "true", 1, 2, 11],     # 8 != 5
        ["--verify", 0, 0, 5, "false", -5, 5, 11],   # disabled guard must preserve input
        ["--verify", 1, 1, 5, "true", -5, 5, 11],    # origOk must preserve input
        ["--verify", -4, 3, 1, "true", -1, 1, 11],   # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--balance", "0", "0"],
        ["--balance", "0", "0", "abc", "true"],
        ["--balance", "0", "0", "5", "maybe"],
        ["--balance", "0", "0", str(10 ** 38), "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 BALANCE_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
