#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_split_cap_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (-2, 5, 6, True),
    (3, 2, 6, True),
    (8, 7, 6, True),
    (8, 7, 6, False),
    (BIG, BIG, BIG, True),
    (BIG // 2, BIG // 2, BIG, True),  # origOk=True at exact cap
]

def ref_ok(x, y, cap):
    return x >= 0 and y >= 0 and x + y <= cap

def ref_split(x, y, cap, enforced):
    if not enforced or ref_ok(x, y, cap):
        return (x, y, 7)
    return (0, 0, 7)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=5/5 neg=5/5", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (x, y, cap, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_split(x, y, cap, enf)
        r = run_elf(["--split", x, y, cap, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK a=(-?\d+) b=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 4))
        assert got == exp, f"mismatch for {(x,y,cap,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, cap, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--split", 0, 0, -1, "true"],               # cap < 0
        ["--verify", -2, 5, 6, "true", 0, 0, 8],     # wrong tag
        ["--verify", -2, 5, 6, "true", -1, 0, 7],    # a < 0
        ["--verify", -2, 5, 6, "true", 0, -1, 7],    # b < 0
        ["--verify", -2, 5, 6, "true", 4, 3, 7],     # a + b > cap
        ["--verify", 8, 7, 6, "false", 0, 0, 7],     # disabled guard must preserve input
        ["--verify", 3, 2, 6, "true", 0, 0, 7],      # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--split", "0", "0"],
        ["--split", "0", "0", "abc", "true"],
        ["--split", "0", "0", "6", "maybe"],
        ["--split", "0", "0", str(10 ** 38), "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 SPLIT_CAP_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
