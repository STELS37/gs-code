#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

MAX_CANDS = 16
THRESHOLD_BPS = 9500

CMD_RESET = 1
CMD_SET_BASE = 2
CMD_ADD_CANDIDATE = 3
CMD_SELECT_CONFIRMED = 4
CMD_CHECK_POLICY = 5
CMD_VERIFY_RECEIPT = 6
CMD_GET_STATE = 7

RC_OK = 0
RC_BAD_INPUT = 1
RC_DEFERRED = 2
RC_CONTEXT_INELIGIBLE = 3
RC_CONTRACT_MISMATCH = 4
RC_HASH_TAMPERED = 5
RC_LOCAL_ONLY = 6
RC_OVERFLOW = 7
RC_BAD_OP = 8


def ratio_bps(t, base):
    return (t * 10000 + base - 1) // base


class RefFeedback:
    def __init__(self):
        self.reset()

    def reset(self):
        self.base_t1 = 0
        self.base_t2 = 0
        self.contract_hash = 0
        self.expected_calls = 0
        self.cands = []

    def exec_cmd(self, cmd, a0, a1, a2, a3):
        if cmd == CMD_RESET:
            self.reset()
            return (RC_OK, 0, 0, 0, 0)
        if cmd == CMD_SET_BASE:
            if a0 == 0 or a1 == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            self.base_t1 = a0
            self.base_t2 = a1
            self.contract_hash = a2
            self.expected_calls = a3
            self.cands = []
            return (RC_OK, a0, a1, a2, a3)
        if cmd == CMD_ADD_CANDIDATE:
            if a1 == 0 or a2 == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            if len(self.cands) >= MAX_CANDS:
                return (RC_OVERFLOW, 0, 0, 0, 0)
            for _, _, _, ch in self.cands:
                if ch == a3 and a3 != 0:
                    return (RC_BAD_INPUT, 0, 0, 0, 0)
            self.cands.append((a0, a1, a2, a3))
            return (RC_OK, len(self.cands), a0, 0, 0)
        if cmd == CMD_SELECT_CONFIRMED:
            if self.base_t1 == 0 or self.base_t2 == 0:
                return (RC_BAD_INPUT, 0, 0, 0, 0)
            if self.expected_calls == 0:
                return (RC_DEFERRED, 0, 0, 0, 0)
            best_id, best_r1, best_r2, best_max, improved = 0, 10000, 10000, 10000, 0
            for cid, t1, t2, _ in self.cands:
                r1 = ratio_bps(t1, self.base_t1)
                r2 = ratio_bps(t2, self.base_t2)
                mx = max(r1, r2)
                if mx <= THRESHOLD_BPS:
                    better = False
                    if not improved:
                        better = True
                    elif mx < best_max:
                        better = True
                    elif mx == best_max and (r1 + r2) < (best_r1 + best_r2):
                        better = True
                    elif mx == best_max and (r1 + r2) == (best_r1 + best_r2) and cid < best_id:
                        better = True
                    if better:
                        improved = 1
                        best_id, best_r1, best_r2, best_max = cid, r1, r2, mx
            return (RC_OK, best_id, best_r1, best_r2, improved)
        if cmd == CMD_CHECK_POLICY:
            if a0 != 0 or a1 != 0 or a2 != 1 or a3 != 0:
                return (RC_CONTEXT_INELIGIBLE, 0, 0, 0, 0)
            return (RC_OK, 1, 0, 0, 0)
        if cmd == CMD_VERIFY_RECEIPT:
            if a3 != 0:
                return (RC_LOCAL_ONLY, 0, 0, 0, 0)
            if a0 != self.contract_hash:
                return (RC_CONTRACT_MISMATCH, 0, 0, 0, 0)
            if a1 != a2 or a1 == 0:
                return (RC_HASH_TAMPERED, 0, 0, 0, 0)
            return (RC_OK, 1, a1, 0, 0)
        if cmd == CMD_GET_STATE:
            return (RC_OK, len(self.cands), self.base_t1, self.base_t2, self.contract_hash)
        return (RC_BAD_OP, 0, 0, 0, 0)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    elf = os.path.join(here, "native_machine_feedback_core_harness.elf")
    cmds = [
        (CMD_SET_BASE, 0, 100, 0xA1, 10),         # bad base
        (CMD_SET_BASE, 100, 100, 0xA1, 0),        # deferred expected_calls=0
        (CMD_SELECT_CONFIRMED, 0, 0, 0, 0),
        (CMD_SET_BASE, 100, 100, 0xA1, 100000000),
        (CMD_ADD_CANDIDATE, 1, 50, 130, 0x11),    # lucky first corpus
        (CMD_ADD_CANDIDATE, 2, 85, 90, 0x22),     # stable confirmed
        (CMD_ADD_CANDIDATE, 3, 85, 90, 0x22),     # duplicate code_hash rejected
        (CMD_SELECT_CONFIRMED, 0, 0, 0, 0),       # selects id=2
        (CMD_SET_BASE, 100, 100, 0xA1, 100000000),
        (CMD_ADD_CANDIDATE, 1, 50, 100, 0x11),    # unconfirmed
        (CMD_ADD_CANDIDATE, 2, 96, 96, 0x22),     # 4% gain < 5% threshold
        (CMD_SELECT_CONFIRMED, 0, 0, 0, 0),       # stays on base (0)
        (CMD_SET_BASE, 100, 100, 0xA2, 100000000),
        (CMD_ADD_CANDIDATE, 10, 90, 95, 0x101),   # max=9500 exact boundary
        (CMD_ADD_CANDIDATE, 11, 88, 95, 0x102),   # same max=9500, better sum
        (CMD_SELECT_CONFIRMED, 0, 0, 0, 0),       # selects id=11
        (CMD_CHECK_POLICY, 0, 0, 1, 0),           # ok
        (CMD_CHECK_POLICY, 1, 0, 1, 0),           # wrong target
        (CMD_CHECK_POLICY, 0, 1, 1, 0),           # wrong objective
        (CMD_CHECK_POLICY, 0, 0, 0, 0),           # optimize off
        (CMD_CHECK_POLICY, 0, 0, 1, 64),          # explicit word_width
        (CMD_VERIFY_RECEIPT, 0xA2, 0x102, 0x102, 0),  # valid
        (CMD_VERIFY_RECEIPT, 0xA2, 0x102, 0x102, 1),  # portable export rejected
        (CMD_VERIFY_RECEIPT, 0xA1, 0x102, 0x102, 0),  # contract mismatch
        (CMD_VERIFY_RECEIPT, 0xA2, 0xCCC, 0x102, 0),  # tampered hash
        (CMD_VERIFY_RECEIPT, 0xA2, 0, 0, 0),          # zero hash
        (CMD_GET_STATE, 0, 0, 0, 0),
        (99, 0, 0, 0, 0),                             # bad op
    ]

    inp = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if proc.returncode != 0:
        print(f"FAIL rc={proc.returncode} stderr={proc.stderr!r}", file=sys.stderr)
        sys.exit(1)

    ref = RefFeedback()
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
