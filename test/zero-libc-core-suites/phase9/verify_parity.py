#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "evolution_learned_core_harness.elf")

KIND_ORDINARY = 0
KIND_LEARNED = 1

ST_ACTIVE = 1
ST_REVOKED = 2

CMD_PREVIEW = 1
CMD_PUBLISH = 2
CMD_MATCH = 3
CMD_DISCARD = 4
CMD_EXPORT = 5
CMD_IMPORT = 6
CMD_QUERY = 7

RC_OK = 0
RC_REUSED = 1
RC_NOT_FOUND = 2
RC_REVOKED = 3
RC_TRUNCATED = 4
RC_PARTIAL_REJECT = 5
RC_SKIPPED = 6
RC_BAD_OP = 7


def pack_key(form_id, coord_id, coeff_k):
    return ((form_id & 0xFFFFFFFF) << 32) | ((coord_id & 0xFFFF) << 16) | (coeff_k & 0xFFFF)


def pack_pub(kind, satisfied):
    return ((kind & 0xFF) << 1) | (1 if satisfied else 0)


def pack_cmd(op, rid, arg0, arg1):
    return struct.pack("<QQQQ", op, rid, arg0, arg1)


def run_elf(cmds):
    payload = b"".join(pack_cmd(*c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


class RefModel:
    def __init__(self):
        self.rules = []
        self.neg_cache_count = 0
        self.bundle = None

    def find_id(self, rid):
        for i, r in enumerate(self.rules):
            if r["id"] == rid:
                return i
        return -1

    def find_key(self, f, c):
        for i, r in enumerate(self.rules):
            if r["form"] == f and r["coord"] == c:
                return i
        return -1

    def active_learned(self):
        return sum(1 for r in self.rules if r["state"] == ST_ACTIVE and r["kind"] == KIND_LEARNED)

    def step(self, op, rid, arg0, arg1):
        if op == CMD_PREVIEW:
            return (RC_OK, ((arg0 + arg1) * arg1) & 0xFFFFFFFFFFFFFFFF, len(self.rules), 0)
        if op == CMD_PUBLISH:
            f = (arg0 >> 32) & 0xFFFFFFFF
            c = (arg0 >> 16) & 0xFFFF
            k = arg0 & 0xFFFF
            sat = arg1 & 1
            kind = (arg1 >> 1) & 0xFF
            if not sat:
                return (RC_PARTIAL_REJECT, len(self.rules), 0, 0)
            idx = self.find_key(f, c)
            if idx >= 0 and self.rules[idx]["state"] == ST_ACTIVE:
                return (RC_REUSED, self.rules[idx]["id"], len(self.rules), 0)
            self.rules.append({"id": rid, "kind": kind, "form": f, "coord": c, "k": k, "epoch": 1, "state": ST_ACTIVE})
            return (RC_OK, rid, len(self.rules), 1)
        if op == CMD_MATCH:
            f = (arg0 >> 32) & 0xFFFFFFFF
            c = (arg0 >> 16) & 0xFFFF
            budget = arg1 & 0xFFFF
            hint = (arg1 >> 16) & 0xFFFF
            if budget == 0:
                return (RC_TRUNCATED, 0, self.neg_cache_count, 0)
            idx = self.find_key(f, c)
            if idx < 0:
                return (RC_NOT_FOUND, 0, self.neg_cache_count, 1)
            if self.rules[idx]["state"] == ST_REVOKED:
                return (RC_REVOKED, self.rules[idx]["id"], hint, 0)
            return (RC_REUSED, self.rules[idx]["id"], 0, 1)
        if op == CMD_DISCARD:
            idx = self.find_id(rid)
            if idx < 0:
                return (RC_NOT_FOUND, 0, 0, 0)
            self.rules[idx]["state"] = ST_REVOKED
            self.rules[idx]["epoch"] += 1
            return (RC_OK, self.rules[idx]["id"], self.rules[idx]["epoch"], self.active_learned())
        if op == CMD_EXPORT:
            idx = self.find_id(rid)
            if idx < 0:
                return (RC_NOT_FOUND, 0, 0, 0)
            r = self.rules[idx]
            if r["kind"] != KIND_LEARNED or r["state"] != ST_ACTIVE:
                self.bundle = None
                return (RC_SKIPPED, 0, 1 if r["kind"] == KIND_LEARNED else 0, 0)
            self.bundle = dict(r)
            return (RC_OK, 1, r["id"], 1)
        if op == CMD_IMPORT:
            if self.bundle is None:
                return (RC_NOT_FOUND, 0, 0, 0)
            idx = self.find_key(self.bundle["form"], self.bundle["coord"])
            if idx >= 0 and self.rules[idx]["state"] == ST_ACTIVE:
                return (RC_REUSED, 1, 0, self.rules[idx]["id"])
            nid = rid if rid else self.bundle["id"]
            self.rules.append({
                "id": nid,
                "kind": self.bundle["kind"],
                "form": self.bundle["form"],
                "coord": self.bundle["coord"],
                "k": self.bundle["k"],
                "epoch": 1,
                "state": ST_ACTIVE,
            })
            return (RC_OK, 1, 1, nid)
        if op == CMD_QUERY:
            return (RC_OK, len(self.rules), self.active_learned(), self.neg_cache_count)
        return (RC_BAD_OP, 0, 0, 0)


def main():
    cmds = [
        (CMD_PREVIEW, 0, 12, 7),
        (CMD_QUERY, 0, 0, 0),
        (CMD_PUBLISH, 10, pack_key(1, 2, 3), pack_pub(KIND_LEARNED, False)),
        (CMD_PUBLISH, 10, pack_key(1, 2, 3), pack_pub(KIND_LEARNED, True)),
        (CMD_PUBLISH, 11, pack_key(1, 2, 9), pack_pub(KIND_LEARNED, True)),
        (CMD_MATCH, 0, pack_key(1, 2, 7), 5),
        (CMD_MATCH, 0, pack_key(1, 3, 7), 5),
        (CMD_MATCH, 0, pack_key(1, 3, 7), 0),
        (CMD_DISCARD, 10, 0, 0),
        (CMD_MATCH, 0, pack_key(1, 2, 7), (1 << 16) | 5),
        (CMD_PUBLISH, 20, pack_key(5, 1, 4), pack_pub(KIND_ORDINARY, True)),
        (CMD_EXPORT, 20, 0, 0),
        (CMD_PUBLISH, 21, pack_key(6, 2, 8), pack_pub(KIND_LEARNED, True)),
        (CMD_EXPORT, 21, 0, 0),
        (CMD_IMPORT, 31, 0, 0),
        (CMD_QUERY, 0, 0, 0),
    ]
    ref = RefModel()
    expected = [ref.step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Negative fail-closed tests
    p_empty = subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""})
    assert p_empty.returncode == 3
    p_badlen = subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""})
    assert p_badlen.returncode == 3
    p_badarg = subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""})
    assert p_badarg.returncode == 4
    p_badop = run_elf([(99, 0, 0, 0)])
    assert p_badop[0][0] == RC_BAD_OP

    print(f"FULL_PARITY_PASS={len(cmds) + 4}/{len(cmds) + 4}")


if __name__ == "__main__":
    main()
