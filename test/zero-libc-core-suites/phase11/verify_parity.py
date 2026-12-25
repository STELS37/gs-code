#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_program_index_core_harness.elf")

MIN_CKPT_REC = 32

CMD_LOC_PUT = 1
CMD_LOC_GET = 2
CMD_LOC_VERIFY = 3
CMD_TUPLE_PUT = 4
CMD_TUPLE_GET = 5
CMD_CHECKPOINT = 6
CMD_CHAIN_HASH = 7

RC_OK = 0
RC_DUPLICATE_KEPT = 1
RC_NOT_FOUND = 2
RC_CORRUPT_FALLBACK = 3
RC_SKIPPED = 4
RC_FULL = 5
RC_BAD_OP = 6

FNV_OFFSET = 14695981039346656037
FNV_PRIME = 1099511628211
MASK64 = 0xFFFFFFFFFFFFFFFF


def mix_u64(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * FNV_PRIME) & MASK64
    return h


def chain_commit(prev, rev, key_hash):
    h = prev if prev else FNV_OFFSET
    h = mix_u64(h, rev)
    h = mix_u64(h, key_hash)
    return h


class RefModel:
    def __init__(self):
        self.locs = []
        self.next_rev = 0
        self.tuples = []
        self.commit_hash = FNV_OFFSET

    def find_loc(self, k):
        for i, r in enumerate(self.locs):
            if r[0] == k:
                return i
        return -1

    def find_tuple(self, k0, k1):
        for i, r in enumerate(self.tuples):
            if r[0] == k0 and r[1] == k1:
                return i
        return -1

    def step(self, op, a0, a1, a2):
        if op == CMD_LOC_PUT:
            idx = self.find_loc(a0)
            rev = self.next_rev
            self.next_rev += 1
            self.commit_hash = chain_commit(self.commit_hash, rev, a0)
            if idx >= 0:
                r = self.locs[idx]
                return (RC_DUPLICATE_KEPT, r[1], r[2], r[3])
            self.locs.append((a0, a1, a2, rev))
            return (RC_OK, a1, a2, rev)
        if op == CMD_LOC_GET:
            idx = self.find_loc(a0)
            if idx < 0:
                return (RC_NOT_FOUND, 0, 0, 0)
            r = self.locs[idx]
            return (RC_OK, r[1], r[2], r[3])
        if op == CMD_LOC_VERIFY:
            idx = self.find_loc(a0)
            if idx < 0:
                return (RC_NOT_FOUND, 0, 0, 0)
            r = self.locs[idx]
            if r[1] != a1 or r[2] != a2:
                return (RC_CORRUPT_FALLBACK, r[1], r[2], r[3])
            return (RC_OK, a1, a2, r[3])
        if op == CMD_TUPLE_PUT:
            idx = self.find_tuple(a0, a1)
            if idx >= 0:
                return (RC_DUPLICATE_KEPT, self.tuples[idx][2], len(self.tuples), 0)
            ord_v = len(self.tuples)
            self.tuples.append((a0, a1, ord_v))
            return (RC_OK, ord_v, len(self.tuples), 1)
        if op == CMD_TUPLE_GET:
            idx = self.find_tuple(a0, a1)
            if idx < 0:
                return (RC_NOT_FOUND, 0, 0, 0)
            return (RC_OK, self.tuples[idx][2], len(self.tuples), 0)
        if op == CMD_CHECKPOINT:
            if a0 < MIN_CKPT_REC:
                return (RC_SKIPPED, a0, MIN_CKPT_REC, 0)
            return (RC_OK, a0, self.commit_hash, len(self.locs))
        if op == CMD_CHAIN_HASH:
            return (RC_OK, chain_commit(a0, a1, a2), 0, 0)
        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_TUPLE_GET, 10, 20, 0),
        (CMD_LOC_PUT, 0x1111, 0, 2),
        (CMD_LOC_PUT, 0x2222, 2, 1),
        (CMD_LOC_PUT, 0x1111, 9, 9),
        (CMD_LOC_GET, 0x1111, 0, 0),
        (CMD_LOC_GET, 0x9999, 0, 0),
        (CMD_LOC_VERIFY, 0x1111, 0, 2),
        (CMD_LOC_VERIFY, 0x1111, 1, 2),
        (CMD_LOC_VERIFY, 0x9999, 0, 0),
        (CMD_TUPLE_PUT, 10, 20, 0),
        (CMD_TUPLE_PUT, 30, 40, 0),
        (CMD_TUPLE_PUT, 10, 20, 0),
        (CMD_TUPLE_GET, 30, 40, 0),
        (CMD_TUPLE_GET, 99, 99, 0),
        (CMD_CHECKPOINT, 31, 0, 0),
        (CMD_CHECKPOINT, 32, 0, 0),
        (CMD_CHAIN_HASH, 0, 0, 0xABCD),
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
