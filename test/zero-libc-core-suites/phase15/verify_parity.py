#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_state_core_harness.elf")

CMD_SNAPSHOT = 1
CMD_DEPOSIT = 2
CMD_WITHDRAW = 3
CMD_TRANSFER = 4
CMD_SET_FROZEN = 5
CMD_TX_BEGIN = 6
CMD_TX_COMMIT = 7
CMD_TX_ABORT = 8

RC_OK = 0
RC_STALE_REV = 1
RC_FROZEN = 2
RC_INVARIANT_FAIL = 3
RC_TX_STATE_ERR = 4
RC_BAD_OP = 5

MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def s64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


class RefModel:
    def __init__(self):
        self.rev = 0
        self.balance = 100
        self.savings = 25
        self.frozen = 0
        self.in_tx = False
        self.snap = None

    def rollback(self):
        if self.in_tx:
            self.rev, self.balance, self.savings, self.frozen = self.snap
            self.in_tx = False

    def step(self, op, exp_rev, a1, a2):
        if op == CMD_SNAPSHOT:
            return (RC_OK, self.rev, u64(self.balance), (self.frozen << 48) | (self.savings & 0xFFFFFFFFFFFF))
        if op == CMD_TX_BEGIN:
            if self.in_tx:
                return (RC_TX_STATE_ERR, 0, 0, 0)
            self.snap = (self.rev, self.balance, self.savings, self.frozen)
            self.in_tx = True
            return (RC_OK, self.rev, 0, 0)
        if op == CMD_TX_COMMIT:
            if not self.in_tx:
                return (RC_TX_STATE_ERR, 0, 0, 0)
            self.in_tx = False
            return (RC_OK, self.rev, u64(self.balance), u64(self.savings))
        if op == CMD_TX_ABORT:
            if not self.in_tx:
                return (RC_TX_STATE_ERR, 0, 0, 0)
            self.rollback()
            return (RC_OK, self.rev, u64(self.balance), u64(self.savings))
        if exp_rev != MASK64 and exp_rev != self.rev:
            self.rollback()
            return (RC_STALE_REV, self.rev, 0, 0)
        if op == CMD_SET_FROZEN:
            if a1 > 1:
                self.rollback()
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.frozen = a1
            self.rev += 1
            return (RC_OK, self.rev, self.frozen, 0)
        if op == CMD_DEPOSIT:
            if self.frozen:
                self.rollback()
                return (RC_FROZEN, 0, 0, 0)
            amt = s64(a1)
            if amt < 0 or amt > 0xFFFFFFFFFFFF:
                self.rollback()
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.balance += amt
            self.rev += 1
            return (RC_OK, self.rev, u64(self.balance), u64(self.savings))
        if op == CMD_WITHDRAW:
            if self.frozen:
                self.rollback()
                return (RC_FROZEN, 0, 0, 0)
            amt = s64(a1)
            if amt < 0 or self.balance - amt < 0:
                self.rollback()
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.balance -= amt
            self.rev += 1
            return (RC_OK, self.rev, u64(self.balance), u64(self.savings))
        if op == CMD_TRANSFER:
            if self.frozen:
                self.rollback()
                return (RC_FROZEN, 0, 0, 0)
            amt = s64(a2)
            if amt < 0:
                self.rollback()
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            if a1 == 0:
                if self.balance - amt < 0:
                    self.rollback()
                    return (RC_INVARIANT_FAIL, 0, 0, 0)
                self.balance -= amt
                self.savings += amt
            elif a1 == 1:
                if self.savings - amt < 0:
                    self.rollback()
                    return (RC_INVARIANT_FAIL, 0, 0, 0)
                self.savings -= amt
                self.balance += amt
            else:
                self.rollback()
                return (RC_INVARIANT_FAIL, 0, 0, 0)
            self.rev += 1
            return (RC_OK, self.rev, u64(self.balance), u64(self.savings))
        self.rollback()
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
        (CMD_DEPOSIT, 0, 50, 0),
        (CMD_DEPOSIT, 0, 10, 0),
        (CMD_WITHDRAW, 1, 200, 0),
        (CMD_WITHDRAW, 1, u64(-5), 0),
        (CMD_TRANSFER, 1, 0, 40),
        (CMD_TRANSFER, 2, 1, 15),
        (CMD_SET_FROZEN, 3, 1, 0),
        (CMD_DEPOSIT, 4, 10, 0),
        (CMD_SET_FROZEN, 4, 0, 0),
        (CMD_TX_COMMIT, 0, 0, 0),
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_DEPOSIT, 5, 20, 0),
        (CMD_WITHDRAW, 6, 500, 0),
        (CMD_SNAPSHOT, 0, 0, 0),
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_DEPOSIT, 5, 15, 0),
        (CMD_TX_COMMIT, 0, 0, 0),
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_DEPOSIT, 6, 10, 0),
        (CMD_TX_ABORT, 0, 0, 0),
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
