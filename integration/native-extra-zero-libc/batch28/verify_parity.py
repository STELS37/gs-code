#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_band3_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (0, 0, 0, 7, 10, True),
    (1, 1, 1, 7, 10, True),
    (0, 0, 0, -10, -5, True),
    (0, 0, 0, BIG, BIG + 9, True),
    (2, 3, 4, 7, 10, False),
    (1, 1, 1, 10, 10, True),     # origOk=True: 2+3+5=10
    (0, 0, 0, 11, 11, True),     # rem=1 exact point
    (0, 0, 0, 13, 13, True),     # rem=3 exact point
    (0, 0, 0, 14, 14, True),     # rem=4 exact point
    (0, 0, 0, -7, -7, True),     # negative rem=3 exact point
]

def ref_in_band(x, y, z, lo, hi):
    comb = 2 * x + 3 * y + 5 * z
    return x >= 0 and y >= 0 and lo <= comb <= hi

def ref_band3(x, y, z, lo, hi, enforced):
    if not enforced or ref_in_band(x, y, z, lo, hi):
        return (x, y, z, 37)
    rem = lo % 5
    rx, ry = {0: (0, 0), 1: (0, 2), 2: (1, 0), 3: (0, 1), 4: (2, 0)}[rem]
    rz = (lo - (2 * rx + 3 * ry)) // 5
    return (rx, ry, rz, 37)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=6/6 neg=4/4", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (x, y, z, lo, hi, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_band3(x, y, z, lo, hi, enf)
        r = run_elf(["--band3", x, y, z, lo, hi, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) z=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 5))
        assert got == exp, f"mismatch for {(x,y,z,lo,hi,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, z, lo, hi, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--band3", 0, 0, 0, 10, 7, "true"],                   # lo > hi precondition
        ["--verify", 0, 0, 0, 7, 10, "true", 1, 0, 1, 38],     # wrong tag
        ["--verify", 0, 0, 0, 7, 10, "true", -1, 0, 2, 37],    # rx < 0
        ["--verify", 0, 0, 0, 7, 10, "true", 0, -1, 2, 37],    # ry < 0
        ["--verify", 0, 0, 0, 7, 10, "true", 0, 0, 0, 37],     # comb < lo
        ["--verify", 0, 0, 0, 7, 10, "true", 0, 0, 3, 37],     # comb > hi
        ["--verify", 2, 3, 4, 7, 10, "false", 1, 0, 1, 37],    # disabled guard must preserve input
        ["--verify", 1, 1, 1, 10, 10, "true", 0, 0, 2, 37],    # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--band3", "0", "0"],
        ["--band3", "0", "0", "0", "abc", "10", "true"],
        ["--band3", "0", "0", "0", "0", "10", "maybe"],
        ["--band3", "0", "0", "0", str(10 ** 38), str(10 ** 38), "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 BAND3_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
