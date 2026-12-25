#!/usr/bin/env python3
import math
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_repair_core_harness.elf")

CMD_PIECEWISE_ABS = 1
CMD_CHECK_OVERLAP = 2
CMD_LOCALIZE_INTER = 3
CMD_NEAREST_ADMISS = 4
CMD_EXT_GCD = 5
CMD_INTERVAL_INTER = 6

RC_SOLUTION = 0
RC_UNSAT = 1
RC_BUDGET_EXHAUSTED = 2
RC_BAD_OP = 3


def u64(v):
    return v & 0xFFFFFFFFFFFFFFFF


def s64(v):
    v &= 0xFFFFFFFFFFFFFFFF
    return v - (1 << 64) if v >= (1 << 63) else v


def pack_s32(hi, lo):
    return ((hi & 0xFFFFFFFF) << 32) | (lo & 0xFFFFFFFF)


def unpack_hi_s32(v):
    x = (v >> 32) & 0xFFFFFFFF
    return x - (1 << 32) if x >= (1 << 31) else x


def unpack_lo_s32(v):
    x = v & 0xFFFFFFFF
    return x - (1 << 32) if x >= (1 << 31) else x


def ext_gcd(a, b):
    sa = -1 if a < 0 else 1
    sb = -1 if b < 0 else 1
    old_r, r = a * sa, b * sb
    old_s, s = 1, 0
    old_t, t = 0, 1
    while r != 0:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_s, s = s, old_s - q * s
        old_t, t = t, old_t - q * t
    return old_r, old_s * sa, old_t * sb


def ref_step(op, a0, a1, a2):
    if op == CMD_PIECEWISE_ABS:
        x = s64(a0)
        return (RC_SOLUTION, u64(abs(x)), 1 if x < 0 else 0, 0)
    if op == CMD_CHECK_OVERLAP:
        if (a0 & a1) != 0 and a2 != 0:
            return (RC_UNSAT, a0 & a1, 1, 0)
        return (RC_SOLUTION, a0 & a1, 0, 0)
    if op == CMD_LOCALIZE_INTER:
        inter = a0
        if a1 != 0:
            inter &= a1
        if a2 != 0:
            inter &= a2
        cnt = bin(inter).count("1")
        return (RC_SOLUTION if cnt > 0 else RC_UNSAT, inter, cnt, 0)
    if op == CMD_NEAREST_ADMISS:
        target = s64(a0)
        lo, hi = unpack_hi_s32(a1), unpack_lo_s32(a1)
        hlo, hhi = unpack_hi_s32(a2), unpack_lo_s32(a2)
        if lo > hi:
            return (RC_UNSAT, 0, 0, 0)
        cand = min(max(target, lo), hi)
        if hlo > hhi or cand < hlo or cand > hhi:
            return (RC_SOLUTION, u64(cand), u64(abs(cand - target)), 0)
        has_l = (hlo - 1 >= lo)
        has_r = (hhi + 1 <= hi)
        if not has_l and not has_r:
            return (RC_UNSAT, 0, 0, 0)
        if has_l and not has_r:
            best = hlo - 1
        elif not has_l and has_r:
            best = hhi + 1
        else:
            dl = abs((hlo - 1) - target)
            dr = abs((hhi + 1) - target)
            best = (hlo - 1) if dl <= dr else (hhi + 1)
        return (RC_SOLUTION, u64(best), u64(abs(best - target)), 0)
    if op == CMD_EXT_GCD:
        g, u, v = ext_gcd(s64(a0), s64(a1))
        return (RC_SOLUTION if g == 1 else RC_UNSAT, u64(g), u64(u), u64(v))
    if op == CMD_INTERVAL_INTER:
        if a2 == 0:
            return (RC_BUDGET_EXHAUSTED, 0, 0, 0)
        lo1, hi1 = unpack_hi_s32(a0), unpack_lo_s32(a0)
        lo2, hi2 = unpack_hi_s32(a1), unpack_lo_s32(a1)
        lo, hi = max(lo1, lo2), min(hi1, hi2)
        if lo > hi:
            return (RC_UNSAT, u64(lo), u64(hi), 0)
        return (RC_SOLUTION, u64(lo), u64(hi), u64(hi - lo + 1))
    return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_PIECEWISE_ABS, u64(-1000000), 0, 0),
        (CMD_PIECEWISE_ABS, u64(-1), 0, 0),
        (CMD_PIECEWISE_ABS, 0, 0, 0),
        (CMD_PIECEWISE_ABS, 1, 0, 0),
        (CMD_PIECEWISE_ABS, 1000000, 0, 0),
        (CMD_CHECK_OVERLAP, 0x3, 0xC, 1),
        (CMD_CHECK_OVERLAP, 0x3, 0x6, 1),
        (CMD_LOCALIZE_INTER, 0xF, 0x7, 0x3),
        (CMD_LOCALIZE_INTER, 0x1, 0x2, 0),
        (CMD_NEAREST_ADMISS, 10, pack_s32(0, 20), pack_s32(8, 15)),
        (CMD_NEAREST_ADMISS, 14, pack_s32(0, 20), pack_s32(8, 15)),
        (CMD_NEAREST_ADMISS, 5, pack_s32(5, 10), pack_s32(0, 20)),
        (CMD_NEAREST_ADMISS, 3, pack_s32(0, 20), pack_s32(8, 15)),
        (CMD_EXT_GCD, 17, 5, 0),
        (CMD_EXT_GCD, 12, 18, 0),
        (CMD_EXT_GCD, u64(-35), 12, 0),
        (CMD_INTERVAL_INTER, pack_s32(-10, 5), pack_s32(0, 8), 10),
        (CMD_INTERVAL_INTER, pack_s32(-10, -2), pack_s32(0, 8), 10),
        (CMD_INTERVAL_INTER, pack_s32(1, 5), pack_s32(3, 8), 0),
        (99, 0, 0, 0),
    ]
    expected = [ref_step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Verify Bezout identity on coprime row
    g, u, v = actual[13][1], s64(actual[13][2]), s64(actual[13][3])
    assert g == 1 and 17 * u + 5 * v == 1

    # Negative fail-closed tests
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    print(f"FULL_PARITY_PASS={len(cmds) + 3}/{len(cmds) + 3}")


if __name__ == "__main__":
    main()
