#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

MASK64 = (1 << 64) - 1
NO_INS_SENTINEL = 0x8000000000000000
IGNORE_REV = 0xFFFFFFFFFFFFFFFF
MAX_SEQ = 64

CMD_RESET = 1
CMD_INIT_SEQ = 2
CMD_GET_META = 3
CMD_GET_AT = 4
CMD_BEGIN_PATCH = 5
CMD_STAGE_EDIT = 6
CMD_COMMIT_PATCH = 7
CMD_APPLY_SINGLE = 8
CMD_CHECK_DELTA_REV = 9
CMD_PLAN_DIFF1 = 10

RC_OK = 0
RC_BASE_LEN_MISMATCH = 1
RC_EMPTY_EDITS = 2
RC_OOB_EDIT = 3
RC_NONCANONICAL_EDIT = 4
RC_NOOP_EDIT = 5
RC_DELTA_BASE_MISMATCH = 6
RC_OVERFLOW = 7
RC_BAD_OP = 8


def to_i64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


def to_u64(v):
    return v & MASK64


def mix64(x):
    x &= MASK64
    x ^= x >> 30
    x = (x * 0xbf58476d1ce4e5b9) & MASK64
    x ^= x >> 27
    x = (x * 0x94d049bb133111eb) & MASK64
    x ^= x >> 31
    return x


class RefState:
    def __init__(self):
        self.reset()

    def reset(self):
        self.seq = []
        self.rev = 0
        self.patch_active = False
        self.patch_base_len = 0
        self.patch_exp_rev = IGNORE_REV
        self.patch_edits = []

    def seq_hash(self):
        h = mix64(len(self.seq) ^ 0x51a7e123)
        for i, v in enumerate(self.seq):
            h = mix64(h ^ ((to_u64(v) + i * 0x9e3779b97f4a7c15) & MASK64))
        return h

    def validate_and_apply(self, base_len, exp_rev, edits):
        if exp_rev != IGNORE_REV and exp_rev != self.rev:
            return RC_DELTA_BASE_MISMATCH
        if base_len != len(self.seq):
            return RC_BASE_LEN_MISMATCH
        if len(edits) == 0:
            return RC_EMPTY_EDITS
        nxt = []
        src = 0
        prev_end = 0
        for i, (start, del_c, ins_c, ins_val) in enumerate(edits):
            if ins_c > 1:
                return RC_BAD_OP
            if start > base_len or del_c > base_len - start:
                return RC_OOB_EDIT
            if i > 0 and start <= prev_end:
                return RC_NONCANONICAL_EDIT
            if del_c == 0 and ins_c == 0:
                return RC_NOOP_EDIT
            if del_c == 1 and ins_c == 1 and self.seq[start] == ins_val:
                return RC_NOOP_EDIT
            nxt.extend(self.seq[src:start])
            src = start + del_c
            if ins_c == 1:
                nxt.append(ins_val)
            prev_end = start + del_c
        nxt.extend(self.seq[src:])
        if len(nxt) > MAX_SEQ:
            return RC_OVERFLOW
        self.seq = nxt
        self.rev += 1
        return RC_OK

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_RESET:
            self.reset()
            return (RC_OK, 0, 0, 0, 0)
        if cmd == CMD_INIT_SEQ:
            if a0 > MAX_SEQ:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            self.seq = [to_i64(a1 + i) for i in range(a0)]
            self.rev = 0
            self.patch_active = False
            self.patch_edits = []
            return (RC_OK, len(self.seq), self.rev, self.seq_hash(), to_u64(self.seq[0]) if self.seq else 0)
        if cmd == CMD_GET_META:
            return (RC_OK, len(self.seq), self.rev, self.seq_hash(), to_u64(self.seq[0]) if self.seq else 0)
        if cmd == CMD_GET_AT:
            if a0 >= len(self.seq):
                return (RC_OOB_EDIT, 0, 0, 0, 0)
            return (RC_OK, to_u64(self.seq[a0]), len(self.seq), self.rev, self.seq_hash())
        if cmd == CMD_BEGIN_PATCH:
            self.patch_active = True
            self.patch_base_len = a0
            self.patch_exp_rev = a1
            self.patch_edits = []
            return (RC_OK, a0, a1, 0, 0)
        if cmd == CMD_STAGE_EDIT:
            if not self.patch_active:
                return (RC_BAD_OP, 0, 0, 0, 0)
            if len(self.patch_edits) >= 8:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            if a2 > 1:
                return (RC_BAD_OP, 0, 0, 0, 0)
            self.patch_edits.append((a0, a1, a2, to_i64(a3)))
            return (RC_OK, len(self.patch_edits), 0, 0, 0)
        if cmd == CMD_COMMIT_PATCH:
            if not self.patch_active:
                return (RC_BAD_OP, 0, 0, 0, 0)
            applied = len(self.patch_edits)
            rc = self.validate_and_apply(self.patch_base_len, self.patch_exp_rev, self.patch_edits)
            self.patch_active = False
            self.patch_edits = []
            return (rc, len(self.seq), self.rev, self.seq_hash(), applied if rc == RC_OK else 0)
        if cmd == CMD_APPLY_SINGLE:
            ins_c = 0 if a3 == NO_INS_SENTINEL else 1
            ins_v = 0 if ins_c == 0 else to_i64(a3)
            rc = self.validate_and_apply(a0, IGNORE_REV, [(a1, a2, ins_c, ins_v)])
            return (rc, len(self.seq), self.rev, self.seq_hash(), 1 if rc == RC_OK else 0)
        if cmd == CMD_CHECK_DELTA_REV:
            rc = RC_OK if a0 == self.rev else RC_DELTA_BASE_MISMATCH
            return (rc, self.rev, len(self.seq), self.seq_hash(), 0)
        if cmd == CMD_PLAN_DIFF1:
            if a0 >= len(self.seq):
                return (RC_OOB_EDIT, 0, 0, 0, 0)
            if self.seq[a0] == to_i64(a1):
                return (RC_OK, 0, 0, 0, 0)
            return (RC_OK, 1, a0, 1, a1)
        return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_sequence_delta_core_harness.elf")
    cmds = [
        (CMD_INIT_SEQ, 6, 10, 0, 0),
        (CMD_GET_META, 0, 0, 0, 0),
        (CMD_GET_AT, 3, 0, 0, 0),
        # Negative fail-closed cases (zero mutation)
        (CMD_APPLY_SINGLE, 5, 0, 1, 99),                 # base len mismatch
        (CMD_APPLY_SINGLE, 6, 6, 1, 99),                 # oob
        (CMD_APPLY_SINGLE, 6, 5, 2, 99),                 # oob del
        (CMD_APPLY_SINGLE, 6, 0, 0, NO_INS_SENTINEL),    # noop
        (CMD_APPLY_SINGLE, 6, 0, 1, 10),                 # identity replacement
        (CMD_PLAN_DIFF1, 0, 10, 0, 0),                   # no diff
        (CMD_PLAN_DIFF1, 0, 99, 0, 0),                   # diff
        # Empty patch
        (CMD_BEGIN_PATCH, 6, 0, 0, 0),
        (CMD_COMMIT_PATCH, 0, 0, 0, 0),
        # Overlapping patch
        (CMD_BEGIN_PATCH, 6, 0, 0, 0),
        (CMD_STAGE_EDIT, 0, 2, 1, 7),
        (CMD_STAGE_EDIT, 1, 1, 0, 0),
        (CMD_COMMIT_PATCH, 0, 0, 0, 0),
        # Adjacent patch (non-canonical)
        (CMD_BEGIN_PATCH, 6, 0, 0, 0),
        (CMD_STAGE_EDIT, 0, 1, 1, 7),
        (CMD_STAGE_EDIT, 1, 1, 1, 8),
        (CMD_COMMIT_PATCH, 0, 0, 0, 0),
        # Valid distant multi-edit patch
        (CMD_BEGIN_PATCH, 6, 0, 0, 0),
        (CMD_STAGE_EDIT, 0, 1, 1, 70),
        (CMD_STAGE_EDIT, 4, 1, 1, to_u64(-99)),
        (CMD_COMMIT_PATCH, 0, 0, 0, 0),
        (CMD_GET_AT, 0, 0, 0, 0),
        (CMD_GET_AT, 4, 0, 0, 0),
        # Stale replica delta guard
        (CMD_CHECK_DELTA_REV, 0, 0, 0, 0),
        (CMD_CHECK_DELTA_REV, 1, 0, 0, 0),
        # Valid delete
        (CMD_APPLY_SINGLE, 6, 2, 2, NO_INS_SENTINEL),
        # Valid insert at end
        (CMD_APPLY_SINGLE, 4, 4, 0, 12345),
        (CMD_GET_META, 0, 0, 0, 0),
        # Overflow init
        (CMD_INIT_SEQ, 65, 0, 0, 0),
        # Full clear
        (CMD_APPLY_SINGLE, 5, 0, 5, NO_INS_SENTINEL),
        (CMD_GET_META, 0, 0, 0, 0),
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)
    if len(proc.stdout) != 40 * len(cmds):
        print(f"FAIL outlen={len(proc.stdout)} expected={40 * len(cmds)}", file=sys.stderr)
        sys.exit(1)

    ref = RefState()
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
