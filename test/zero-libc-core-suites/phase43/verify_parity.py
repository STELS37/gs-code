#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

MASK64 = (1 << 64) - 1
MAX_ITEMS = 64

CMD_RESET = 1
CMD_PUSH_ITEM = 2
CMD_APPEND_MARKER = 3
CMD_APPEND_ZERO = 4
CMD_APPEND_CHECKSUM = 5
CMD_BATCH_FEE = 6
CMD_MEMO_COST = 7
CMD_GET_AT = 8
CMD_GET_META = 9

RC_OK = 0
RC_DOMAIN_VIOLATION = 1
RC_OOB = 2
RC_OVERFLOW = 3
RC_BAD_OP = 4


def to_i64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


def to_u64(v):
    return v & MASK64


def mix64(x):
    x &= MASK64
    x ^= x >> 30
    x = (x * 0xbf58476d1ce4e5b9) & MASK64
    x ^= x >> 27
    x = (x * 0x94d049bb133111eb) & MASK64
    x ^= x >> 31
    return x


class RefMCR:
    def __init__(self):
        self.items = []

    def h(self):
        x = mix64(len(self.items) ^ 0x43c011ec)
        for i, v in enumerate(self.items):
            x = mix64(x ^ ((to_u64(v) + i * 0x9e3779b97f4a7c15) & MASK64))
        return x

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_RESET:
            self.items = []
            return (RC_OK, 0, 0, 0, 0)
        if cmd == CMD_PUSH_ITEM:
            if len(self.items) >= MAX_ITEMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.items.append(to_i64(a0))
            return (RC_OK, len(self.items), self.h(), 0, 0)
        if cmd == CMD_APPEND_MARKER:
            m = to_i64(a0)
            if m < -1000000 or m > 1000000:
                return (RC_DOMAIN_VIOLATION, 0, 0, 0, 0)
            if len(self.items) + 2 > MAX_ITEMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.items.extend([m, 0])
            return (RC_OK, len(self.items), self.h(), 0, 0)
        if cmd == CMD_APPEND_ZERO:
            if len(self.items) + 1 > MAX_ITEMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.items.append(0)
            return (RC_OK, len(self.items), self.h(), 0, 0)
        if cmd == CMD_APPEND_CHECKSUM:
            t = to_i64(a0)
            if t < -1000000 or t > 1000000:
                return (RC_DOMAIN_VIOLATION, 0, 0, 0, 0)
            if len(self.items) + 1 > MAX_ITEMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.items.append(t)
            return (RC_OK, len(self.items), self.h(), 0, 0)
        if cmd == CMD_BATCH_FEE:
            f = to_i64(a0)
            if f < 0 or f > 1000:
                return (RC_DOMAIN_VIOLATION, 0, 0, 0, 0)
            return (RC_OK, len(self.items) * f, len(self.items), 0, 0)
        if cmd == CMD_MEMO_COST:
            bf = to_i64(a1)
            if bf < 0 or bf > 10000:
                return (RC_DOMAIN_VIOLATION, 0, 0, 0, 0)
            return (RC_OK, to_u64(a0 + bf), 0, 0, 0)
        if cmd == CMD_GET_AT:
            if a0 >= len(self.items):
                return (RC_OOB, 0, 0, 0, 0)
            return (RC_OK, to_u64(self.items[a0]), len(self.items), self.h(), 0)
        if cmd == CMD_GET_META:
            return (RC_OK, len(self.items), self.h(), 0, 0)
        return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "migration_collections_resident_core_harness.elf")
    cmds = [
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_PUSH_ITEM, 10, 0, 0, 0),
        (CMD_PUSH_ITEM, 20, 0, 0, 0),
        (CMD_PUSH_ITEM, 30, 0, 0, 0),
        (CMD_APPEND_MARKER, 99, 0, 0, 0),
        (CMD_GET_AT, 3, 0, 0, 0),
        (CMD_GET_AT, 4, 0, 0, 0),
        (CMD_GET_AT, 5, 0, 0, 0),                    # OOB
        (CMD_APPEND_ZERO, 0, 0, 0, 0),
        (CMD_APPEND_CHECKSUM, 300, 0, 0, 0),
        (CMD_APPEND_CHECKSUM, to_u64(-500), 0, 0, 0),
        (CMD_APPEND_CHECKSUM, 1000001, 0, 0, 0),     # domain violation
        (CMD_APPEND_MARKER, to_u64(-1000001), 0, 0, 0),  # domain violation
        (CMD_BATCH_FEE, 25, 0, 0, 0),
        (CMD_BATCH_FEE, 0, 0, 0, 0),
        (CMD_BATCH_FEE, 1000, 0, 0, 0),
        (CMD_BATCH_FEE, to_u64(-1), 0, 0, 0),        # domain violation
        (CMD_BATCH_FEE, 1001, 0, 0, 0),              # domain violation
        (CMD_MEMO_COST, 0, 0, 0, 0),
        (CMD_MEMO_COST, 42, 10000, 0, 0),
        (CMD_MEMO_COST, 42, to_u64(-1), 0, 0),       # domain violation
        (CMD_MEMO_COST, 42, 10001, 0, 0),            # domain violation
        (CMD_GET_META, 0, 0, 0, 0),
        (CMD_RESET, 0, 0, 0, 0),
        (CMD_APPEND_MARKER, to_u64(-5), 0, 0, 0),
        (CMD_GET_META, 0, 0, 0, 0),
        (99, 0, 0, 0, 0),                            # bad op
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    ref = RefMCR()
    passed = 0
    for i, c in enumerate(cmds):
        got = struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40])
        exp = ref.exec_cmd(*c)
        if got != exp:
            print(f"MISMATCH cmd#{i} {c}: got={got} exp={exp}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cmds)}")


if __name__ == "__main__":
    main()
