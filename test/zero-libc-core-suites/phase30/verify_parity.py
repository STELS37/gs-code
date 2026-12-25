#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_active_goals_core_harness.elf")

CMD_RESET = 1
CMD_DEFINE_TASK = 2
CMD_ACTIVATE = 3
CMD_EDIT = 4
CMD_ATOMIC_REPLACE = 5
CMD_CHECK_BINDING = 6
CMD_GET_STATE = 7

FN_BASE = 0
FN_OBS = 1
FN_IND = 2

RC_OK = 0
RC_UNCHANGED = 1
RC_UNPROVEN_ACTIVE_GOALS = 2
RC_STALE_REVISION = 3
RC_BAD_TASK = 4
RC_BAD_FN = 5
RC_BINDING_MISMATCH = 6
RC_BAD_OP = 7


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
    assert len(proc.stdout) == 40 * len(cmds), (len(proc.stdout), len(cmds))
    return [struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40]) for i in range(len(cmds))]


def exec_hash(fn_id, sem):
    mask = (1 << 64) - 1
    h = (0x9e3779b97f4a7c15 ^ ((fn_id * 0xbf58476d1ce4e5b9) & mask) ^ sem) & mask
    h ^= h >> 30
    h = (h * 0xbf58476d1ce4e5b9) & mask
    h ^= h >> 27
    h = (h * 0x94d049bb133111eb) & mask
    h ^= h >> 31
    return h


def check(cond, msg, passed):
    if not cond:
        print(f"FAIL: {msg}", file=sys.stderr)
        sys.exit(1)
    return passed + 1


def main():
    p = 0

    # Batch 1: Full lifecycle parity (preview, activate, unchanged, reuse, unproven reject, sem reuse, state)
    cmds1 = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_DEFINE_TASK, FN_OBS, 0, 0, 0),
        (CMD_GET_STATE, 0, 0, 0, 0),
        (CMD_ACTIVATE, 0, 0, 1, 0),          # preview only
        (CMD_GET_STATE, 0, 0, 0, 0),          # still inactive, rev=0
        (CMD_ACTIVATE, 0, 0, 0, 0),          # real activate -> rev=1
        (CMD_ACTIVATE, 0, 1, 0, 0),          # duplicate -> unchanged
        (CMD_EDIT, FN_IND, 7, 0x3007, 1),    # independent -> reused=1, checked=0, rev=2
        (CMD_GET_STATE, 0, 0, 0, 0),          # verified_rev stays 1
        (CMD_EDIT, FN_BASE, 2, 0x1002, 2),   # breaks observed -> unproven
        (CMD_GET_STATE, 0, 0, 0, 0),          # rev stays 2
        (CMD_EDIT, FN_BASE, 1, 0x1001, 2),   # sem equivalent -> sem_reused=1, rev=3
        (CMD_GET_STATE, 0, 0, 0, 0),          # verified_rev advances to 3
    ]
    r = run_batch(cmds1)
    p = check(r[0] == (RC_OK, 0, 0, 0, 0), f"reset {r[0]}", p)
    p = check(r[1] == (RC_OK, 0, 0, 0, 0), f"define0 {r[1]}", p)
    p = check(r[2] == (RC_OK, 0, 0, 0, 0), f"state0 {r[2]}", p)
    p = check(r[3] == (RC_OK, 1, 0, 0, 0), f"preview {r[3]}", p)
    p = check(r[4] == (RC_OK, 0, 0, 0, 0), f"after preview {r[4]}", p)
    p = check(r[5] == (RC_OK, 1, 1, 0, 0), f"activate {r[5]}", p)
    p = check(r[6] == (RC_UNCHANGED, 0, 1, 0, 0), f"dup activate {r[6]}", p)
    p = check(r[7] == (RC_OK, 0, 1, 0, 2), f"edit ind {r[7]}", p)
    p = check(r[8] == (RC_OK, 2, 1, 1, 1), f"state after ind {r[8]}", p)
    p = check(r[9] == (RC_UNPROVEN_ACTIVE_GOALS, 1, 0, 0, 2), f"bad base {r[9]}", p)
    p = check(r[10] == (RC_OK, 2, 1, 1, 1), f"state unchanged {r[10]}", p)
    p = check(r[11] == (RC_OK, 0, 0, 1, 3), f"sem equiv {r[11]}", p)
    p = check(r[12] == (RC_OK, 3, 1, 3, 1), f"state after sem {r[12]}", p)

    # Batch 2: Atomic replacement & stale proposal rejection
    cmds2 = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_DEFINE_TASK, FN_OBS, 0, 0, 0),
        (CMD_DEFINE_TASK, FN_OBS, 1, 0, 0),
        (CMD_ACTIVATE, 0, 0, 0, 0),           # rev=1
        (CMD_ACTIVATE, 1, 1, 0, 0),           # fails unproven (base=1, need 2)
        (CMD_EDIT, FN_IND, 5, 0x3005, 0),     # stale rev=0
        (CMD_ATOMIC_REPLACE, 0, 1, 3, 0x1003), # fails unproven (base=3, need 2)
        (CMD_ATOMIC_REPLACE, 0, 1, 2, 0x1002), # succeeds atomically -> rev=2, active=1
        (CMD_GET_STATE, 0, 0, 0, 0),           # retired flag=2
        (CMD_GET_STATE, 1, 0, 0, 0),           # active flag=1, verified_rev=2
        (CMD_ACTIVATE, 0, 2, 0, 0),            # retired task cannot reactivate
        (CMD_EDIT, FN_BASE, 99, 0x1099, 2),    # violates task 1 -> unproven
    ]
    r2 = run_batch(cmds2)
    p = check(r2[3] == (RC_OK, 1, 1, 0, 0), f"act0 {r2[3]}", p)
    p = check(r2[4] == (RC_UNPROVEN_ACTIVE_GOALS, 1, 1, 0, 0), f"early act1 {r2[4]}", p)
    p = check(r2[5] == (RC_STALE_REVISION, 0, 0, 0, 1), f"stale edit {r2[5]}", p)
    p = check(r2[6] == (RC_UNPROVEN_ACTIVE_GOALS, 1, 1, 0, 0), f"bad replace {r2[6]}", p)
    p = check(r2[7] == (RC_OK, 2, 1, 0, 0), f"good replace {r2[7]}", p)
    p = check(r2[8] == (RC_OK, 2, 1, 1, 2), f"task0 retired {r2[8]}", p)
    p = check(r2[9] == (RC_OK, 2, 1, 2, 1), f"task1 active {r2[9]}", p)
    p = check(r2[10] == (RC_BAD_TASK, 0, 0, 0, 0), f"reactivate retired {r2[10]}", p)
    p = check(r2[11] == (RC_UNPROVEN_ACTIVE_GOALS, 1, 0, 0, 2), f"violate task1 {r2[11]}", p)

    # Batch 3: Execution binding fingerprint & negative guards
    h_obs = exec_hash(FN_OBS, 0x1001)
    h_ind = exec_hash(FN_IND, 0x3000)
    cmds3 = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_DEFINE_TASK, FN_OBS, 0, 0, 0),
        (CMD_CHECK_BINDING, 0, h_obs, 0, 0),
        (CMD_CHECK_BINDING, 0, h_ind, 0, 0),
        (CMD_DEFINE_TASK, 9, 0, 0, 0),
        (CMD_EDIT, 9, 0, 0, 0),
        (CMD_GET_STATE, 99, 0, 0, 0),
        (99, 0, 0, 0, 0),
    ]
    r3 = run_batch(cmds3)
    p = check(r3[2] == (RC_OK, h_obs, 0, 0, 0), f"binding ok {r3[2]}", p)
    p = check(r3[3] == (RC_BINDING_MISMATCH, h_obs, 0, 0, 0), f"binding mismatch {r3[3]}", p)
    p = check(r3[4][0] == RC_BAD_FN, f"bad fn define {r3[4]}", p)
    p = check(r3[5][0] == RC_BAD_FN, f"bad fn edit {r3[5]}", p)
    p = check(r3[6][0] == RC_BAD_TASK, f"bad task state {r3[6]}", p)
    p = check(r3[7][0] == RC_BAD_OP, f"bad op {r3[7]}", p)

    # Negative malformed stdin length test
    bad = subprocess.run(
        [ELF],
        input=b"\x01\x02\x03",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )
    p = check(bad.returncode == 4 and b"BAD_INPUT_LEN" in bad.stderr, f"bad len {bad.returncode} {bad.stderr}", p)

    print(f"FULL_PARITY_PASS checks={p}/{p}")


if __name__ == "__main__":
    main()
