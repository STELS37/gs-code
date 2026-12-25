#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_parser_core_harness.elf")

CMD_ATOM = 1
CMD_ARGUMENT = 2
CMD_FOLLOW = 3
CMD_CONTINUE = 4
CMD_NEST_CHECK = 5
CMD_SWEEP_ALL = 6

RC_OK = 0
RC_NESTING_EXCEEDED = 1
RC_BAD_ARG = 2
RC_BAD_OP = 3

MASK = (1 << 64) - 1


def run_batch(cmds):
    payload = b"".join(struct.pack("<4Q", *c) for c in cmds)
    proc = subprocess.run(
        [ELF],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=True,
    )
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<4Q", proc.stdout[i * 32:(i + 1) * 32]) for i in range(len(cmds))]


def fnv_mix(h, v):
    return ((h ^ v) * 1099511628211) & MASK


def ref_atom(head, paren, call):
    if head == 7:
        return 10
    if 1 <= head <= 4:
        return head
    if head == 5 and paren:
        return 5
    if head == 6:
        return 6
    if paren and call:
        return call + 6
    return 0


def ref_arg(state, nxt):
    if state == 0:
        return 0 if nxt == 1 else 1
    return 2 if nxt == 2 else 0


def ref_follow(a, b):
    return 1 if b >= a else 0


def ref_cont(fin, nxt):
    return 1 if (not fin and nxt) else 0


def check(cond, msg, passed):
    if not cond:
        print(f"FAIL: {msg}", file=sys.stderr)
        sys.exit(1)
    return passed + 1


def main():
    p = 0
    cmds = []
    expected = []

    h = 14695981039346656037
    # Exhaustive 64 atom states
    for head in range(8):
        for paren in range(2):
            for call in range(4):
                e = ref_atom(head, paren, call)
                h = fnv_mix(h, e)
                cmds.append((CMD_ATOM, head, paren, call))
                expected.append((RC_OK, e, 0, 0))

    # Exhaustive 6 argument states
    for state in range(2):
        for nxt in range(3):
            e = ref_arg(state, nxt)
            h = fnv_mix(h, e)
            cmds.append((CMD_ARGUMENT, state, nxt, 0))
            expected.append((RC_OK, e, 0, 0))

    # Exhaustive 64 follow states
    for a in range(8):
        for b in range(8):
            e = ref_follow(a, b)
            h = fnv_mix(h, e)
            cmds.append((CMD_FOLLOW, a, b, 0))
            expected.append((RC_OK, e, 0, 0))

    # Exhaustive 4 continue states
    for fin in range(2):
        for nxt in range(2):
            e = ref_cont(fin, nxt)
            h = fnv_mix(h, e)
            cmds.append((CMD_CONTINUE, fin, nxt, 0))
            expected.append((RC_OK, e, 0, 0))

    # Run in chunks of <= 120 commands to stay inside MAX_IN=4096
    for off in range(0, len(cmds), 100):
        res = run_batch(cmds[off:off + 100])
        for got, exp in zip(res, expected[off:off + 100]):
            p = check(got == exp, f"idx {off}: {got} != {exp}", p)

    # Sweep + nest boundary + negative tests
    tail = [
        (CMD_SWEEP_ALL, 0, 0, 0),
        (CMD_NEST_CHECK, 0, 0, 0),
        (CMD_NEST_CHECK, 384, 0, 0),
        (CMD_NEST_CHECK, 385, 0, 0),
        (CMD_ATOM, 8, 0, 0),
        (CMD_ARGUMENT, 2, 0, 0),
        (CMD_FOLLOW, 0, 8, 0),
        (CMD_CONTINUE, 2, 0, 0),
        (99, 0, 0, 0),
    ]
    r = run_batch(tail)
    p = check(r[0] == (RC_OK, 138, h, 0), f"sweep {r[0]} != {(RC_OK, 138, h, 0)}", p)
    p = check(r[1] == (RC_OK, 0, 0, 0), f"nest0 {r[1]}", p)
    p = check(r[2] == (RC_OK, 384, 0, 0), f"nest384 {r[2]}", p)
    p = check(r[3] == (RC_NESTING_EXCEEDED, 385, 0, 0), f"nest385 {r[3]}", p)
    p = check(r[4][0] == RC_BAD_ARG, f"bad atom {r[4]}", p)
    p = check(r[5][0] == RC_BAD_ARG, f"bad arg {r[5]}", p)
    p = check(r[6][0] == RC_BAD_ARG, f"bad follow {r[6]}", p)
    p = check(r[7][0] == RC_BAD_ARG, f"bad cont {r[7]}", p)
    p = check(r[8][0] == RC_BAD_OP, f"bad op {r[8]}", p)

    bad = subprocess.run(
        [ELF],
        input=b"\x01\x02\x03",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )
    p = check(bad.returncode == 4 and b"BAD_INPUT_LEN" in bad.stderr, f"bad len {bad.returncode}", p)

    print(f"FULL_PARITY_PASS checks={p}/{p}")


if __name__ == "__main__":
    main()
