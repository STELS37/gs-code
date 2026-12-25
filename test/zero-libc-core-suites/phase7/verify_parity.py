#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for tensor_gguf_core_harness.elf."""
import math
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tensor_gguf_core_harness.elf")


def run_op(op: str, payload: bytes) -> subprocess.CompletedProcess:
    return subprocess.run(
        [ELF, "--op", op],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )


def f32(x: float) -> float:
    return struct.unpack("<f", struct.pack("<f", x))[0]


def main() -> int:
    passed = 0

    # 1. align32
    for n in [0, 1, 15, 31, 32, 33, 63, 64, 1025]:
        r = run_op("align32", struct.pack("<Q", n))
        assert r.returncode == 0
        got = struct.unpack("<Q", r.stdout)[0]
        exp = ((n + 31) // 32) * 32
        assert got == exp
        passed += 1

    # 2. f16 -> f32 bit-exact (including subnormal, -0, +inf, -inf)
    f16_cases = [
        (0x3C00, 1.0),
        (0xC000, -2.0),
        (0x3000, 0.125),
        (0x3800, 0.5),
        (0x3400, 0.25),
        (0x0000, 0.0),
        (0x8000, -0.0),
        (0x0001, 2.0 ** -24),
        (0x7C00, float("inf")),
        (0xFC00, float("-inf")),
    ]
    r = run_op("f16", struct.pack("<" + "H" * len(f16_cases), *[u for u, _ in f16_cases]))
    assert r.returncode == 0
    got_bits = list(struct.unpack("<" + "I" * len(f16_cases), r.stdout))
    exp_bits = [struct.unpack("<I", struct.pack("<f", v))[0] for _, v in f16_cases]
    assert got_bits == exp_bits, f"f16 mismatch: {got_bits} vs {exp_bits}"
    passed += 1

    # 3. bf16 -> f32 bit-exact
    bf16_cases = [(0x3F80, 1.0), (0xC000, -2.0), (0x3E00, 0.125)]
    r = run_op("bf16", struct.pack("<" + "H" * len(bf16_cases), *[u for u, _ in bf16_cases]))
    assert r.returncode == 0
    got_bits = list(struct.unpack("<" + "I" * len(bf16_cases), r.stdout))
    exp_bits = [struct.unpack("<I", struct.pack("<f", v))[0] for _, v in bf16_cases]
    assert got_bits == exp_bits
    passed += 1

    # 4. q8_0 fixture matching test/native-tensor-gguf.test.mjs
    blk_q8 = bytearray(34)
    struct.pack_into("<H", blk_q8, 0, 0x3800)  # 0.5
    exp_q8 = []
    for j in range(32):
        q = j - 16
        struct.pack_into("<b", blk_q8, 2 + j, q)
        exp_q8.append(f32(0.5 * q))
    r = run_op("q8_0", bytes(blk_q8))
    assert r.returncode == 0
    assert list(struct.unpack("<32f", r.stdout)) == exp_q8
    passed += 1

    # 5. iq4_nl fixture matching test/native-tensor-gguf.test.mjs
    table = [-127, -104, -83, -65, -49, -35, -22, -10, 1, 13, 25, 38, 53, 69, 89, 113]
    blk_iq4 = bytearray(18)
    struct.pack_into("<H", blk_iq4, 0, 0x3400)  # 0.25
    exp_iq4 = [0.0] * 32
    for j in range(16):
        blk_iq4[2 + j] = j | ((15 - j) << 4)
        exp_iq4[j] = f32(table[j] * 0.25)
        exp_iq4[j + 16] = f32(table[15 - j] * 0.25)
    r = run_op("iq4_nl", bytes(blk_iq4))
    assert r.returncode == 0
    assert list(struct.unpack("<32f", r.stdout)) == exp_iq4
    passed += 1

    # 6. q4_k fixture matching test/native-tensor-gguf.test.mjs
    sc = [17, 32, 63, 1, 49, 35, 21, 7]
    mn = [4, 5, 6, 7, 22, 39, 56, 9]
    blk_q4 = bytearray(144)
    struct.pack_into("<HH", blk_q4, 0, 0x3800, 0x3400)  # d=0.5, dmin=0.25
    for j in range(4):
        blk_q4[4 + j] = sc[j] | ((sc[j + 4] >> 4) << 6)
        blk_q4[8 + j] = mn[j] | ((mn[j + 4] >> 4) << 6)
        blk_q4[12 + j] = (sc[j + 4] & 15) | ((mn[j + 4] & 15) << 4)
    exp_q4 = []
    for g in range(8):
        for j in range(32):
            q = (g + j) % 16
            blk_q4[16 + (g // 2) * 32 + j] |= q << ((g % 2) * 4)
            exp_q4.append(f32(0.5 * sc[g] * q - 0.25 * mn[g]))
    r = run_op("q4_k", bytes(blk_q4))
    assert r.returncode == 0
    got_q4 = list(struct.unpack("<256f", r.stdout))
    assert got_q4 == exp_q4
    passed += 1

    # 7. Negative fail-closed tests
    assert run_op("align32", struct.pack("<Q", 0xFFFFFFFFFFFFFFE1)).returncode == 3  # overflow
    passed += 1
    assert run_op("q8_0", b"\x00" * 10).returncode == 2  # truncated block
    passed += 1
    assert run_op("iq4_nl", b"\x00" * 17).returncode == 2
    passed += 1
    assert run_op("q4_k", b"\x00" * 100).returncode == 2
    passed += 1
    assert run_op("f16", b"\x00").returncode == 2  # odd byte count
    passed += 1
    assert run_op("no_such_op", b"").returncode == 2
    passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
