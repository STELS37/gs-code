#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_task_goals_core_harness.elf")

CMD_DEFINE_TASK = 1
CMD_CHECK_DELTA = 2
CMD_DOMAIN_CHECK = 3
CMD_DAG_HASH = 4
CMD_OBLIG_REUSE = 5

RC_PROVEN = 0
RC_GOAL_FAILED = 1
RC_OUT_OF_GUARD = 2
RC_EMPTY_DOMAIN = 3
RC_UNRESOLVED = 4
RC_NOT_FOUND = 5
RC_FULL = 6
RC_BAD_OP = 7

FNV_OFFSET = 14695981039346656037
FNV_PRIME = 1099511628211
MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def s64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


def mix_u64(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * FNV_PRIME) & MASK64
    return h


def hash3(a, b, c):
    return mix_u64(mix_u64(mix_u64(FNV_OFFSET, a), b), c)


def pack_s32(hi, lo):
    return ((hi & 0xFFFFFFFF) << 32) | (lo & 0xFFFFFFFF)


def unpack_hi_s32(v):
    x = (v >> 32) & 0xFFFFFFFF
    return x - (1 << 32) if x >= (1 << 31) else x


def unpack_lo_s32(v):
    x = v & 0xFFFFFFFF
    return x - (1 << 32) if x >= (1 << 31) else x


class RefModel:
    def __init__(self):
        self.tasks = {}
        self.order = []

    def step(self, op, a0, a1, a2):
        if op == CMD_DEFINE_TASK:
            tid = hash3(a0, a1, a2)
            if tid in self.tasks:
                return (RC_PROVEN, tid, u64(self.tasks[tid][2]), 0)
            self.tasks[tid] = (a0, a1, s64(a2))
            self.order.append(tid)
            return (RC_PROVEN, tid, a2, len(self.order))
        if op == CMD_CHECK_DELTA:
            if a0 not in self.tasks:
                return (RC_NOT_FOUND, 0, 0, 0)
            rev, _, exp = self.tasks[a0]
            act = s64(a2) - s64(a1)
            return (RC_PROVEN if act == exp else RC_GOAL_FAILED, u64(act), u64(exp), rev)
        if op == CMD_DOMAIN_CHECK:
            x = s64(a0)
            lo, hi = unpack_hi_s32(a1), unpack_lo_s32(a1)
            glo, ghi = unpack_hi_s32(a2), unpack_lo_s32(a2)
            if lo > hi or glo > ghi or x < lo or x > hi:
                return (RC_EMPTY_DOMAIN, 0, 0, 0)
            if x < glo or x > ghi:
                return (RC_OUT_OF_GUARD, u64(x), 0, 0)
            return (RC_PROVEN, u64(x), 1, 0)
        if op == CMD_DAG_HASH:
            return (RC_PROVEN, hash3(a0, a1, a2), 0, 0)
        if op == CMD_OBLIG_REUSE:
            if a0 != a1:
                return (RC_UNRESOLVED, 0, 0, 0)
            if a2 == 0:
                return (RC_PROVEN, 1, 0, 0)
            if a2 == 1:
                return (RC_GOAL_FAILED, 0, 0, 0)
            return (RC_UNRESOLVED, 0, 0, 0)
        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    tid = hash3(0, 0xABCD, 1)
    cmds = [
        (CMD_DEFINE_TASK, 0, 0xABCD, 1),
        (CMD_DEFINE_TASK, 0, 0xABCD, 1),
        (CMD_CHECK_DELTA, tid, 10, 11),
        (CMD_CHECK_DELTA, tid, 10, 12),
        (CMD_CHECK_DELTA, 0xDEAD, 0, 1),
        (CMD_DOMAIN_CHECK, 5, pack_s32(10, 2), pack_s32(0, 10)),
        (CMD_DOMAIN_CHECK, 15, pack_s32(0, 20), pack_s32(0, 10)),
        (CMD_DOMAIN_CHECK, 5, pack_s32(0, 20), pack_s32(0, 10)),
        (CMD_DOMAIN_CHECK, u64(-5), pack_s32(-10, 10), pack_s32(-8, 0)),
        (CMD_DAG_HASH, 1, 0x11, 0x22),
        (CMD_DAG_HASH, 2, 0x11, 0x22),
        (CMD_OBLIG_REUSE, 0x55, 0x55, 0),
        (CMD_OBLIG_REUSE, 0x55, 0x55, 1),
        (CMD_OBLIG_REUSE, 0x55, 0x55, 2),
        (CMD_OBLIG_REUSE, 0x55, 0x66, 0),
        (99, 0, 0, 0),
    ]
    ref = RefModel()
    expected = [ref.step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Negative fail-closed tests
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    print(f"FULL_PARITY_PASS={len(cmds) + 3}/{len(cmds) + 3}")


if __name__ == "__main__":
    main()
