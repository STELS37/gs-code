#!/usr/bin/env python3
import os
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_pack2_gate.elf")
ENV = {"PATH": ""}

BIG = 10 ** 30

CASES = [
    (0, 0, 0, 0, True),
    (1, 2, 5, 10, True),
    (10, 10, 5, 10, True),
    (0, 0, BIG, BIG, True),
    (2, 3, 5, 10, False),
    (3, 4, 11, 10, True),  # origOk=True: 3+8=11>=11, 6+4=10>=10
]

def ref_ok(x, y, a, b):
    return x >= 0 and y >= 0 and x + 2 * y >= a and 2 * x + y >= b

def ref_pack2(x, y, a, b, enforced):
    if not enforced or ref_ok(x, y, a, b):
        return (x, y, 29)
    return (b, a, 29)

def run_elf(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=ENV, capture_output=True, text=True)

def main():
    r = run_elf(["--selftest"])
    assert r.returncode == 0 and r.stdout.strip() == "OK selftest=5/5 neg=4/4", (r.returncode, r.stdout, r.stderr)
    selftest_ok = 1

    parity_ok = 0
    for (x, y, a, b, enf) in CASES:
        es = "true" if enf else "false"
        exp = ref_pack2(x, y, a, b, enf)
        r = run_elf(["--pack2", x, y, a, b, es])
        assert r.returncode == 0, (r.returncode, r.stdout, r.stderr)
        m = re.fullmatch(r"OK x=(-?\d+) y=(-?\d+) tag=(\d+)\n", r.stdout)
        assert m, f"bad output: {r.stdout!r}"
        got = tuple(int(m.group(i)) for i in range(1, 4))
        assert got == exp, f"mismatch for {(x,y,a,b,enf)}: got={got} exp={exp}"
        rv = run_elf(["--verify", x, y, a, b, es, *got])
        assert rv.returncode == 0 and rv.stdout.strip() == "OK verify", (rv.returncode, rv.stdout, rv.stderr)
        parity_ok += 1

    neg_logic = [
        ["--pack2", 0, 0, -1, 0, "true"],               # a < 0
        ["--pack2", 0, 0, 0, -1, "true"],               # b < 0
        ["--verify", 1, 2, 5, 10, "true", 10, 5, 30],   # wrong tag
        ["--verify", 1, 2, 5, 10, "true", -1, 6, 29],   # rx < 0
        ["--verify", 1, 2, 5, 10, "true", 6, -1, 29],   # ry < 0
        ["--verify", 1, 2, 5, 10, "true", 1, 2, 29],    # eq2 violated (4 < 10)
        ["--verify", 2, 3, 5, 10, "false", 10, 5, 29],  # disabled guard must preserve input
        ["--verify", 10, 10, 5, 10, "true", 5, 10, 29], # origOk must preserve input
    ]
    neg_logic_ok = 0
    for args in neg_logic:
        r = run_elf(args)
        assert r.returncode == 3, f"expected exit 3 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_logic_ok += 1

    neg_cli = [
        [],
        ["--bogus"],
        ["--pack2", "0", "0"],
        ["--pack2", "0", "0", "abc", "0", "true"],
        ["--pack2", "0", "0", "0", "0", "maybe"],
        ["--pack2", "0", "0", str(10 ** 38), "0", "true"],
    ]
    neg_cli_ok = 0
    for args in neg_cli:
        r = run_elf(args)
        assert r.returncode == 2, f"expected exit 2 for {args}, got {r.returncode} {r.stdout!r} {r.stderr!r}"
        neg_cli_ok += 1

    files = os.listdir(DIR)
    forbidden = [f for f in files if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(f"SELFTEST_OK={selftest_ok}/1 PACK2_PARITY={parity_ok}/{len(CASES)} NEG_LOGIC_OK={neg_logic_ok}/{len(neg_logic)} NEG_CLI_OK={neg_cli_ok}/{len(neg_cli)} FORBIDDEN_FILES=0")

if __name__ == "__main__":
    main()
