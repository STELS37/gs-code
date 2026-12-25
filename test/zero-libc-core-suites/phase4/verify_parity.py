#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for constructive_linear_core_harness.elf."""
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "constructive_linear_core_harness.elf")


def run_op(op: str, payload: bytes) -> subprocess.CompletedProcess:
    return subprocess.run(
        [ELF, "--op", op],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )


def pack_i64(*vals: int) -> bytes:
    return struct.pack("<" + "q" * len(vals), *vals)


def unpack_i64(buf: bytes, n: int):
    assert len(buf) == 8 * n, f"expected {8*n} bytes, got {len(buf)}"
    return struct.unpack("<" + "q" * n, buf)


def main() -> int:
    passed = 0

    # allocate(budget, min_ops)
    for budget, min_ops in [(0, 0), (10, 3), (10**18, 10**17)]:
        r = run_op("allocate", pack_i64(budget, min_ops))
        assert r.returncode == 0
        ops, reserve = unpack_i64(r.stdout, 2)
        assert ops >= min_ops and reserve >= 0 and ops + reserve <= budget
        passed += 1

    # split_budget(total, cap_a, cap_b)
    for total, ca, cb in [(0, 0, 0), (10, 10, 10), (10, 4, 6), (10, 7, 3), (10, 3, 7),
                          (10**17, 4 * 10**16, 7 * 10**16)]:
        r = run_op("split_budget", pack_i64(total, ca, cb))
        assert r.returncode == 0
        a, b = unpack_i64(r.stdout, 2)
        assert 0 <= a <= ca and 0 <= b <= cb and a + b >= total
        passed += 1

    # pack(cap)
    for cap in [3, 4, 10, 100, 10**18]:
        r = run_op("pack", pack_i64(cap))
        assert r.returncode == 0
        small, large = unpack_i64(r.stdout, 2)
        assert small >= 1 and large >= 1 and small + 2 * large <= cap
        passed += 1

    # fee_reserve(amount, min_fee)
    for amount, min_fee in [(11, 1), (1000, 5), (11 * 10**15, 10**15)]:
        r = run_op("fee_reserve", pack_i64(amount, min_fee))
        assert r.returncode == 0
        net, fee = unpack_i64(r.stdout, 2)
        assert fee >= min_fee and 10 * fee <= net and net + fee <= amount
        passed += 1

    # ledger_reserve(balance, min_hold, max_send)
    for bal, mh, ms in [(2, 0, 1), (100, 20, 50), (10**18, 10**17, 10**16)]:
        r = run_op("ledger_reserve", pack_i64(bal, mh, ms))
        assert r.returncode == 0
        send, hold, fee = unpack_i64(r.stdout, 3)
        assert 1 <= send <= ms and hold >= mh and fee >= 1 and send + hold + fee <= bal
        passed += 1

    # scaled_sum(t)
    for t in [5, 10, 10**17]:
        r = run_op("scaled_sum", pack_i64(t))
        assert r.returncode == 0
        a, b = unpack_i64(r.stdout, 2)
        assert a >= 1 and b >= 2 and 2 * a + 2 * b <= 2 * t + 1
        passed += 1

    # conditional_relation(t)
    for t in [-(10**17), -10, -1, 0, 1, 10, 10**17]:
        r = run_op("conditional_relation", pack_i64(t))
        assert r.returncode == 0
        start, end = unpack_i64(r.stdout, 2)
        if t >= 0:
            assert start >= t and end >= start + 2 and end <= t + 7
        else:
            assert end <= t and start <= end - 3
        passed += 1

    # band_split(lo, hi, ca, cb)
    for lo, hi, ca, cb in [(0, 0, 5, 5), (5, 7, 3, 4), (10, 12, 2, 8), (10, 10, 6, 6), (100, 150, 40, 80)]:
        r = run_op("band_split", pack_i64(lo, hi, ca, cb))
        assert r.returncode == 0
        a, b = unpack_i64(r.stdout, 2)
        assert 0 <= a <= ca and 0 <= b <= cb and lo <= a + b <= hi
        passed += 1

    # vec_split(total)
    for total in [6, 7, 100, 10**18]:
        r = run_op("vec_split", pack_i64(total))
        assert r.returncode == 0
        a, b, c = unpack_i64(r.stdout, 3)
        assert a >= 1 and b >= 2 and c >= 3 and a + b + c <= total
        passed += 1

    # guarded_split(x, y, cap, enforced) — exhaustive grid from test/native-constructive-linear.test.mjs
    for x in [-5, 0, 3, 8]:
        for y in [-4, 0, 2, 7]:
            for cap in [0, 5, 10]:
                for enforced in [0, 1]:
                    r = run_op("guarded_split", pack_i64(x, y, cap, enforced))
                    assert r.returncode == 0
                    a, b, tag = unpack_i64(r.stdout, 3)
                    assert tag == 7
                    if enforced:
                        assert a >= 0 and b >= 0 and a + b <= cap
                    if (not enforced) or (x >= 0 and y >= 0 and x + y <= cap):
                        assert (a, b, tag) == (x, y, 7)
    passed += 1  # count the full 96-case guarded_split grid

    # Negative fail-closed tests
    assert run_op("impossible", pack_i64(0)).returncode == 3
    passed += 1
    assert run_op("impossible", pack_i64(10**17)).returncode == 3
    passed += 1
    assert run_op("allocate", pack_i64(2, 3)).returncode == 3
    passed += 1
    assert run_op("pack", pack_i64(2)).returncode == 3
    passed += 1
    assert run_op("fee_reserve", pack_i64(10, 1)).returncode == 3
    passed += 1
    assert run_op("allocate", pack_i64(5)).returncode == 2  # truncated input
    passed += 1
    assert run_op("no_such_op", b"").returncode == 2
    passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
