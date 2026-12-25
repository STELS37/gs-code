#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_app_composition_core_harness.elf")

CMD_SNAPSHOT = 1
CMD_SETTLE = 2
CMD_ROUND_TRIP = 3
CMD_SET_FROZEN = 4
CMD_SET_AUTH = 5
CMD_TRANSFER = 6
CMD_BOOK = 7

RC_OK = 0
RC_FROZEN = 1
RC_INVARIANT_FAIL = 2
RC_INTERMEDIATE_FAIL = 3
RC_UNAUTHORIZED = 4
RC_BAD_ARG = 5
RC_BAD_OP = 6

MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def s64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


class RefModel:
    def __init__(self):
        self.balance = 120000
        self.savings = 80000
        self.booked = 0
        self.frozen = 0
        self.auth_mask = 0x1F

    def step(self, cmd, a0, a1, a2):
        if cmd == CMD_SNAPSHOT:
            return (RC_OK, u64(self.balance), u64(self.savings), (self.frozen << 48) | (self.booked & 0xFFFFFFFFFFFF))
        if cmd == CMD_SET_AUTH:
            self.auth_mask = a0
            return (RC_OK, self.auth_mask, 0, 0)
        if cmd == CMD_SET_FROZEN:
            if not (self.auth_mask & (1 << 3)):
                return (RC_UNAUTHORIZED, 0, 0, 0)
            if a0 > 1:
                return (RC_BAD_ARG, 0, 0, 0)
            self.frozen = a0
            return (RC_OK, self.frozen, 0, 0)
        if cmd == CMD_TRANSFER:
            if not (self.auth_mask & (1 << 0)):
                return (RC_UNAUTHORIZED, 0, 0, 0)
            if self.frozen:
                return (RC_FROZEN, 0, 0, 0)
            amt = s64(a0)
            if amt < 0 or amt > self.balance:
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.balance -= amt
            self.savings += amt
            return (RC_OK, u64(self.balance), u64(self.savings), u64(self.booked))
        if cmd == CMD_BOOK:
            if not (self.auth_mask & (1 << 1)):
                return (RC_UNAUTHORIZED, 0, 0, 0)
            amt = s64(a0)
            if amt < 0 or amt > 0xFFFFFFFFFFFF:
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.booked += amt
            return (RC_OK, u64(self.balance), u64(self.savings), u64(self.booked))
        if cmd == CMD_SETTLE:
            if not (self.auth_mask & (1 << 2)):
                return (RC_UNAUTHORIZED, 0, 0, 0)
            if self.frozen:
                return (RC_FROZEN, 0, 0, 0)
            amt = s64(a0)
            if amt < 0 or amt > self.balance:
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.balance -= amt
            self.savings += amt
            self.booked += amt
            return (RC_OK, u64(self.balance), u64(self.savings), u64(self.booked))
        if cmd == CMD_ROUND_TRIP:
            if not (self.auth_mask & (1 << 4)):
                return (RC_UNAUTHORIZED, 0, 0, 0)
            if self.frozen:
                return (RC_FROZEN, 0, 0, 0)
            n = s64(a0)
            floor = s64(a1)
            if n < 0 or floor < 0:
                return (RC_BAD_ARG, 0, 0, 0)
            if self.balance - n < floor:
                return (RC_INTERMEDIATE_FAIL, 0, 0, 0)
            return (RC_OK, u64(self.balance), u64(self.balance - n), u64(self.booked))
        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_SNAPSHOT, 0, 0, 0),
        (CMD_SETTLE, 2500, 0, 0),
        (CMD_SETTLE, 200000, 0, 0),
        (CMD_SETTLE, u64(-1), 0, 0),
        (CMD_ROUND_TRIP, 100000, 50000, 0),
        (CMD_ROUND_TRIP, 10000, 50000, 0),
        (CMD_ROUND_TRIP, u64(-5), 0, 0),
        (CMD_SET_FROZEN, 2, 0, 0),
        (CMD_SET_FROZEN, 1, 0, 0),
        (CMD_SETTLE, 10, 0, 0),
        (CMD_TRANSFER, 10, 0, 0),
        (CMD_ROUND_TRIP, 10, 0, 0),
        (CMD_SET_FROZEN, 0, 0, 0),
        (CMD_SET_AUTH, 0x01, 0, 0),
        (CMD_SETTLE, 10, 0, 0),
        (CMD_BOOK, 10, 0, 0),
        (CMD_SET_FROZEN, 1, 0, 0),
        (CMD_TRANSFER, 500, 0, 0),
        (CMD_SET_AUTH, 0x1F, 0, 0),
        (CMD_BOOK, 300, 0, 0),
        (CMD_SNAPSHOT, 0, 0, 0),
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
