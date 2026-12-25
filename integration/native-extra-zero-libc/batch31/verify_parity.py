#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_band2_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (2, 1, 6, 8, True),
    (0, 0, 6, 8, True),
    (-5, 4, 1, 2, True),
    (0, 0, 6, 8, False),
    (0, 0, BIG, BIG, True),
    (0, 0, -BIG, -BIG, True),
]

def ref_in(x, y, lo, hi):
    c = 2 * x + 3 * y
    return lo <= c <= hi

def ref_band2(x, y, lo, hi, enforced):
    if not enforced or ref_in(x, y, lo, hi):
        return (x, y, 17)
    return (-lo, lo, 17)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=5/5 neg=4/4", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (x, y, lo, hi, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_band2(x, y, lo, hi, enf)
        r = run_elf(["--band", x, y, lo, hi, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 4))
        assert got == exp, f"mismatch for {(x,y,lo,hi,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, lo, hi, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--band", 0, 0, 8, 6, "true"],               # lo > hi precondition
        ["--verify", 0, 0, 6, 8, "true", -6, 6, 18],  # wrong tag
        ["--verify", 0, 0, 6, 8, "true", 0, 0, 17],   # comb < lo
        ["--verify", 0, 0, 6, 8, "true", 3, 1, 17],   # comb = 9 > hi
        ["--verify", 0, 0, 6, 8, "false", -6, 6, 17], # disabled guard must preserve input
        ["--verify", 2, 1, 6, 8, "true", -6, 6, 17],  # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--band", "0", "0"],
        ["--band", "0", "0", "abc", "8", "true"],
        ["--band", "0", "0", "6", "8", "maybe"],
        ["--band", "0", "0", str(10 ** 38), str(10 ** 38), "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 BAND2_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
