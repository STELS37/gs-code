#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_util_text.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def is_stripped(u):
    return (0 <= u <= 8) or u in (11, 12, 127) or (14 <= u <= 31) or (8234 <= u <= 8238) or (8294 <= u <= 8297)


def is_hi(u):
    return 55296 <= u <= 56319


def is_lo(u):
    return 56320 <= u <= 57343


def py_sanitize(units):
    return [u for u in units if not is_stripped(u)]


def py_unpaired(units):
    st = 0
    for u in units:
        if st == 2:
            st = 2
        elif st == 1:
            st = 0 if is_lo(u) else 2
        else:
            st = 1 if is_hi(u) else (2 if is_lo(u) else 0)
    return 0 if st == 0 else 1


def py_truncate(units, max_cp):
    n = len(units)
    if max_cp == 0 or n == 0:
        return 0
    if n <= max_cp:
        return n
    end_u, cnt, prev_hi = 0, 0, 0
    for u in units:
        if prev_hi == 1:
            if is_lo(u):
                end_u += 1
                prev_hi = 0
            elif cnt >= max_cp:
                prev_hi = 0
            elif is_hi(u):
                end_u += 1
                cnt += 1
                prev_hi = 1
            else:
                end_u += 1
                cnt += 1
                prev_hi = 0
        else:
            if cnt >= max_cp:
                pass
            elif is_hi(u):
                end_u += 1
                cnt += 1
                prev_hi = 1
            else:
                end_u += 1
                cnt += 1
                prev_hi = 0
    return end_u


def csv(units):
    return ",".join(str(u) for u in units)


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", f"selftest failed: {rc} {out}"

    parity = 0
    # sanitize
    for units in [
        [],
        [65, 66, 67],
        [0, 8, 9, 10, 11, 12, 13, 14, 31, 32, 127],
        [65, 8234, 8238, 8294, 8297, 8206, 8207, 66],
    ]:
        kept = py_sanitize(units)
        exp = str(len(kept)) + ("," + csv(kept) if kept else "")
        rc, out, _ = run("sanitize", csv(units))
        assert rc == 0 and out == exp, f"sanitize mismatch {units}: {rc} {out} vs {exp}"
        parity += 1

    # unpaired
    for units in [
        [],
        [65, 66],
        [55357, 56832],
        [55357],
        [56832],
        [55357, 65, 56832],
        [55357, 55357, 56832],
    ]:
        bad = py_unpaired(units)
        rc, out, _ = run("unpaired", csv(units))
        assert rc == bad and out == str(bad), f"unpaired mismatch {units}: {rc} {out} vs {bad}"
        parity += 1

    # truncate
    for max_cp, units in [
        (0, [65, 66]),
        (3, []),
        (5, [65, 66, 67]),
        (2, [65, 55357, 56832, 66]),
        (1, [55357, 56832, 66]),
        (2, [55357, 65, 66, 67]),
        (3, [65, 55357, 56832, 66, 67]),
    ]:
        exp = str(py_truncate(units, max_cp))
        rc, out, _ = run("truncate", str(max_cp), csv(units))
        assert rc == 0 and out == exp, f"truncate mismatch {max_cp} {units}: {rc} {out} vs {exp}"
        parity += 1

    # negative fail-closed
    neg = 0
    for bad_args in [
        (),
        ("sanitize", "65536"),
        ("unpaired", "abc"),
        ("truncate", "-1", "65"),
    ]:
        rc, out, _ = run(*bad_args)
        assert rc == 2, f"neg expected rc=2 for {bad_args}, got {rc} {out}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
