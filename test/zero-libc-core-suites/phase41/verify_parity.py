#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

CMD_ARENA_INIT = 1
CMD_ARENA_ALLOC = 2
CMD_ARENA_FREE = 3
CMD_ARENA_STATS = 4
CMD_LIFE_RESET = 5
CMD_LIFE_ADD_OBJ = 6
CMD_LIFE_VERIFY = 7

RC_OK = 0
RC_BAD_INPUT = 1
RC_CAPACITY = 2
RC_MISMATCHED_RELEASE = 3
RC_ALIGN_ERROR = 4
RC_OVERLAP = 5
RC_OVERFLOW = 6
RC_BAD_OP = 7


def align_up(n, a):
    return n if n % a == 0 else n + (a - (n % a))


class RefLifetime:
    def __init__(self):
        self.align = 16
        self.cap = 128
        self.byte_len = 0
        self.live = []
        self.life_align = 16
        self.life_cap = 48
        self.objs = []

    def interval_free(self, off, sz):
        if off + sz > self.cap:
            return False
        for a, s in self.live:
            if off < a + s and a < off + sz:
                return False
        return True

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_ARENA_INIT:
            if a0 == 0 or a1 == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            self.align, self.cap, self.byte_len, self.live = a0, a1, 0, []
            return (RC_OK, a0, a1, 0, 0)
        if cmd == CMD_ARENA_ALLOC:
            if a0 == 0 or self.align == 0:
                return (RC_BAD_INPUT, 0, 0, self.byte_len, len(self.live))
            sz = align_up(a0, self.align)
            if sz > self.cap:
                return (RC_CAPACITY, 0, 0, self.byte_len, len(self.live))
            best = self.cap + 1
            if self.interval_free(0, sz):
                best = 0
            for a, s in self.live:
                cand = align_up(a + s, self.align)
                if cand < best and cand <= self.cap - sz and self.interval_free(cand, sz):
                    best = cand
            if best > self.cap:
                return (RC_CAPACITY, 0, 0, self.byte_len, len(self.live))
            self.live.append((best, sz))
            if best + sz > self.byte_len:
                self.byte_len = best + sz
            return (RC_OK, best, sz, self.byte_len, len(self.live))
        if cmd == CMD_ARENA_FREE:
            if a1 == 0 or self.align == 0:
                return (RC_BAD_INPUT, self.byte_len, len(self.live), 0, 0)
            sz = align_up(a1, self.align)
            for i, (a, s) in enumerate(self.live):
                if a == a0 and s == sz:
                    self.live.pop(i)
                    return (RC_OK, self.byte_len, len(self.live), 0, 0)
            return (RC_MISMATCHED_RELEASE, self.byte_len, len(self.live), 0, 0)
        if cmd == CMD_ARENA_STATS:
            return (RC_OK, self.byte_len, len(self.live), self.cap, self.align)
        if cmd == CMD_LIFE_RESET:
            if a0 == 0 or a1 == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            self.life_align, self.life_cap, self.objs = a0, a1, []
            return (RC_OK, a0, a1, 0, 0)
        if cmd == CMD_LIFE_ADD_OBJ:
            if a0 == 0 or a2 <= a1 or self.life_align == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            self.objs.append((a0, a1, a2, a3))
            return (RC_OK, len(self.objs), 0, 0, 0)
        if cmd == CMD_LIFE_VERIFY:
            sep = req = pairs = peak = 0
            for i, (b, s, e, off) in enumerate(self.objs):
                sz = align_up(b, self.life_align)
                if off % self.life_align != 0:
                    return (RC_ALIGN_ERROR, 0, 0, 0, 0)
                if off + sz > self.life_cap:
                    return (RC_CAPACITY, 0, 0, 0, 0)
                sep += sz
                req = max(req, off + sz)
                live_here = sum(align_up(kb, self.life_align) for kb, ks, ke, _ in self.objs if ks <= s < ke)
                peak = max(peak, live_here)
                for j in range(i):
                    jb, js, je, joff = self.objs[j]
                    if s < je and js < e:
                        pairs += 1
                        if off < joff + align_up(jb, self.life_align) and joff < off + sz:
                            return (RC_OVERLAP, 0, 0, 0, 0)
            return (RC_OK, peak, req, sep, pairs)
        return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_storage_lifetime_core_harness.elf")
    cmds = [
        (CMD_ARENA_INIT, 16, 128, 0, 0),
        (CMD_ARENA_ALLOC, 17, 0, 0, 0),
        (CMD_ARENA_ALLOC, 16, 0, 0, 0),
        (CMD_ARENA_ALLOC, 16, 0, 0, 0),
        (CMD_ARENA_FREE, 32, 16, 0, 0),
        (CMD_ARENA_FREE, 48, 16, 0, 0),
        (CMD_ARENA_ALLOC, 80, 0, 0, 0),   # coalesces to offset 32
        (CMD_ARENA_FREE, 32, 16, 0, 0),    # mismatched size
        (CMD_ARENA_FREE, 32, 80, 0, 0),
        (CMD_ARENA_FREE, 32, 80, 0, 0),    # double free
        (CMD_ARENA_FREE, 0, 17, 0, 0),
        (CMD_ARENA_ALLOC, 128, 0, 0, 0),
        (CMD_ARENA_ALLOC, 1, 0, 0, 0),     # capacity exhausted
        (CMD_ARENA_STATS, 0, 0, 0, 0),
        # Valid lifetime reuse
        (CMD_LIFE_RESET, 16, 48, 0, 0),
        (CMD_LIFE_ADD_OBJ, 32, 0, 4, 0),
        (CMD_LIFE_ADD_OBJ, 16, 2, 5, 32),
        (CMD_LIFE_ADD_OBJ, 32, 5, 8, 0),
        (CMD_LIFE_VERIFY, 0, 0, 0, 0),
        # Overlap rejected
        (CMD_LIFE_RESET, 16, 48, 0, 0),
        (CMD_LIFE_ADD_OBJ, 32, 0, 4, 0),
        (CMD_LIFE_ADD_OBJ, 16, 2, 5, 0),
        (CMD_LIFE_VERIFY, 0, 0, 0, 0),
        # Alignment error rejected
        (CMD_LIFE_RESET, 16, 48, 0, 0),
        (CMD_LIFE_ADD_OBJ, 16, 0, 2, 3),
        (CMD_LIFE_VERIFY, 0, 0, 0, 0),
        # Capacity error rejected
        (CMD_LIFE_RESET, 16, 32, 0, 0),
        (CMD_LIFE_ADD_OBJ, 32, 0, 2, 16),
        (CMD_LIFE_VERIFY, 0, 0, 0, 0),
        # Bad op
        (99, 0, 0, 0, 0),
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    ref = RefLifetime()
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
