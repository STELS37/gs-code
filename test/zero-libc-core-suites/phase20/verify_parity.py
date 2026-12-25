#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_physical_core_harness.elf")

BASE_ADDR = 0x20000000
UART_ADDR = 0x40004000

CMD_DEF_CELL = 1
CMD_RESET_CELLS = 2
CMD_STEP = 3
CMD_VERIFY_TRACE = 4
CMD_CHECK_WORD32 = 5
CMD_CHECK_ALIGN = 6

RC_OK = 0
RC_BAD_ADDR = 1
RC_ALIAS_CONFLICT = 2
RC_BAD_WORD32 = 3
RC_FULL = 4
RC_TRACE_MISMATCH = 5
RC_BAD_OP = 6

MASK32 = 0xFFFFFFFF
MASK64 = 0xFFFFFFFFFFFFFFFF


def fnv1a_mix(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & MASK64
    return h


def hash_trace(obs0, obs1):
    h = 14695981039346656037
    for op, addr, val in [
        (0, BASE_ADDR + 8, obs0),
        (1, UART_ADDR, 65),
        (0, BASE_ADDR + 8, obs1),
        (1, UART_ADDR, 65),
        (1, UART_ADDR, 66),
    ]:
        h = fnv1a_mix(h, op)
        h = fnv1a_mix(h, addr)
        h = fnv1a_mix(h, val)
    return h


class RefModel:
    def __init__(self):
        self.cells = []
        self.last_th = 0
        self.last_cnt = 0

    def step(self, cmd, a0, a1, a2):
        if cmd == CMD_RESET_CELLS:
            self.cells = []
            self.last_th = 0
            self.last_cnt = 0
            return (RC_OK, 0, 0, 0)
        if cmd == CMD_CHECK_ALIGN:
            if a0 == 0 or a0 > MASK32 or (a0 & 3) != 0:
                return (RC_BAD_ADDR, 0, 0, 0)
            return (RC_OK, a0, 0, 0)
        if cmd == CMD_CHECK_WORD32:
            if a0 > MASK32:
                return (RC_BAD_WORD32, 0, 0, 0)
            return (RC_OK, a0, 0, 0)
        if cmd == CMD_DEF_CELL:
            if a0 == 0 or a0 > MASK32 or (a0 & 3) != 0:
                return (RC_BAD_ADDR, 0, 0, 0)
            if a1 > 1:
                return (RC_BAD_WORD32, 0, 0, 0)
            if any(c[0] == a0 for c in self.cells):
                return (RC_ALIAS_CONFLICT, 0, 0, 0)
            cid = len(self.cells)
            self.cells.append((a0, a1))
            return (RC_OK, cid, a0, a1)
        if cmd == CMD_STEP:
            x = (a0 >> 32) & MASK32
            y = a0 & MASK32
            obs0 = (a1 >> 32) & MASK32
            obs1 = a1 & MASK32
            prev = (a2 >> 32) & MASK32
            latest = (x + y) & MASK32
            new_b4 = (latest + prev) & MASK32
            result = (latest + obs0 + obs1) & MASK32
            th = hash_trace(obs0, obs1)
            self.last_th = th
            self.last_cnt = 5
            return (RC_OK, result, (latest << 32) | new_b4, th)
        if cmd == CMD_VERIFY_TRACE:
            if self.last_cnt != 5 or a1 != 5 or a0 != self.last_th:
                return (RC_TRACE_MISMATCH, 0, 0, 0)
            return (RC_OK, 1, 0, self.last_th)
        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    th0 = hash_trace(10, 20)
    cmds = [
        (CMD_DEF_CELL, BASE_ADDR, 0, 0),
        (CMD_DEF_CELL, BASE_ADDR + 8, 1, 0),
        (CMD_DEF_CELL, BASE_ADDR, 1, 0),          # alias conflict
        (CMD_DEF_CELL, BASE_ADDR + 1, 0, 0),      # unaligned
        (CMD_DEF_CELL, 0, 0, 0),                  # null addr
        (CMD_CHECK_ALIGN, 0x20000004, 0, 0),
        (CMD_CHECK_ALIGN, 0x20000002, 0, 0),
        (CMD_CHECK_WORD32, 0xFFFFFFFF, 0, 0),
        (CMD_CHECK_WORD32, 0x100000000, 0, 0),
        (CMD_STEP, (0xFFFFFFFF << 32) | 1, (10 << 32) | 20, (17 << 32) | 23),
        (CMD_VERIFY_TRACE, th0, 5, 0),
        (CMD_VERIFY_TRACE, th0 ^ 1, 5, 0),
        (CMD_VERIFY_TRACE, th0, 4, 0),
    ]
    # Add 16 seeded LCG word32 steps
    seed = 123456789
    for _ in range(16):
        seed = (seed * 1664525 + 1013904223) & MASK32
        x = seed
        seed = (seed * 1664525 + 1013904223) & MASK32
        y = seed
        seed = (seed * 1664525 + 1013904223) & MASK32
        obs0 = seed
        seed = (seed * 1664525 + 1013904223) & MASK32
        obs1 = seed
        seed = (seed * 1664525 + 1013904223) & MASK32
        prev = seed
        cmds.append((CMD_STEP, (x << 32) | y, (obs0 << 32) | obs1, (prev << 32) | 0))
    cmds.append((99, 0, 0, 0))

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
