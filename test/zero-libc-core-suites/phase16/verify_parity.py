#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_memory_fragments_core_harness.elf")

CMD_PUT_FRAG = 1
CMD_PUT_TASK = 2
CMD_GET_TASK = 3
CMD_STATS = 4
CMD_CHECKPOINT = 5
CMD_RECOVER = 6
CMD_CORRUPT_FRAG = 7
CMD_VERIFY_FRAG = 8

RC_OK = 0
RC_NOT_FOUND = 1
RC_FULL = 2
RC_BAD_ARG = 3
RC_CORRUPT_SOURCE = 4
RC_BAD_CHECKPOINT = 5
RC_BAD_OP = 6

MASK64 = 0xFFFFFFFFFFFFFFFF
CACHE_CAP = 4


def fnv1a_mix(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & MASK64
    return h


class RefModel:
    def __init__(self):
        self.frags = []
        self.tasks = []
        self.total_refs = 0
        self.cache = [None] * CACHE_CAP
        self.cache_next = 0
        self.cache_hits = 0
        self.source_reads = 0
        self.ckpt = None

    def cache_lookup(self, fid):
        return fid in self.cache

    def cache_insert(self, fid):
        if self.cache_lookup(fid):
            return
        self.cache[self.cache_next] = fid
        self.cache_next = (self.cache_next + 1) % CACHE_CAP

    def ckpt_crc(self, frags_n, tasks_n, refs):
        h = 14695981039346656037
        h = fnv1a_mix(h, frags_n)
        h = fnv1a_mix(h, tasks_n)
        h = fnv1a_mix(h, refs)
        for i in range(frags_n):
            h = fnv1a_mix(h, self.frags[i]["hash"])
            h = fnv1a_mix(h, self.frags[i]["body"])
        return h

    def step(self, op, a0, a1, a2):
        if op == CMD_PUT_FRAG:
            if a0 == 0:
                return (RC_BAD_ARG, 0, 0, 0)
            for i, f in enumerate(self.frags):
                if f["hash"] == a0:
                    if f["corrupt"]:
                        return (RC_CORRUPT_SOURCE, 0, 0, 0)
                    self.cache_insert(i)
                    return (RC_OK, i, 0, len(self.frags))
            fid = len(self.frags)
            self.frags.append({"hash": a0, "body": a1, "corrupt": False})
            self.cache_insert(fid)
            return (RC_OK, fid, 1, len(self.frags))

        if op == CMD_PUT_TASK:
            if a2 == 0 or a2 > 4:
                return (RC_BAD_ARG, 0, 0, 0)
            goals = []
            h = 14695981039346656037
            h = fnv1a_mix(h, a0)
            h = fnv1a_mix(h, a2)
            for i in range(a2):
                gid = (a1 >> (16 * i)) & 0xFFFF
                if gid >= len(self.frags):
                    return (RC_NOT_FOUND, 0, 0, 0)
                if self.frags[gid]["corrupt"]:
                    return (RC_CORRUPT_SOURCE, 0, 0, 0)
                goals.append(gid)
                h = fnv1a_mix(h, self.frags[gid]["hash"])
            for i, t in enumerate(self.tasks):
                if t["rev"] == a0 and t["hash"] == h:
                    return (RC_OK, i, self.total_refs, len(self.tasks))
            tid = len(self.tasks)
            self.tasks.append({"rev": a0, "goals": goals, "hash": h})
            self.total_refs += a2
            return (RC_OK, tid, self.total_refs, len(self.tasks))

        if op == CMD_GET_TASK:
            if a0 >= len(self.tasks):
                return (RC_NOT_FOUND, 0, 0, 0)
            tk = self.tasks[a0]
            for gid in tk["goals"]:
                if self.frags[gid]["corrupt"]:
                    return (RC_CORRUPT_SOURCE, 0, 0, 0)
                if self.cache_lookup(gid):
                    self.cache_hits += 1
                else:
                    self.source_reads += 1
                    self.cache_insert(gid)
            return (RC_OK, tk["rev"], len(tk["goals"]), tk["hash"])

        if op == CMD_STATS:
            return (RC_OK, len(self.frags), self.total_refs, (self.cache_hits << 32) | (self.source_reads & 0xFFFFFFFF))

        if op == CMD_CHECKPOINT:
            crc = self.ckpt_crc(len(self.frags), len(self.tasks), self.total_refs)
            self.ckpt = (len(self.frags), len(self.tasks), crc)
            return (RC_OK, len(self.tasks), crc, len(self.frags))

        if op == CMD_RECOVER:
            if self.ckpt is None:
                return (RC_BAD_CHECKPOINT, 0, 0, 0)
            cf, ct, cc = self.ckpt
            check = a0 if a0 != 0 else cc
            actual = self.ckpt_crc(cf, ct, self.total_refs)
            if check != actual:
                return (RC_BAD_CHECKPOINT, 1, 0, len(self.tasks))
            return (RC_OK, 0, ct, len(self.tasks) - ct)

        if op == CMD_CORRUPT_FRAG:
            if a0 >= len(self.frags):
                return (RC_NOT_FOUND, 0, 0, 0)
            self.frags[a0]["corrupt"] = True
            return (RC_OK, a0, 0, 0)

        if op == CMD_VERIFY_FRAG:
            if a0 >= len(self.frags):
                return (RC_NOT_FOUND, 0, 0, 0)
            if self.frags[a0]["corrupt"]:
                return (RC_CORRUPT_SOURCE, 0, 0, 0)
            hit = 1 if self.cache_lookup(a0) else 0
            if hit:
                self.cache_hits += 1
            else:
                self.source_reads += 1
                self.cache_insert(a0)
            return (RC_OK, self.frags[a0]["hash"], self.frags[a0]["body"], hit)

        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_PUT_FRAG, 0, 1, 0),                      # bad arg
        (CMD_PUT_FRAG, 0x1111, 10, 0),                 # frag 0 new
        (CMD_PUT_FRAG, 0x2222, 20, 0),                 # frag 1 new
        (CMD_PUT_FRAG, 0x1111, 10, 0),                 # frag 0 dedup
        (CMD_PUT_FRAG, 0x3333, 30, 0),                 # frag 2 new
        (CMD_PUT_FRAG, 0x4444, 40, 0),                 # frag 3 new
        (CMD_PUT_FRAG, 0x5555, 50, 0),                 # frag 4 new (evicts frag 0 from 4-slot cache)
        (CMD_PUT_TASK, 0, 0x00010000, 2),              # task 0: [0,1]
        (CMD_PUT_TASK, 0, 0x00000001, 2),              # task 1: [1,0] (distinct semantic hash)
        (CMD_PUT_TASK, 0, 0x00010000, 2),              # task 0 dedup
        (CMD_PUT_TASK, 1, 0x000200010000, 3),          # task 2: rev=1 [0,1,2]
        (CMD_PUT_TASK, 1, 0x0099, 1),                  # missing frag
        (CMD_PUT_TASK, 1, 0, 0),                       # bad goal_count
        (CMD_GET_TASK, 0, 0, 0),                       # miss on evicted frag 0, hit on 1
        (CMD_GET_TASK, 1, 0, 0),                       # hits on both
        (CMD_GET_TASK, 99, 0, 0),                      # missing task
        (CMD_VERIFY_FRAG, 2, 0, 0),                    # check cache hit/miss
        (CMD_RECOVER, 0, 0, 0),                        # recover before ckpt
        (CMD_CHECKPOINT, 0, 0, 0),                     # save ckpt
        (CMD_RECOVER, 0, 0, 0),                        # valid ckpt restore
        (CMD_RECOVER, 0xDEADBEEF, 0, 0),               # corrupt ckpt fallback
        (CMD_STATS, 0, 0, 0),                          # verify stats
        (CMD_CORRUPT_FRAG, 1, 0, 0),                   # corrupt frag 1
        (CMD_GET_TASK, 0, 0, 0),                       # fail-closed corrupt source
        (CMD_VERIFY_FRAG, 1, 0, 0),                    # fail-closed corrupt source
        (99, 0, 0, 0),                                 # bad op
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
