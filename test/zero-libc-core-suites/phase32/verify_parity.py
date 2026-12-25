#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_source_authoring_core_harness.elf")

CMD_RESET = 1
CMD_HANGUL_COMPOSE = 2
CMD_CHECK_BINDING = 3
CMD_SET_SOURCE = 4
CMD_APPLY_LABEL = 5
CMD_EDITOR_SAVE = 6
CMD_GET_STATE = 7

RC_OK = 0
RC_CAPTURE_REJECT = 1
RC_STALE_SOURCE = 2
RC_UNKNOWN_SYMBOL = 3
RC_LABEL_SKIPPED = 4
RC_FILE_CHANGED = 5
RC_BAD_OP = 6
RC_BAD_ARG = 7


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
    s0 = 0xA1B2C3D4
    s1 = 0xB2C3D4E5

    cmds = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_HANGUL_COMPOSE, 0x1100, 0x1161, 0x11A8, 0), # 각 (U+AC01)
        (CMD_HANGUL_COMPOSE, 0x1100, 0x1161, 0, 0),      # 가 (U+AC00)
        (CMD_HANGUL_COMPOSE, 0x0041, 0x0301, 0, 0),      # non-Hangul passthrough
        (CMD_CHECK_BINDING, 0, 0, 0, 0),                 # refs=1
        (CMD_CHECK_BINDING, 1, 1, 0, 0),                 # refs=2
        (CMD_CHECK_BINDING, 2, 2, 0, 0),                 # refs=1
        (CMD_CHECK_BINDING, 0, 2, 0, 0),                 # capture reject
        (CMD_CHECK_BINDING, 9, 0, 0, 0),                 # bad arg
        (CMD_SET_SOURCE, s0, 3, 0, 0),                   # 3 symbols
        (CMD_APPLY_LABEL, s0, 0, 0x1111, 0),             # rem=2
        (CMD_APPLY_LABEL, 0xDEAD, 1, 0x2222, 0),         # stale source
        (CMD_APPLY_LABEL, s0, 9, 0x2222, 0),             # unknown symbol
        (CMD_APPLY_LABEL, s0, 1, 0x3333, 1),             # malformed skipped
        (CMD_APPLY_LABEL, s0, 1, 0x1111, 0),             # collision flagged, accepted
        (CMD_APPLY_LABEL, s0, 2, 0x2222, 0),             # rem=0
        (CMD_GET_STATE, 0, 0, 0, 0),                     # rem=0, accepted=3
        (CMD_EDITOR_SAVE, s0, s1, 0, 0),                 # save succeeds
        (CMD_EDITOR_SAVE, s0, 0x9999, 0, 0),             # external change conflict
        (CMD_GET_STATE, 0, 0, 0, 0),                     # still s1
        (99, 0, 0, 0, 0),                                # bad op
    ]
    r = run_batch(cmds)
    p = check(r[0] == (RC_OK, 0, 0, 0, 0), f"reset {r[0]}", p)
    p = check(r[1] == (RC_OK, 0xAC01, 1, 0, 0), f"hangul lvt {r[1]}", p)
    p = check(r[2] == (RC_OK, 0xAC00, 1, 0, 0), f"hangul lv {r[2]}", p)
    p = check(r[3] == (RC_OK, 0x0041, 0, 0, 0), f"non hangul {r[3]}", p)
    p = check(r[4] == (RC_OK, 1, 0, 0, 0), f"bind0 {r[4]}", p)
    p = check(r[5] == (RC_OK, 2, 0, 0, 0), f"bind1 {r[5]}", p)
    p = check(r[6] == (RC_OK, 1, 0, 0, 0), f"bind2 {r[6]}", p)
    p = check(r[7][0] == RC_CAPTURE_REJECT, f"capture {r[7]}", p)
    p = check(r[8][0] == RC_BAD_ARG, f"bad bind {r[8]}", p)
    p = check(r[9] == (RC_OK, s0, 3, 0, 0), f"set src {r[9]}", p)
    p = check(r[10] == (RC_OK, 1, 0, 2, 0), f"label0 {r[10]}", p)
    p = check(r[11][0] == RC_STALE_SOURCE, f"stale {r[11]}", p)
    p = check(r[12][0] == RC_UNKNOWN_SYMBOL, f"unknown {r[12]}", p)
    p = check(r[13] == (RC_LABEL_SKIPPED, 0, 1, 2, 0), f"skipped {r[13]}", p)
    p = check(r[14] == (RC_OK, 1, 0, 1, 1), f"collision {r[14]}", p)
    p = check(r[15] == (RC_OK, 1, 0, 0, 0), f"label2 {r[15]}", p)
    p = check(r[16] == (RC_OK, s0, s0, 0, 3), f"state0 {r[16]}", p)
    p = check(r[17] == (RC_OK, s1, 0, 0, 0), f"save ok {r[17]}", p)
    p = check(r[18] == (RC_FILE_CHANGED, s0, 0, 0, 0), f"save conflict {r[18]}", p)
    p = check(r[19] == (RC_OK, s1, s1, 0, 3), f"state1 {r[19]}", p)
    p = check(r[20][0] == RC_BAD_OP, f"bad op {r[20]}", p)

    bad = subprocess.run(
        [ELF],
        input=b"\xaa\xbb",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )
    p = check(bad.returncode == 4 and b"BAD_INPUT_LEN" in bad.stderr, f"bad len {bad.returncode}", p)

    print(f"FULL_PARITY_PASS checks={p}/{p}")


if __name__ == "__main__":
    main()
