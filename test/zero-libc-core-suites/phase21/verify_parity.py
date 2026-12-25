#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_state_tree_core_harness.elf")

PAGE_SIZE = 4
NUM_PAGES = 8
TOTAL_CELLS = PAGE_SIZE * NUM_PAGES

CMD_INIT = 1
CMD_GET = 2
CMD_SET = 3
CMD_STATS = 4
CMD_SHARING = 5

RC_OK = 0
RC_NOT_FOUND = 1
RC_OOB = 2
RC_FULL = 3
RC_BAD_OP = 4

MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def s32(v):
    v &= 0xFFFFFFFF
    return v - (1 << 32) if v >= (1 << 31) else v


def fnv1a_mix(h, v):
    v &= MASK64
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & MASK64
    return h


def page_hash(cells):
    h = 14695981039346656037
    for c in cells:
        h = fnv1a_mix(h, c)
    return h


def root_hash(pages, pids):
    h = 0xCBF29CE484222325
    for pid in pids:
        h = fnv1a_mix(h, pages[pid]["hash"])
    return h


class RefModel:
    def __init__(self):
        self.pages = []
        self.vers = []

    def step(self, cmd, a0, a1, a2):
        if cmd == CMD_INIT:
            self.pages = []
            self.vers = []
            base = s32(a0)
            pids = []
            for p in range(NUM_PAGES):
                cells = [s32(base + p * PAGE_SIZE + j) for j in range(PAGE_SIZE)]
                pid = len(self.pages)
                self.pages.append({"cells": cells, "hash": page_hash(cells)})
                pids.append(pid)
            rh = root_hash(self.pages, pids)
            self.vers.append({"pages": pids, "rh": rh})
            return (RC_OK, 0, rh, len(self.pages))

        if cmd == CMD_GET:
            if a0 >= len(self.vers):
                return (RC_NOT_FOUND, 0, 0, 0)
            if a1 >= TOTAL_CELLS:
                return (RC_OOB, 0, 0, 0)
            p, off = a1 // PAGE_SIZE, a1 % PAGE_SIZE
            pid = self.vers[a0]["pages"][p]
            return (RC_OK, u64(self.pages[pid]["cells"][off]), pid, self.vers[a0]["rh"])

        if cmd == CMD_SET:
            if a0 >= len(self.vers):
                return (RC_NOT_FOUND, 0, 0, 0)
            if a1 >= TOTAL_CELLS:
                return (RC_OOB, 0, 0, 0)
            p, off = a1 // PAGE_SIZE, a1 % PAGE_SIZE
            old_pid = self.vers[a0]["pages"][p]
            new_val = s32(a2)
            if self.pages[old_pid]["cells"][off] == new_val:
                return (RC_OK, a0, 0, self.vers[a0]["rh"])
            new_cells = list(self.pages[old_pid]["cells"])
            new_cells[off] = new_val
            new_pid = len(self.pages)
            self.pages.append({"cells": new_cells, "hash": page_hash(new_cells)})
            new_pids = list(self.vers[a0]["pages"])
            new_pids[p] = new_pid
            rh = root_hash(self.pages, new_pids)
            new_vid = len(self.vers)
            self.vers.append({"pages": new_pids, "rh": rh})
            return (RC_OK, new_vid, PAGE_SIZE, rh)

        if cmd == CMD_STATS:
            return (RC_OK, len(self.vers), len(self.pages), TOTAL_CELLS)

        if cmd == CMD_SHARING:
            if a0 >= len(self.vers) or a1 >= len(self.vers):
                return (RC_NOT_FOUND, 0, 0, 0)
            pa, pb = self.vers[a0]["pages"], self.vers[a1]["pages"]
            shared = sum(1 for x, y in zip(pa, pb) if x == y)
            diff = NUM_PAGES - shared
            same = 1 if self.vers[a0]["rh"] == self.vers[a1]["rh"] else 0
            return (RC_OK, shared, diff, same)

        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_INIT, 10, 0, 0),
        (CMD_GET, 0, 5, 0),
        (CMD_SET, 0, 5, 15),           # no-op
        (CMD_SET, 0, 5, 99),           # v1
        (CMD_GET, 0, 5, 0),            # v0 isolated
        (CMD_GET, 1, 5, 0),            # v1 updated
        (CMD_SET, 1, 20, u64(-7)),     # v2 (diff page)
        (CMD_SHARING, 0, 1, 0),
        (CMD_SHARING, 0, 2, 0),
        (CMD_SHARING, 1, 2, 0),
        (CMD_SET, 2, 5, 15),           # v3 restores v0's cell 5
        (CMD_GET, 3, 20, 0),
        (CMD_GET, 0, TOTAL_CELLS, 0),  # OOB
        (CMD_SET, 0, TOTAL_CELLS, 1),  # OOB
        (CMD_GET, 99, 0, 0),           # missing ver
        (CMD_SHARING, 0, 99, 0),       # missing ver
        (CMD_STATS, 0, 0, 0),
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
