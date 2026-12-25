#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for row_table_page_core_harness.elf."""
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "row_table_page_core_harness.elf")


def run_op(op: str, scalar: int, words) -> subprocess.CompletedProcess:
    payload = struct.pack("<Q5I", scalar, *words)
    return subprocess.run(
        [ELF, "--op", op],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )


def reserve_oracle(words):
    nxt = list(words)
    slot = 128
    for i in range(128):
        if not ((nxt[i >> 5] >> (i & 31)) & 1):
            nxt[i >> 5] = (nxt[i >> 5] | (1 << (i & 31))) & 0xFFFFFFFF
            slot = i
            break
    nxt[4] = slot
    return nxt


def prefix_oracle(n: int):
    expected = [0, 0, 0, 0, 0xFFFFFFFF]
    for slot in range(n):
        expected[slot >> 5] = (expected[slot >> 5] | (1 << (slot & 31))) & 0xFFFFFFFF
    return expected


def release_oracle(words, slot: int):
    nxt = list(words)
    nxt[slot >> 5] = (nxt[slot >> 5] & ~(1 << (slot & 31))) & 0xFFFFFFFF
    return nxt


def make_lcg(seed_val: int):
    state = seed_val & 0xFFFFFFFF

    def nxt(mx: int) -> int:
        nonlocal state
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        return state % mx

    return nxt


def main() -> int:
    passed = 0
    ones = [0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF]

    # 1. All 129 prefix extents (0..128)
    for n in range(129):
        r = run_op("prefix", n, ones)
        assert r.returncode == 0
        got = list(struct.unpack("<5I", r.stdout))
        assert got == prefix_oracle(n), f"prefix({n}): {got}"
    passed += 1

    # 2. All 128 single-hole fixtures + full + empty
    fixtures = []
    for i in range(128):
        a = [0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0]
        a[i >> 5] ^= (1 << (i & 31))
        fixtures.append(a)
    fixtures.append([0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0])
    fixtures.append([0, 0, 0, 0, 0])
    for f in fixtures:
        r = run_op("reserve", 5, f)
        assert r.returncode == 0
        assert list(struct.unpack("<5I", r.stdout)) == reserve_oracle(f)
    passed += 1

    # 3. 200 LCG random reserve+release round-trips (matching seed=113 from test/native-row-table.test.mjs)
    nxt = make_lcg(113)
    for _ in range(200):
        f = [0 if j == 4 else nxt(4294967296) for j in range(5)]
        exp = reserve_oracle(f)
        r = run_op("reserve", 5, f)
        assert r.returncode == 0
        got = list(struct.unpack("<5I", r.stdout))
        assert got == exp
        slot = nxt(128)
        r2 = run_op("release", slot, got)
        assert r2.returncode == 0
        assert list(struct.unpack("<5I", r2.stdout)) == release_oracle(got, slot)
    passed += 1

    # 4. Exact ELF standalone vectors from test/native-row-table.test.mjs
    for f in [
        [0, 0, 0, 0, 0],
        [0xFFFFFFFF, 0, 0, 0, 0],
        [0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0x7FFFFFFF, 0],
        [0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0],
    ]:
        r = run_op("reserve", 5, f)
        assert r.returncode == 0
        assert list(struct.unpack("<5I", r.stdout)) == reserve_oracle(f)
        passed += 1

    # 5. Negative fail-closed tests
    assert run_op("reserve", 4, [0, 0, 0, 0, 0]).returncode == 3  # wrong extent
    passed += 1
    assert run_op("prefix", 129, ones).returncode == 3  # n > 128
    passed += 1
    assert run_op("release", 128, ones).returncode == 3  # slot >= 128
    passed += 1
    r_trunc = subprocess.run([ELF, "--op", "reserve"], input=b"\x05" * 10,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False)
    assert r_trunc.returncode == 2  # truncated input
    passed += 1
    r_bad = subprocess.run([ELF, "--op", "bad"], input=b"",
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False)
    assert r_bad.returncode == 2  # unknown op
    passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
