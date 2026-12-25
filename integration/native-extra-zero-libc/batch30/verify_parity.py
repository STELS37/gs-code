#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_range2_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (0, 0, 5, 3, True),
    (6, 7, 5, 3, True),
    (10, 20, 5, 3, True),
    (0, 0, BIG, 5, True),
    (2, 0, 5, 3, False),
    (8, 10, 5, 3, True),    # boundary a == t+k, b == a+2 (disjunct 2)
    (8, 9, 5, 3, True),     # boundary a == t+k, b == a+1 (disjunct 1)
]

def ref_sat(a, b, t, k):
    return (t <= a <= t + k and b >= a + 1) or (a >= t + k and b >= a + 2)

def ref_range2(a, b, t, k, enforced):
    if not enforced or ref_sat(a, b, t, k):
        return (a, b, 29)
    return (t, t + 1, 29)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=5/5 neg=4/4", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (a, b, t, k, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_range2(a, b, t, k, enf)
        r = run_elf(["--range2", a, b, t, k, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK a=(-?\d+) b=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 4))
        assert got == exp, f"mismatch for {(a,b,t,k,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", a, b, t, k, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--range2", 0, 0, 5, 0, "true"],              # k < 1 precondition
        ["--range2", 0, 0, 5, -2, "true"],             # k < 1 precondition
        ["--verify", 0, 0, 5, 3, "true", 5, 6, 30],    # wrong tag
        ["--verify", 0, 0, 5, 3, "true", 4, 10, 29],   # a < t
        ["--verify", 0, 0, 5, 3, "true", 9, 10, 29],   # a > t+k and b < a+2
        ["--verify", 0, 0, 5, 3, "true", 6, 6, 29],    # t<=a<=t+k and b < a+1
        ["--verify", 2, 0, 5, 3, "false", 5, 6, 29],   # disabled guard must preserve input
        ["--verify", 6, 7, 5, 3, "true", 5, 6, 29],    # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--range2", "0", "0"],
        ["--range2", "0", "0", "abc", "1", "true"],
        ["--range2", "0", "0", "5", "1", "maybe"],
        ["--range2", "0", "0", str(10 ** 38), "1", "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 RANGE2_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
