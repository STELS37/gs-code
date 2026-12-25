#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

MAX_CLAIMS = 16
MAX_CACHE = 32

CMD_RESET = 1
CMD_ACQUIRE_CLAIM = 2
CMD_RELEASE_CLAIM = 3
CMD_QUERY_CACHE = 4
CMD_ACQUIRE_PERMIT = 5
CMD_RELEASE_PERMIT = 6
CMD_KILL_OWNER = 7
CMD_GET_STATS = 8
CMD_CHECK_EXACT_KEY = 9

RC_OK = 0
RC_CLAIM_BUSY = 1
RC_NOT_OWNER = 2
RC_NOT_FOUND = 3
RC_PERMIT_EXHAUSTED = 4
RC_OVERFLOW = 5
RC_BAD_OP = 6


class RefWork:
    def __init__(self):
        self.reset(2)

    def reset(self, max_permits):
        self.claims = {}   # (ns, key) -> owner
        self.cache = {}    # (ns, key) -> result_hash
        self.permits = []  # list of [owner, cost]
        self.max_permits = 2 if max_permits == 0 else max_permits
        self.permits_used = 0
        self.waits = 0
        self.hits = 0
        self.solver_claims = 0

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_RESET:
            if a0 > 8:
                return (RC_BAD_OP, 0, 0, 0, 0)
            self.reset(a0)
            return (RC_OK, self.max_permits, 0, 0, 0)
        if cmd == CMD_ACQUIRE_CLAIM:
            if a2 == 0:
                return (RC_BAD_OP, 0, 0, 0, 0)
            k = (a0, a1)
            if k in self.claims:
                holder = self.claims[k]
                if holder != a2:
                    self.waits += 1
                    return (RC_CLAIM_BUSY, holder, self.hits, self.waits, self.permits_used)
                return (RC_OK, 0, self.hits, self.waits, self.permits_used)
            if len(self.claims) >= MAX_CLAIMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.claims[k] = a2
            return (RC_OK, 0, self.hits, self.waits, self.permits_used)
        if cmd == CMD_RELEASE_CLAIM:
            k = (a0, a1)
            if k not in self.claims:
                return (RC_NOT_FOUND, 0, 0, 0, 0)
            if self.claims[k] != a2:
                return (RC_NOT_OWNER, 0, 0, 0, 0)
            del self.claims[k]
            if k not in self.cache and len(self.cache) >= MAX_CACHE:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.cache[k] = a3
            return (RC_OK, len(self.claims), len(self.cache), a3, self.waits)
        if cmd == CMD_QUERY_CACHE:
            k = (a0, a1)
            if k in self.cache:
                self.hits += 1
                return (RC_OK, 1, self.cache[k], len(self.cache), self.hits)
            return (RC_OK, 0, 0, len(self.cache), self.hits)
        if cmd == CMD_ACQUIRE_PERMIT:
            if a0 == 0 or a1 == 0:
                return (RC_BAD_OP, 0, 0, 0, 0)
            if a1 > self.max_permits or self.permits_used + a1 > self.max_permits:
                return (RC_PERMIT_EXHAUSTED, self.permits_used, self.max_permits, self.solver_claims, 0)
            if len(self.permits) >= MAX_CLAIMS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.permits.append((a0, a1))
            self.permits_used += a1
            self.solver_claims += 1
            return (RC_OK, self.permits_used, self.max_permits, self.solver_claims, 0)
        if cmd == CMD_RELEASE_PERMIT:
            if a0 == 0 or a1 == 0:
                return (RC_BAD_OP, 0, 0, 0, 0)
            for i, (ow, cost) in enumerate(self.permits):
                if ow == a0 and cost == a1:
                    self.permits.pop(i)
                    self.permits_used -= a1
                    return (RC_OK, self.permits_used, self.max_permits, 0, 0)
            return (RC_NOT_OWNER, 0, 0, 0, 0)
        if cmd == CMD_KILL_OWNER:
            if a0 == 0:
                return (RC_BAD_OP, 0, 0, 0, 0)
            rel_c = 0
            for k in [k for k, ow in self.claims.items() if ow == a0]:
                del self.claims[k]
                rel_c += 1
            rel_p = 0
            kept = []
            for ow, cost in self.permits:
                if ow == a0:
                    rel_p += cost
                    self.permits_used -= cost
                else:
                    kept.append((ow, cost))
            self.permits = kept
            return (RC_OK, rel_c, rel_p, len(self.claims), self.permits_used)
        if cmd == CMD_GET_STATS:
            return (RC_OK, len(self.claims), len(self.cache), self.waits, self.permits_used)
        if cmd == CMD_CHECK_EXACT_KEY:
            k = (a0, a1)
            held = 1 if k in self.claims else 0
            holder = self.claims.get(k, 0)
            cached = 1 if k in self.cache else 0
            chash = self.cache.get(k, 0)
            return (RC_OK, held, holder, cached, chash)
        return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_work_core_harness.elf")
    cmds = [
        (CMD_RESET, 2, 0, 0, 0),
        (CMD_RESET, 9, 0, 0, 0),               # bad max_permits
        (CMD_ACQUIRE_CLAIM, 1, 100, 0, 0),     # bad owner
        (CMD_ACQUIRE_CLAIM, 1, 100, 10, 0),    # owner 10 acquires (1,100)
        (CMD_ACQUIRE_CLAIM, 1, 100, 20, 0),    # owner 20 blocked -> waits=1
        (CMD_RELEASE_CLAIM, 1, 100, 20, 0x1),  # non-owner release rejected
        (CMD_RELEASE_CLAIM, 1, 999, 10, 0x1),  # not found
        (CMD_ACQUIRE_CLAIM, 1, 200, 20, 0),    # disjoint key succeeds
        (CMD_ACQUIRE_PERMIT, 10, 1, 0, 0),
        (CMD_ACQUIRE_PERMIT, 20, 1, 0, 0),
        (CMD_ACQUIRE_PERMIT, 30, 1, 0, 0),     # exhausted
        (CMD_CHECK_EXACT_KEY, 1, 100, 0, 0),
        (CMD_KILL_OWNER, 10, 0, 0, 0),         # releases claim (1,100) + permit 1
        (CMD_QUERY_CACHE, 1, 100, 0, 0),       # miss after kill (no phantom proof)
        (CMD_ACQUIRE_CLAIM, 1, 100, 20, 0),    # owner 20 takes over
        (CMD_RELEASE_CLAIM, 1, 100, 20, 0xDEADBEEF),
        (CMD_QUERY_CACHE, 1, 100, 0, 0),       # hit 1
        (CMD_QUERY_CACHE, 1, 100, 0, 0),       # hit 2
        (CMD_RELEASE_CLAIM, 1, 200, 20, 0xFEEDFACE),
        (CMD_RELEASE_PERMIT, 20, 1, 0, 0),
        (CMD_RELEASE_PERMIT, 20, 1, 0, 0),     # double release rejected
        (CMD_ACQUIRE_PERMIT, 30, 2, 0, 0),     # group permit cost=2
        (CMD_ACQUIRE_PERMIT, 40, 1, 0, 0),     # exhausted
        (CMD_KILL_OWNER, 30, 0, 0, 0),
        (CMD_GET_STATS, 0, 0, 0, 0),
        (CMD_CHECK_EXACT_KEY, 1, 100, 0, 0),
        (CMD_CHECK_EXACT_KEY, 1, 200, 0, 0),
        (CMD_ACQUIRE_CLAIM, 2, 300, 50, 0),    # different namespace
        (CMD_RELEASE_CLAIM, 2, 300, 50, 0x123456),
        (CMD_GET_STATS, 0, 0, 0, 0),
        (99, 0, 0, 0, 0),                      # bad op
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    ref = RefWork()
    passed = 0
    for i, c in enumerate(cmds):
        got = struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40])
        exp = ref.exec_cmd(*c)
        # Note: C returns physical slot index on CMD_ACQUIRE_CLAIM RC_OK; compare rc, hits, waits, permits_used
        if c[0] == CMD_ACQUIRE_CLAIM and got[0] == RC_OK:
            if (got[0], got[2], got[3], got[4]) != (exp[0], exp[2], exp[3], exp[4]):
                print(f"MISMATCH cmd#{i} {c}: got={got} exp={exp}", file=sys.stderr)
                sys.exit(1)
        else:
            if got != exp:
                print(f"MISMATCH cmd#{i} {c}: got={got} exp={exp}", file=sys.stderr)
                sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cmds)}")


if __name__ == "__main__":
    main()
