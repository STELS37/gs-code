#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_source_view_core_harness.elf")

CMD_RESET = 1
CMD_LOCALE_PICK = 2
CMD_IDENT_CLASS = 3
CMD_ALLOC_ID = 4
CMD_BIND_ALIAS = 5
CMD_PROJECT_RT = 6
CMD_VALIDATE_SPAN = 7

RC_OK = 0
RC_INVALID_IDENT = 1
RC_UNEXPECTED_CHAR = 2
RC_INVALID_TEXT_LITERAL = 3
RC_ALIAS_CONFLICT = 4
RC_AMBIGUOUS_ALIAS = 5
RC_BAD_SPAN = 6
RC_BAD_ARG = 7
RC_BAD_OP = 8

MASK = (1 << 64) - 1


def mix64(x):
    x &= MASK
    x ^= x >> 30
    x = (x * 0xbf58476d1ce4e5b9) & MASK
    x ^= x >> 27
    x = (x * 0x94d049bb133111eb) & MASK
    x ^= x >> 31
    return x


def run_batch(cmds):
    payload = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run(
        [ELF],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=True,
    )
    assert len(proc.stdout) == 40 * len(cmds)
    return [struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40]) for i in range(len(cmds))]


def check(cond, msg, passed):
    if not cond:
        print(f"FAIL: {msg}", file=sys.stderr)
        sys.exit(1)
    return passed + 1


def main():
    p = 0
    sem = 0xCAFEBABE12345678
    base_id = 0x3B100

    cmds = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_LOCALE_PICK, 2, 3, 4, 0),
        (CMD_LOCALE_PICK, 0, 3, 4, 0),
        (CMD_LOCALE_PICK, 0, 0, 4, 0),
        (CMD_LOCALE_PICK, 0, 0, 0, 0),
        (CMD_IDENT_CLASS, ord("a"), 1, 0, 0),
        (CMD_IDENT_CLASS, ord("5"), 0, 0, 0),
        (CMD_IDENT_CLASS, 0x03B1, 1, 0, 0),
        (CMD_IDENT_CLASS, 0x0430, 1, 0, 0),
        (CMD_IDENT_CLASS, 0x4E2D, 1, 0, 0),
        (CMD_IDENT_CLASS, 0x10400, 1, 0, 0),
        (CMD_IDENT_CLASS, 0x0301, 0, 0, 0),
        (CMD_IDENT_CLASS, 0x0301, 1, 0, 0),
        (CMD_IDENT_CLASS, 0x202E, 0, 0, 0),
        (CMD_IDENT_CLASS, 0xD800, 1, 0, 0),
        (CMD_ALLOC_ID, base_id, base_id, 0, 0),
        (CMD_BIND_ALIAS, 0, 0, 0x777, 0),
        (CMD_BIND_ALIAS, 0, 1, 0x777, 0),
        (CMD_BIND_ALIAS, 1, 0, 0x777, 0),
        (CMD_VALIDATE_SPAN, 2, 10, 0, (12 << 32) | 20),
        (CMD_VALIDATE_SPAN, 10, 2, 0, (12 << 32) | 20),
        (CMD_VALIDATE_SPAN, 0, 25, 0, (12 << 32) | 20),
        (99, 0, 0, 0, 0),
    ]
    for loc in range(8):
        cmds.append((CMD_PROJECT_RT, loc, sem, 0, 0))
    cmds.append((CMD_PROJECT_RT, 8, sem, 0, 0))

    r = run_batch(cmds)
    p = check(r[0] == (RC_OK, 0, 0, 0, 0), f"reset {r[0]}", p)
    p = check(r[1] == (RC_OK, 2, 0, 0, 0), f"loc manual {r[1]}", p)
    p = check(r[2] == (RC_OK, 3, 0, 0, 0), f"loc pref {r[2]}", p)
    p = check(r[3] == (RC_OK, 4, 0, 0, 0), f"loc sys {r[3]}", p)
    p = check(r[4] == (RC_OK, 1, 0, 0, 0), f"loc def {r[4]}", p)
    p = check(r[5] == (RC_OK, 1, 0, 0, 0), f"ascii {r[5]}", p)
    p = check(r[6] == (RC_OK, 2, 0, 0, 0), f"digit cont {r[6]}", p)
    p = check(r[7] == (RC_OK, 1, 0, 0, 0), f"greek {r[7]}", p)
    p = check(r[8] == (RC_OK, 1, 0, 0, 0), f"cyr {r[8]}", p)
    p = check(r[9] == (RC_OK, 1, 0, 0, 0), f"cjk {r[9]}", p)
    p = check(r[10] == (RC_OK, 1, 0, 0, 0), f"deseret {r[10]}", p)
    p = check(r[11] == (RC_OK, 2, 0, 0, 0), f"comb cont {r[11]}", p)
    p = check(r[12][0] == RC_INVALID_IDENT, f"comb start {r[12]}", p)
    p = check(r[13][0] == RC_UNEXPECTED_CHAR, f"bidi {r[13]}", p)
    p = check(r[14][0] == RC_INVALID_TEXT_LITERAL, f"surrogate {r[14]}", p)
    p = check(r[15] == (RC_OK, mix64(base_id ^ 0x5f), 1, 0, 0), f"alloc disambig {r[15]}", p)
    p = check(r[16] == (RC_OK, 0, 0x777, 0, 0), f"bind s0 {r[16]}", p)
    p = check(r[17][0] == RC_AMBIGUOUS_ALIAS, f"ambig {r[17]}", p)
    p = check(r[18] == (RC_OK, 1, 0x777, 0, 0), f"bind s1 {r[18]}", p)
    p = check(r[19] == (RC_OK, 1, 0, 0, 0), f"span ok {r[19]}", p)
    p = check(r[20][0] == RC_BAD_SPAN, f"span rev {r[20]}", p)
    p = check(r[21][0] == RC_BAD_SPAN, f"span oob {r[21]}", p)
    p = check(r[22][0] == RC_BAD_OP, f"bad op {r[22]}", p)
    for loc in range(8):
        p = check(r[23 + loc] == (RC_OK, mix64(sem ^ (loc + 1)), sem, 0, 0), f"loc rt {loc} {r[23 + loc]}", p)
    p = check(r[31][0] == RC_BAD_ARG, f"bad loc {r[31]}", p)

    bad = subprocess.run(
        [ELF],
        input=b"\x01\x02",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )
    p = check(bad.returncode == 4 and b"BAD_INPUT_LEN" in bad.stderr, f"bad len {bad.returncode}", p)

    print(f"FULL_PARITY_PASS checks={p}/{p}")


if __name__ == "__main__":
    main()
