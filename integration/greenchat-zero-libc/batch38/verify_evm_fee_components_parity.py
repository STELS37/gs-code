#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_evm_fee_components.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_eval(chain_id, raw_gl, raw_gp, raw_l1_in, raw_op_in):
    if chain_id in (10, 8453, 42220):
        model = 2
    elif chain_id in (1, 56, 137, 42161, 43114):
        model = 1
    else:
        model = 0
    gl = raw_gl if 0 <= raw_gl <= 2_000_000_000 else 0
    gp = raw_gp if 0 <= raw_gp <= 2_000_000_000 else 0
    raw_l1 = raw_l1_in if 0 <= raw_l1_in <= 1_000_000_000_000_000 else 0
    raw_op = raw_op_in if 0 <= raw_op_in <= 1_000_000_000_000_000 else 0
    exec_u = gl * gp
    l1_u = ((raw_l1 * 5 + 3) // 4) if model == 2 else 0
    op_u = ((raw_op * 5 + 3) // 4) if model == 2 else 0
    tot_u = exec_u + l1_u + op_u

    def split(v):
        v = min(v, 4_500_000_000_000_000_000)
        h = min(v >> 32, 2_147_483_647)
        return v - (h << 32), h

    valid = 1 if (model > 0 and gl > 0 and gp > 0) else 0
    fields = [valid, model, *split(exec_u), *split(l1_u), *split(op_u), *split(tot_u)]
    return valid, ",".join(str(x) for x in fields)


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=3/3", f"selftest failed: {rc} {out}"

    parity = 0
    for args in [
        (10, 21000, 1000, 100, 4),
        (8453, 21000, 1_000_000_000, 1, 3),
        (42220, 100000, 500000, 1_000_000_000_000_000, 999_999_999_999_999),
        (1, 21000, 20_000_000_000, 12345, 67890),
        (1, 21000, 2_000_000_000, 12345, 67890),
        (56, 2_000_000_000, 2_000_000_000, 0, 0),
        (137, 21000, 30_000_000, 500, 500),
        (42161, 50000, 100000, 100, 200),
        (43114, 0, 1000, 100, 200),
        (999, 21000, 1000, 100, 200),
        (10, -5, 1000, -1, 10),
    ]:
        valid, exp = py_eval(*args)
        rc, out, _ = run("eval", *(str(x) for x in args))
        assert rc == (0 if valid else 1) and out == exp, f"mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad_args in [
        (),
        ("eval", "10"),
        ("eval", "xyz", "1", "1", "0", "0"),
        ("badcmd", "1", "2", "3", "4", "5"),
    ]:
        rc, out, _ = run(*bad_args)
        assert rc == 2, f"neg expected rc=2 for {bad_args}, got {rc} {out}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
