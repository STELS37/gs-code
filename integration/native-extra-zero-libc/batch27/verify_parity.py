#!/usr/bin/env python3
import os
import re
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_dioph2_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 20

CASES = [
    (0, 0, 0, 0, 0, True),
    (0, 0, 0, 10, 17, True),
    (1, 1, 1, 10, 17, True),
    (0, 0, 0, -BIG, BIG, True),
    (2, 3, 4, 10, 17, False),
    (5, -2, 3, 19, 41, True),  # origOk=True: 10-6+15=19, 20-12+33=41
]

def ref_dioph2(x, y, z, s, t, enforced):
    orig_ok = (2 * x + 3 * y + 5 * z == s) and (4 * x + 6 * y + 11 * z == t)
    if not enforced or orig_ok:
        return (x, y, z, 41)
    rz = t - 2 * s
    rhs = s - 5 * rz
    return (-rhs, rhs, rz, 41)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    # 1. Selftest
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=5/5 neg=3/3", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    # 2. Parity
    parity_ok = 0
    for (x, y, z, s, t, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_dioph2(x, y, z, s, t, enf)
        r = run_elf(["--dioph2", x, y, z, s, t, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) z=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 5))
        assert got == exp, f"mismatch for {(x,y,z,s,t,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, z, s, t, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    # 3. Negative logic checks (expect exit 3)
    neg_logic = [
        # wrong tag
        ["--verify", 0, 0, 0, 0, 0, "true", 0, 0, 0, 42],
        # wrong eq1
        ["--verify", 0, 0, 0, 10, 17, "true", 0, 0, 0, 41],
        # wrong eq2 only (2*1+3*1+5*1=10, 4*1+6*1+11*1=21 != 17)
        ["--verify", 0, 0, 0, 10, 17, "true", 1, 1, 1, 41],
        # disabled guard must preserve input
        ["--verify", 2, 3, 4, 10, 17, "false", -1, 1, 0, 41],
        # origOk must preserve input even when enforced=true
        ["--verify", 5, -2, 3, 19, 41, "true", 0, 0, 0, 41],
        # big input broken witness
        ["--verify", 0, 0, 0, -BIG, BIG, "true", 0, 0, 0, 41],
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    # 4. Negative CLI checks (expect exit 2)
    neg_cli = [
        [],
        ["--bogus"],
        ["--dioph2", "0", "0"],
        ["--dioph2", "0", "0", "0", "abc", "0", "true"],
        ["--dioph2", "0", "0", "0", "0", "0", "maybe"],
        ["--dioph2", "0", "0", "0", str(10 ** 38), "0", "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    # 5. Forbidden files check
    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 DIOPH2_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
