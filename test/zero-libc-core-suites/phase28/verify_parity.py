#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for native_relations_constraints_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_relations_constraints_core_harness.elf")

CASE_OPEN, CASE_CLOSED = 0, 1
JOB_OPEN, JOB_DONE = 0, 1
ANY_REV = 0xFFFFFFFFFFFFFFFF

CMD_RESET = 1
CMD_TX_BEGIN = 2
CMD_TX_CASE_PUT = 3
CMD_TX_CASE_DEL = 4
CMD_TX_JOB_PUT = 5
CMD_TX_JOB_DEL = 6
CMD_TX_COMMIT = 7
CMD_GET_CASE = 8
CMD_GET_JOB = 9
CMD_STATS = 10

RC_OK = 0
RC_FK_VIOLATION = 1
RC_ASSERT_VIOLATION = 2
RC_REV_CONFLICT = 3
RC_BAD_STATUS = 4
RC_OOB = 5
RC_NOT_FOUND = 6
RC_BAD_OP = 7


def u64(v: int) -> int:
    return v & 0xFFFFFFFFFFFFFFFF


def run_batch(frames):
    payload = b"".join(struct.pack("<QQQQ", c, u64(a0), u64(a1), u64(a2)) for c, a0, a1, a2 in frames)
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 32 * len(frames), f"len mismatch {len(p.stdout)} != {32 * len(frames)}"
    return [struct.unpack("<QQQQ", p.stdout[i * 32:(i + 1) * 32]) for i in range(len(frames))]


def main():
    frames = [
        (CMD_RESET, 0, 0, 0),
        # Valid initial seed
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_CASE_PUT, 1, CASE_OPEN, 0),
        (CMD_TX_CASE_PUT, 2, CASE_OPEN, 0),
        (CMD_TX_JOB_PUT, 10, 1, JOB_OPEN),
        (CMD_TX_JOB_PUT, 20, 2, JOB_OPEN),
        (CMD_TX_COMMIT, 0, 0, 0),          # rev=1, cases=2, jobs=2
        # Bad FK commit rolls back
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_JOB_PUT, 30, 999, JOB_OPEN),
        (CMD_TX_COMMIT, 1, 0, 0),          # RC_FK_VIOLATION
        # Deleting referenced case rolls back
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_CASE_DEL, 1, 0, 0),
        (CMD_TX_COMMIT, 1, 0, 0),          # RC_FK_VIOLATION
        # Closing case with OPEN job rolls back (assert empty violations)
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_CASE_PUT, 1, CASE_CLOSED, 0),
        (CMD_TX_COMMIT, 1, 0, 0),          # RC_ASSERT_VIOLATION
        # Atomic close + DONE job succeeds
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_CASE_PUT, 1, CASE_CLOSED, 0),
        (CMD_TX_JOB_PUT, 10, 1, JOB_DONE),
        (CMD_TX_COMMIT, 1, 0, 0),          # rev=2
        # Atomic delete case + job succeeds
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_CASE_DEL, 1, 0, 0),
        (CMD_TX_JOB_DEL, 10, 0, 0),
        (CMD_TX_COMMIT, 2, 0, 0),          # rev=3, cases=1, jobs=1
        # Stale revision rejected
        (CMD_TX_BEGIN, 0, 0, 0),
        (CMD_TX_COMMIT, 2, 0, 0),          # RC_REV_CONFLICT
        # Queries & errors
        (CMD_GET_CASE, 1, 0, 0),           # RC_NOT_FOUND
        (CMD_GET_CASE, 2, 0, 0),           # CASE_OPEN
        (CMD_GET_JOB, 20, 0, 0),           # (case=2, JOB_OPEN)
        (CMD_TX_CASE_PUT, 3, 5, 0),        # RC_BAD_STATUS
        (CMD_TX_JOB_PUT, 30, 2, 9),        # RC_BAD_STATUS
        (CMD_STATS, 0, 0, 0),              # (rev=3, cases=1, jobs=1)
        (99, 0, 0, 0),                     # RC_BAD_OP
    ]
    out = run_batch(frames)
    assert out[6] == (RC_OK, 1, 2, 2), out[6]
    assert out[9][0] == RC_FK_VIOLATION, out[9]
    assert out[12][0] == RC_FK_VIOLATION, out[12]
    assert out[15][0] == RC_ASSERT_VIOLATION, out[15]
    assert out[19] == (RC_OK, 2, 2, 2), out[19]
    assert out[23] == (RC_OK, 3, 1, 1), out[23]
    assert out[25][0] == RC_REV_CONFLICT, out[25]
    assert out[26][0] == RC_NOT_FOUND, out[26]
    assert out[27] == (RC_OK, CASE_OPEN, 0, 0), out[27]
    assert out[28] == (RC_OK, 2, JOB_OPEN, 0), out[28]
    assert out[29][0] == RC_BAD_STATUS, out[29]
    assert out[30][0] == RC_BAD_STATUS, out[30]
    assert out[31] == (RC_OK, 3, 1, 1), out[31]
    assert out[32][0] == RC_BAD_OP, out[32]

    # Protocol fail-closed checks
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 9, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    total = len(frames) + 3
    print(f"FULL_PARITY_PASS {total}/{total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
