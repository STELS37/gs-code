#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for migration_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "migration_core_harness.elf")

CMD_REMAINING = 1
CMD_SAME = 2
CMD_CONDITION = 3
CMD_NESTED = 4
CMD_TRUTHY = 5
CMD_DIVISION = 6
CMD_CLASSIFY = 7
CMD_SEMHASH = 8

RC_OK = 0
RC_DIV_ZERO = 1
RC_OVERFLOW = 2
RC_BAD_BOOL = 3
RC_BAD_ID = 4
RC_BAD_OP = 5

STATUS_CANDIDATE = 1
STATUS_RETAINED_HOST = 2

INT64_MIN = -(1 << 63)
INT64_MAX = (1 << 63) - 1

CANON_IR = {
    1: "fn(p0:int,p1:int)=if(p0<=p1,0,p0-p1)",
    2: "fn(p0:int,p1:int)=if(p0<=p1,0,p0-p1)",
    3: "fn(p0:int,p1:bool)=p1&&(p0!=-16||p0>0)",
    4: "fn(p0:int,p1:int,p2:bool)=if(p2,if(p0>p1,p0*p1,p1+1000),-p0)",
    5: "fn(p0:int)=p0",
    6: "fn(p0:int)=p0==0",
    7: "fn(p0:int)=p0",
    8: "fn(p0:int,p1:int)=p0/p1",
}


def u64(v: int) -> int:
    return v & 0xFFFFFFFFFFFFFFFF


def i64(v: int) -> int:
    v &= 0xFFFFFFFFFFFFFFFF
    return v - 0x10000000000000000 if v >= 0x8000000000000000 else v


def split_i128(v: int):
    u = v & ((1 << 128) - 1)
    return u & 0xFFFFFFFFFFFFFFFF, (u >> 64) & 0xFFFFFFFFFFFFFFFF


def fnv1a_str(s: str) -> int:
    h = 14695981039346656037
    for b in s.encode("ascii"):
        h ^= b
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return h


def trunc_div(a: int, b: int) -> int:
    q = abs(a) // abs(b)
    return -q if (a < 0) ^ (b < 0) else q


def run_batch(frames):
    payload = b"".join(struct.pack("<QQQQ", c, u64(a0), u64(a1), u64(a2)) for c, a0, a1, a2 in frames)
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 32 * len(frames), f"len mismatch {len(p.stdout)} != {32 * len(frames)}"
    return [struct.unpack("<QQQQ", p.stdout[i * 32:(i + 1) * 32]) for i in range(len(frames))]


def oracle_eval(frames):
    out = []
    for cmd, a0, a1, a2 in frames:
        a0u, a1u, a2u = u64(a0), u64(a1), u64(a2)
        if cmd in (CMD_REMAINING, CMD_SAME):
            cap, exp = i64(a0u), i64(a1u)
            res = 0 if cap <= exp else cap - exp
            lo, hi = split_i128(res)
            out.append((RC_OK, lo, hi, 0))
        elif cmd == CMD_CONDITION:
            if a1u > 1:
                out.append((RC_BAD_BOOL, 0, 0, 0))
            else:
                x = i64(a0u)
                out.append((RC_OK, 1 if (a1u and (x != -16 or x > 0)) else 0, 0, 0))
        elif cmd == CMD_NESTED:
            if a2u > 1:
                out.append((RC_BAD_BOOL, 0, 0, 0))
            else:
                x, y = i64(a0u), i64(a1u)
                res = (x * y if x > y else y + 1000) if a2u else -x
                lo, hi = split_i128(res)
                out.append((RC_OK, lo, hi, 0))
        elif cmd == CMD_TRUTHY:
            out.append((RC_OK, 1 if i64(a0u) == 0 else 0, 0, 0))
        elif cmd == CMD_DIVISION:
            a, b = i64(a0u), i64(a1u)
            if b == 0:
                out.append((RC_DIV_ZERO, 0, 0, 0))
            elif a == INT64_MIN and b == -1:
                out.append((RC_OVERFLOW, 0, 0, 0))
            else:
                out.append((RC_OK, u64(trunc_div(a, b)), 0, 0))
        elif cmd == CMD_CLASSIFY:
            if 1 <= a0u <= 8:
                out.append((RC_OK, STATUS_CANDIDATE, 0, 0))
            elif 9 <= a0u <= 17:
                out.append((RC_OK, STATUS_RETAINED_HOST, 0, 0))
            else:
                out.append((RC_BAD_ID, 0, 0, 0))
        elif cmd == CMD_SEMHASH:
            if a0u in CANON_IR:
                out.append((RC_OK, fnv1a_str(CANON_IR[a0u]), 0, 0))
            else:
                out.append((RC_BAD_ID, 0, 0, 0))
        else:
            out.append((RC_BAD_OP, 0, 0, 0))
    return out


def check_batch(name, frames):
    got = run_batch(frames)
    exp = oracle_eval(frames)
    assert got == exp, f"{name} mismatch:\n  got={got}\n  exp={exp}"


def main():
    vals = [INT64_MIN, -17, -16, -1, 0, 1, 17, INT64_MAX]
    frames = []
    # remaining & same across boundary pairs
    for x in vals:
        for y in (INT64_MIN, -1, 0, 1, INT64_MAX):
            frames.append((CMD_REMAINING, x, y, 0))
    frames.append((CMD_SAME, 42, 10, 0))
    # condition & bad bool
    for x in vals:
        frames.append((CMD_CONDITION, x, 0, 0))
        frames.append((CMD_CONDITION, x, 1, 0))
    frames.append((CMD_CONDITION, 0, 2, 0))
    # nested (including 128-bit product overflow safety)
    frames.extend([
        (CMD_NESTED, INT64_MAX, 2, 1),
        (CMD_NESTED, INT64_MIN, INT64_MIN, 0),
        (CMD_NESTED, -17, 17, 1),
        (CMD_NESTED, 100, 10, 1),
        (CMD_NESTED, 0, 0, 3),  # RC_BAD_BOOL
    ])
    # truthy + division + div-zero + INT64_MIN/-1 overflow
    frames.extend([
        (CMD_TRUTHY, 0, 0, 0),
        (CMD_TRUTHY, -1, 0, 0),
        (CMD_DIVISION, 17, 5, 0),
        (CMD_DIVISION, -17, 5, 0),
        (CMD_DIVISION, 17, 0, 0),
        (CMD_DIVISION, INT64_MIN, -1, 0),
    ])
    # classification 1..18 (including out-of-range 18)
    for fid in range(1, 19):
        frames.append((CMD_CLASSIFY, fid, 0, 0))
    # semantic hashes 1..9 (including retained-host reject)
    for fid in range(1, 10):
        frames.append((CMD_SEMHASH, fid, 0, 0))
    frames.append((99, 0, 0, 0))  # RC_BAD_OP

    check_batch("migration_core", frames)
    passed = len(frames)

    # Check semantic equivalence between remaining (1) and same (2)
    h = run_batch([(CMD_SEMHASH, 1, 0, 0), (CMD_SEMHASH, 2, 0, 0)])
    assert h[0] == h[1], f"semantic hash mismatch: {h}"

    # Protocol fail-closed checks
    p_empty = subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""})
    assert p_empty.returncode == 3, f"empty stdin rc={p_empty.returncode}"
    p_trunc = subprocess.run([ELF], input=b"\x01" * 19, capture_output=True, env={"PATH": ""})
    assert p_trunc.returncode == 3, f"trunc stdin rc={p_trunc.returncode}"
    p_argv = subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""})
    assert p_argv.returncode == 4, f"bad argv rc={p_argv.returncode}"
    passed += 3

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
