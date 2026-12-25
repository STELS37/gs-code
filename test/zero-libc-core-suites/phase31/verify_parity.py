#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_application_host_core_harness.elf")

CMD_RESET = 1
CMD_APPLY_ADD = 2
CMD_APPLY_CHARGE = 3
CMD_UPGRADE_ADD_FEE = 4
CMD_UPGRADE_VIEW = 5
CMD_UPGRADE_INVARIANT = 6
CMD_ORIGIN_VALIDATE = 7
CMD_GET_IDENTITY = 8

RC_OK = 0
RC_UNCHANGED = 1
RC_CONTRACT_CHANGED = 2
RC_STALE_IDENTITY = 3
RC_PRECOND_FAIL = 4
RC_UNKNOWN_OP = 5
RC_INVARIANT_VIOLATION = 6
RC_INVALID_ORIGIN = 7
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


def state_hash(count, fee, has_fee, blocks, contract):
    h = 0x517cc1b727220a95
    h = mix64(h ^ (count & MASK))
    h = mix64(h ^ (fee & MASK))
    h = mix64(h ^ (has_fee & MASK))
    h = mix64(h ^ (blocks & MASK))
    h = mix64(h ^ (contract & MASK))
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
    c0 = 0x10000001
    c1 = 0x20000002
    c2 = 0x30000003
    c3 = 0x40000004
    h0 = state_hash(0, 0, 0, 64, c0)
    h1 = state_hash(5, 0, 0, 64, c0)
    h2 = state_hash(5, 3, 1, 64, c1)
    h3 = state_hash(12, 3, 1, 64, c1)
    h4 = state_hash(12, 3, 1, 64, c2)
    h5 = state_hash(12, 6, 1, 64, c2)

    cmds = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_GET_IDENTITY, 0, 0, 0, 0),
        (CMD_APPLY_CHARGE, c0, 0, h0, 1),          # unknown op before upgrade
        (CMD_APPLY_ADD, c0, 0, h0, 5),             # count=5, rev=1, view=10
        (CMD_APPLY_ADD, c0, 0, h0, 1),             # stale identity
        (CMD_UPGRADE_ADD_FEE, 3, c1, 0, 0),        # gen=1, ver=1, rev=2, linked=64, copied=0
        (CMD_UPGRADE_ADD_FEE, 3, c1, 0, 0),        # duplicate -> unchanged
        (CMD_APPLY_ADD, c0, 2, h2, 7),             # old contract rejected
        (CMD_APPLY_ADD, c1, 2, h2, 7),             # count=12, rev=3, view=24
        (CMD_UPGRADE_VIEW, 3, c2, 0, 0),           # view-only retains gen=1, rev=4, view=36
        (CMD_UPGRADE_VIEW, 3, c2, 0, 0),           # duplicate -> unchanged
        (CMD_ORIGIN_VALIDATE, 3, h4, h4, 0),       # valid lineage (src_rev=3)
        (CMD_ORIGIN_VALIDATE, 3, 0, h4, 0),        # tampered target hash rejected
        (CMD_ORIGIN_VALIDATE, 9, h4, h4, 0),       # wrong src_rev rejected
        (CMD_UPGRADE_INVARIANT, 100, c3, 0, 0),    # violates count=12 < 100
        (CMD_GET_IDENTITY, 0, 0, 0, 0),            # unchanged at c2, rev=4, gen=1
        (CMD_APPLY_CHARGE, c2, 4, h4, 3),          # fee=6, rev=5, view=36
        (CMD_APPLY_ADD, c2, 5, h5, (1 << 64) - 1), # negative n=-1 rejected
        (99, 0, 0, 0, 0),                          # bad op
    ]
    r = run_batch(cmds)
    p = check(r[0] == (RC_OK, 0, 0, 0, 0), f"reset {r[0]}", p)
    p = check(r[1] == (RC_OK, c0, 0, h0, 0), f"id0 {r[1]}", p)
    p = check(r[2][0] == RC_UNKNOWN_OP, f"charge before upg {r[2]}", p)
    p = check(r[3] == (RC_OK, 1, h1, 5, 10), f"add5 {r[3]}", p)
    p = check(r[4] == (RC_STALE_IDENTITY, 1, h1, 0, 0), f"stale {r[4]}", p)
    p = check(r[5] == (RC_OK, 2, h2, 64, 0) if False else r[5] == (RC_OK, 2, 1, 64, 0), f"upg fee {r[5]}", p)
    p = check(r[6] == (RC_UNCHANGED, 2, 1, 0, 0), f"dup upg fee {r[6]}", p)
    p = check(r[7] == (RC_CONTRACT_CHANGED, c1, 0, 0, 0), f"old contract {r[7]}", p)
    p = check(r[8] == (RC_OK, 3, h3, 12, 24), f"add7 {r[8]}", p)
    p = check(r[9] == (RC_OK, 4, 1, 36, 1), f"upg view {r[9]}", p)
    p = check(r[10] == (RC_UNCHANGED, 4, 1, 0, 0), f"dup upg view {r[10]}", p)
    p = check(r[11] == (RC_OK, 3, h4, 0, 0), f"origin ok {r[11]}", p)
    p = check(r[12] == (RC_INVALID_ORIGIN, 3, h4, 0, 0), f"origin bad hash {r[12]}", p)
    p = check(r[13] == (RC_INVALID_ORIGIN, 3, h4, 0, 0), f"origin bad rev {r[13]}", p)
    p = check(r[14] == (RC_INVARIANT_VIOLATION, 4, 1, h4, 0), f"bad inv {r[14]}", p)
    p = check(r[15] == (RC_OK, c2, 4, h4, (1 << 32) | 1), f"id unchanged {r[15]}", p)
    p = check(r[16] == (RC_OK, 5, h5, 6, 36), f"charge3 {r[16]}", p)
    p = check(r[17][0] == RC_PRECOND_FAIL, f"neg arg {r[17]}", p)
    p = check(r[18][0] == RC_BAD_OP, f"bad op {r[18]}", p)

    # Negative malformed stdin length test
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
