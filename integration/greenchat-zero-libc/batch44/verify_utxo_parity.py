#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_utxo.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_fee(inputs, outputs, fee_rate, input_vb, output_vb, overhead_vb):
    if (1 <= inputs <= 100000 and 1 <= outputs <= 100000 and
            1 <= fee_rate <= 100000000 and 1 <= input_vb <= 10000 and
            1 <= output_vb <= 10000 and 1 <= overhead_vb <= 10000):
        return fee_rate * (overhead_vb + inputs * input_vb + outputs * output_vb)
    return -1


def py_select(vals, amount, fee_rate, dust, input_vb, output_vb, overhead_vb):
    if (amount < 1 or amount > 9007199254740991 or dust < 0 or dust > 9007199254740991 or
            fee_rate < 1 or fee_rate > 100000000 or input_vb < 1 or input_vb > 10000 or
            output_vb < 1 or output_vb > 10000 or overhead_vb < 1 or overhead_vb > 10000):
        return -1
    acc = 0
    for i, v in enumerate(vals):
        if acc < 0:
            break
        cnt = i + 1
        ntot = acc + v if (acc <= 4503599627370495 and v <= 4503599627370495) else 9007199254740991
        fwc = py_fee(cnt, 2, fee_rate, input_vb, output_vb, overhead_vb)
        chg = ntot - amount - fwc if fwc >= 0 else -1
        fnc = py_fee(cnt, 1, fee_rate, input_vb, output_vb, overhead_vb)
        rem = ntot - amount - fnc if fnc >= 0 else -1
        if fwc >= 0 and chg >= dust:
            acc = -(cnt * 4 + 1)
        elif fnc >= 0 and 0 <= rem < dust:
            acc = -(cnt * 4 + 2)
        else:
            acc = ntot
    return -acc if (-1000000 <= acc < 0) else 0


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", f"selftest failed: {rc} {out}"

    parity = 0
    for args in [
        (1, 2, 10, 68, 31, 11),
        (2, 1, 25, 68, 31, 11),
        (0, 2, 10, 68, 31, 11),
        (1, 2, 0, 68, 31, 11),
    ]:
        exp = py_fee(*args)
        rc, out, _ = run("fee", *(str(x) for x in args))
        assert rc == (0 if exp >= 0 else 1) and out == str(exp), f"fee mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    for vals, args in [
        ([50000, 30000], (10000, 10, 546, 68, 31, 11)),
        ([11200], (10000, 10, 546, 68, 31, 11)),
        ([8000, 8000], (10000, 10, 546, 68, 31, 11)),
        ([5000], (10000, 10, 546, 68, 31, 11)),
        ([], (10000, 10, 546, 68, 31, 11)),
        ([50000], (0, 10, 546, 68, 31, 11)),
    ]:
        exp = py_select(vals, *args)
        csv = ",".join(str(v) for v in vals)
        rc, out, _ = run("select", *(str(x) for x in args), csv)
        assert rc == (0 if exp > 0 else 1) and out == str(exp), f"select mismatch {vals} {args}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("fee", "1"), ("select", "10000", "10", "546", "68", "31", "11", "abc"), ("fee", "x", "1", "1", "1", "1", "1")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
