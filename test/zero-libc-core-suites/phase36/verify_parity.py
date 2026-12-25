#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_application_core_harness.elf")

CMD_RESET = 1
CMD_GET_STATE = 2
CMD_PREVIEW_TRANSFER = 3
CMD_APPLY_TRANSFER = 4
CMD_APPLY_BATCH2 = 5
CMD_SET_FROZEN = 6
CMD_HTTP_GUARD = 7

RC_OK = 0
RC_CONTRACT_CHANGED = 1
RC_STALE_STATE = 2
RC_FROZEN = 3
RC_INSUFFICIENT_FUNDS = 4
RC_BAD_OP = 5

CONTRACT = 0xC0A7C001
INIT_BAL = 10**21
INIT_SAV = 25
MASK = (1 << 64) - 1


def mix64(x):
    x &= MASK
    x ^= x >> 30
    x = (x * 0xbf58476d1ce4e5b9) & MASK
    x ^= x >> 27
    x = (x * 0x94d049bb133111eb) & MASK
    x ^= x >> 31
    return x


def shash(bal, sav, frozen, contract):
    h = 0x243f6a8885a308d3
    h = mix64(h ^ (bal & MASK))
    h = mix64(h ^ ((bal >> 64) & MASK))
    h = mix64(h ^ (sav & MASK))
    h = mix64(h ^ ((sav >> 64) & MASK))
    h = mix64(h ^ frozen)
    h = mix64(h ^ contract)
    return h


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
    h0 = shash(INIT_BAL, INIT_SAV, 0, CONTRACT)
    b1 = INIT_BAL - 1000
    s1 = INIT_SAV + 1000
    h1 = shash(b1, s1, 0, CONTRACT)
    b2 = b1 - 2500
    s2 = s1 + 2500
    h2 = shash(b2, s2, 0, CONTRACT)
    h3 = shash(b2, s2, 1, CONTRACT)

    cmds = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_GET_STATE, 0, 0, 0, 0),
        (CMD_PREVIEW_TRANSFER, CONTRACT, 0, h0, 1000),
        (CMD_GET_STATE, 0, 0, 0, 0),
        (CMD_APPLY_TRANSFER, CONTRACT, 0, h0, 1000),
        (CMD_APPLY_TRANSFER, CONTRACT, 0, h0, 1),
        (CMD_APPLY_TRANSFER, 0xDEAD, 1, h1, 1),
        (CMD_APPLY_TRANSFER, CONTRACT, 1, 0, 1),
        (CMD_APPLY_BATCH2, 1000, 1500, 1, 1),
        (CMD_APPLY_BATCH2, 1000, 1500, 1, 0),
        (CMD_SET_FROZEN, CONTRACT, 2, 1, 0),
        (CMD_APPLY_TRANSFER, CONTRACT, 3, h3, 1),
        (CMD_HTTP_GUARD, 0, 0, 1, 1),
        (CMD_HTTP_GUARD, 1, 0, 1, 1),
        (CMD_HTTP_GUARD, 0, 2, 1, 1),
        (CMD_HTTP_GUARD, 1, 1, 0, 1),
        (CMD_HTTP_GUARD, 1, 1, 1, 0),
        (CMD_HTTP_GUARD, 1, 1, 1, 1),
        (99, 0, 0, 0, 0),
    ]
    r = run_batch(cmds)
    p = check(r[0] == (RC_OK, 0, 0, 0, 0), f"reset {r[0]}", p)
    p = check(r[1] == (RC_OK, 0, h0, INIT_BAL & MASK, INIT_BAL >> 64), f"state0 {r[1]}", p)
    p = check(r[2] == (RC_OK, b1 & MASK, b1 >> 64, s1 & MASK, s1 >> 64), f"preview {r[2]}", p)
    p = check(r[3] == (RC_OK, 0, h0, INIT_BAL & MASK, INIT_BAL >> 64), f"unchanged after preview {r[3]}", p)
    p = check(r[4] == (RC_OK, 1, h1, b1 & MASK, s1 & MASK), f"apply {r[4]}", p)
    p = check(r[5] == (RC_STALE_STATE, 1, 0, 0, 0), f"stale rev {r[5]}", p)
    p = check(r[6][0] == RC_CONTRACT_CHANGED, f"contract changed {r[6]}", p)
    p = check(r[7] == (RC_STALE_STATE, 1, 0, 0, 0), f"stale hash {r[7]}", p)
    p = check(r[8] == (RC_OK, 1, b2 & MASK, b2 >> 64, s2 & MASK), f"batch preview {r[8]}", p)
    p = check(r[9] == (RC_OK, 2, b2 & MASK, b2 >> 64, s2 & MASK), f"batch apply {r[9]}", p)
    p = check(r[10] == (RC_OK, 3, h3, 1, 0), f"freeze {r[10]}", p)
    p = check(r[11][0] == RC_FROZEN, f"frozen reject {r[11]}", p)
    p = check(r[12][1] == 200, f"http GET state {r[12]}", p)
    p = check(r[13][1] == 405, f"http POST state 405 {r[13]}", p)
    p = check(r[14][1] == 404, f"http missing 404 {r[14]}", p)
    p = check(r[15][1] == 403, f"http origin 403 {r[15]}", p)
    p = check(r[16][1] == 421, f"http host 421 {r[16]}", p)
    p = check(r[17][1] == 200, f"http POST apply 200 {r[17]}", p)
    p = check(r[18][0] == RC_BAD_OP, f"bad op {r[18]}", p)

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
