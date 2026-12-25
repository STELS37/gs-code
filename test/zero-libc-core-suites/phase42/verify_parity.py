#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

MASK64 = (1 << 64) - 1

CMD_CYCLE_ARBITRARY = 1
CMD_CYCLE_ANY_THREE = 2
CMD_CYCLE_EVEN = 3
CMD_CYCLE_ODD = 4
CMD_CYCLE_ROT_PROJ = 5
CMD_CYCLE_SIGNED_RES = 6
CMD_CYCLE_FULL_ABI = 7
CMD_CYCLE_DYNAMIC_ENTRY = 8
CMD_CYCLE_ANY_FOUR = 9
CMD_CYCLE_ANY_SIX = 10
CMD_RESIDUE_CLASS = 11

RC_OK = 0
RC_BAD_MOD = 1
RC_BAD_BOUND = 2
RC_BAD_OP = 3


def to_i64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


def to_u64(v):
    return v & MASK64


def max0(n):
    return n if n > 0 else 0


def alt_sum(n):
    k = max0(n)
    return 3 * (k // 2) + 2 * (k % 2)


def rot_sum(n):
    k = max0(n)
    return 9 * (k // 3) + [0, 1, 5][k % 3]


def ref_exec(cmd, a0, a1, a2, a3):
    n, c, y, z = to_i64(a0), to_i64(a1), to_i64(a2), to_i64(a3)
    if cmd == CMD_CYCLE_ARBITRARY:
        return (RC_OK, to_u64(alt_sum(n)), 0, 0, 0)
    if cmd == CMD_CYCLE_ANY_THREE:
        return (RC_OK, to_u64(rot_sum(n)), 0, 0, 0)
    if cmd == CMD_CYCLE_EVEN:
        return (RC_OK, to_u64(3 * max0(n) * c), 0, 0, 0)
    if cmd == CMD_CYCLE_ODD:
        return (RC_OK, 0 if n < 0 else to_u64((3 * n + 2) * c), 0, 0, 0)
    if cmd == CMD_CYCLE_ROT_PROJ:
        return (RC_OK, 0 if n < 0 else to_u64(9 * n + 5), 0, 0, 0)
    if cmd == CMD_CYCLE_SIGNED_RES:
        return (RC_OK, to_u64((n * n) % 3), 0, 0, 0)
    if cmd == CMD_CYCLE_FULL_ABI:
        return (RC_OK, to_u64(rot_sum(n) + c + y + z), 0, 0, 0)
    if cmd == CMD_CYCLE_DYNAMIC_ENTRY:
        k = max0(n)
        if c == 0:
            return (RC_OK, to_u64(2 * k * y), 0, 0, 0)
        step = 1 if c < 0 else 2
        return (RC_OK, to_u64((3 * (k // 2) + (k % 2) * step) * y), 0, 0, 0)
    if cmd == CMD_CYCLE_ANY_FOUR:
        if n > 10000:
            return (RC_BAD_BOUND, 0, 0, 0, 0)
        x, py, a = 1, 0, 0
        for _ in range(max0(n)):
            a += 1 if x < 0 else 4
            x, py = -py, x
        return (RC_OK, to_u64(a), 0, 0, 0)
    if cmd == CMD_CYCLE_ANY_SIX:
        if n > 10000:
            return (RC_BAD_BOUND, 0, 0, 0, 0)
        x, py, a = -1, 0, 0
        for _ in range(max0(n)):
            a += 1 if x < 0 else 4
            x, py = -py, x + py
        return (RC_OK, to_u64(a), 0, 0, 0)
    if cmd == CMD_RESIDUE_CLASS:
        if c < 2 or y < 0 or y >= c:
            return (RC_BAD_MOD, 0, 0, 0, 0)
        m = ((n % c) + c) % c
        return (RC_OK, 1 if m == y else 0, to_u64(m), 0, 0)
    return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_recurrence_cycle_core_harness.elf")
    cmds = [
        (CMD_CYCLE_ARBITRARY, to_u64(-5), 0, 0, 0),
        (CMD_CYCLE_ARBITRARY, 0, 0, 0, 0),
        (CMD_CYCLE_ARBITRARY, 1, 0, 0, 0),
        (CMD_CYCLE_ARBITRARY, 17, 0, 0, 0),
        (CMD_CYCLE_ANY_THREE, to_u64(-1), 0, 0, 0),
        (CMD_CYCLE_ANY_THREE, 0, 0, 0, 0),
        (CMD_CYCLE_ANY_THREE, 1, 0, 0, 0),
        (CMD_CYCLE_ANY_THREE, 2, 0, 0, 0),
        (CMD_CYCLE_ANY_THREE, 100, 0, 0, 0),
        (CMD_CYCLE_EVEN, to_u64(-3), 5, 0, 0),
        (CMD_CYCLE_EVEN, 10, to_u64(-4), 0, 0),
        (CMD_CYCLE_ODD, to_u64(-1), 9, 0, 0),
        (CMD_CYCLE_ODD, 0, 9, 0, 0),
        (CMD_CYCLE_ODD, 7, 3, 0, 0),
        (CMD_CYCLE_ROT_PROJ, to_u64(-1), 0, 0, 0),
        (CMD_CYCLE_ROT_PROJ, 0, 0, 0, 0),
        (CMD_CYCLE_ROT_PROJ, 42, 0, 0, 0),
        (CMD_CYCLE_SIGNED_RES, to_u64(-5), 0, 0, 0),
        (CMD_CYCLE_SIGNED_RES, 0, 0, 0, 0),
        (CMD_CYCLE_SIGNED_RES, 6, 0, 0, 0),
        (CMD_CYCLE_FULL_ABI, 11, 2, to_u64(-5), 100),
        (CMD_CYCLE_DYNAMIC_ENTRY, 5, 0, 3, 0),
        (CMD_CYCLE_DYNAMIC_ENTRY, 5, to_u64(-2), 3, 0),
        (CMD_CYCLE_DYNAMIC_ENTRY, 5, 2, 3, 0),
        (CMD_CYCLE_ANY_FOUR, 0, 0, 0, 0),
        (CMD_CYCLE_ANY_FOUR, 1, 0, 0, 0),
        (CMD_CYCLE_ANY_FOUR, 12, 0, 0, 0),
        (CMD_CYCLE_ANY_FOUR, 10001, 0, 0, 0),  # bound rejected
        (CMD_CYCLE_ANY_SIX, 0, 0, 0, 0),
        (CMD_CYCLE_ANY_SIX, 1, 0, 0, 0),
        (CMD_CYCLE_ANY_SIX, 18, 0, 0, 0),
        (CMD_CYCLE_ANY_SIX, 10001, 0, 0, 0),   # bound rejected
        (CMD_RESIDUE_CLASS, to_u64(-128), 7, 5, 0),
        (CMD_RESIDUE_CLASS, to_u64(-1), 5, 4, 0),
        (CMD_RESIDUE_CLASS, 127, 31, 3, 0),
        (CMD_RESIDUE_CLASS, 10, 1, 0, 0),      # bad modulus
        (CMD_RESIDUE_CLASS, 10, 5, 5, 0),      # bad remainder
        (99, 0, 0, 0, 0),                      # bad op
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    passed = 0
    for i, c in enumerate(cmds):
        got = struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40])
        exp = ref_exec(*c)
        if got != exp:
            print(f"MISMATCH cmd#{i} {c}: got={got} exp={exp}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cmds)}")


if __name__ == "__main__":
    main()
