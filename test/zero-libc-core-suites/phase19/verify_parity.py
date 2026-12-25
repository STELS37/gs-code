#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_knowledge_core_harness.elf")

ST_UNSAT = 1
ST_SAT = 2

CMD_STORE = 1
CMD_QUERY = 2
CMD_VERIFY_CERT = 3
CMD_CORRUPT = 4
CMD_STATS = 5

RC_OK = 0
RC_MISS = 1
RC_FULL = 2
RC_BAD_ARG = 3
RC_FALSE_CLAIM = 4
RC_INVALID_CERT = 5
RC_CERT_MISMATCH = 6
RC_BAD_OP = 7

MASK64 = 0xFFFFFFFFFFFFFFFF


def fnv1a_mix(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & MASK64
    return h


def make_ph(key, src, branches):
    h = 14695981039346656037
    h = fnv1a_mix(h, key)
    h = fnv1a_mix(h, src)
    h = fnv1a_mix(h, branches)
    return h


class RefModel:
    def __init__(self):
        self.entries = []
        self.writes = 0
        self.hits = 0
        self.invalid = 0

    def find(self, key):
        for i, e in enumerate(self.entries):
            if e["key"] == key:
                return i
        return -1

    def step(self, cmd, a0, a1, a2):
        if cmd == CMD_STORE:
            status = (a1 >> 32) & 0xFFFFFFFF
            branches = a1 & 0xFFFFFFFF
            if a0 == 0 or status not in (ST_UNSAT, ST_SAT):
                return (RC_BAD_ARG, 0, 0, 0)
            if status == ST_SAT:
                return (RC_FALSE_CLAIM, 0, 0, 0)
            if branches == 0:
                self.invalid += 1
                return (RC_INVALID_CERT, 0, 0, 0)
            idx = self.find(a0)
            ph = make_ph(a0, a2, branches)
            if idx < 0:
                idx = len(self.entries)
                self.entries.append({"key": a0, "status": status, "branches": branches, "src": a2, "ph": ph})
            else:
                self.entries[idx] = {"key": a0, "status": status, "branches": branches, "src": a2, "ph": ph}
            self.writes += 1
            return (RC_OK, idx, self.writes, ph)

        if cmd == CMD_QUERY:
            idx = self.find(a0)
            if idx < 0:
                return (RC_MISS, 0, 0, 0)
            e = self.entries[idx]
            if e["status"] != ST_UNSAT or e["branches"] == 0:
                self.invalid += 1
                return (RC_INVALID_CERT, 0, 0, 0)
            self.hits += 1
            return (RC_OK, 1, e["status"], make_ph(a0, a1, e["branches"]))

        if cmd == CMD_VERIFY_CERT:
            idx = self.find(a0)
            if idx < 0:
                return (RC_MISS, 0, 0, 0)
            e = self.entries[idx]
            if e["status"] != ST_UNSAT or e["branches"] == 0:
                self.invalid += 1
                return (RC_INVALID_CERT, 0, 0, 0)
            exp_ph = make_ph(a0, a1, e["branches"])
            if a2 != exp_ph:
                return (RC_CERT_MISMATCH, 0, 0, 0)
            return (RC_OK, 1, 0, exp_ph)

        if cmd == CMD_CORRUPT:
            idx = self.find(a0)
            if idx < 0:
                return (RC_MISS, 0, 0, 0)
            self.entries[idx]["branches"] = 0
            return (RC_OK, idx, 0, 0)

        if cmd == CMD_STATS:
            return (RC_OK, len(self.entries), self.writes, (self.hits << 32) | (self.invalid & 0xFFFFFFFF))

        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    ph_a = make_ph(0x1234, 0xAAA, 3)
    ph_b = make_ph(0x1234, 0xBBB, 3)
    cmds = [
        (CMD_QUERY, 0x1234, 0xAAA, 0),
        (CMD_STORE, 0, (ST_UNSAT << 32) | 3, 0xAAA),
        (CMD_STORE, 0x1234, (ST_UNSAT << 32) | 3, 0xAAA),
        (CMD_QUERY, 0x1234, 0xBBB, 0),
        (CMD_VERIFY_CERT, 0x1234, 0xBBB, ph_b),
        (CMD_VERIFY_CERT, 0x1234, 0xBBB, ph_a),
        (CMD_STORE, 0x5678, (ST_SAT << 32) | 1, 0xCCC),
        (CMD_STORE, 0x9999, (ST_UNSAT << 32) | 0, 0xDDD),
        (CMD_CORRUPT, 0x1234, 0, 0),
        (CMD_QUERY, 0x1234, 0xBBB, 0),
        (CMD_VERIFY_CERT, 0x1234, 0xBBB, ph_b),
        (CMD_STORE, 0x1234, (ST_UNSAT << 32) | 4, 0xEEE),
        (CMD_QUERY, 0x1234, 0xBBB, 0),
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
