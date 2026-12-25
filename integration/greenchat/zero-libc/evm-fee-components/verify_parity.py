#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gc_evm_fee_components.elf")


def encode_frame(out_words, inp_words):
    buf = struct.pack("<IIII", out_words, 0, len(inp_words), 0)
    for w in inp_words:
        buf += struct.pack("<I", w & 0xFFFFFFFF)
    return buf


def ref_model_code(chain_id):
    if chain_id in (10, 8453, 42220):
        return 2
    if chain_id in (1, 56, 137, 42161, 43114):
        return 1
    return 0


def ref_buf125(raw):
    r = min(raw, 1_000_000_000_000_000)
    target = min(r * 5 + 3, 10_000_000_000_000_000)
    acc = 0
    for i in range(31):
        cand = acc + (1 << (30 - i))
        if cand <= 2_147_483_647 and cand * 4 <= target:
            acc = cand
    return acc


def ref_hi32(n):
    nv = min(n, 4_500_000_000_000_000_000)
    acc = 0
    for i in range(31):
        cand = acc + (1 << (30 - i))
        if cand <= 2_147_483_647 and cand * 4_294_967_296 <= nv:
            acc = cand
    return acc


def ref_eval(out_words, inp_words):
    chain_id = inp_words[0] if len(inp_words) > 0 else 0
    raw_gl = inp_words[1] if len(inp_words) > 1 else 0
    raw_gp = inp_words[2] if len(inp_words) > 2 else 0
    raw_l1_in = inp_words[3] if len(inp_words) > 3 else 0
    raw_op_in = inp_words[4] if len(inp_words) > 4 else 0

    gl = raw_gl if raw_gl <= 2_000_000_000 else 0
    gp = raw_gp if raw_gp <= 2_000_000_000 else 0
    model = ref_model_code(chain_id)

    exec_u = gl * gp
    l1_u = ref_buf125(raw_l1_in) if model == 2 else 0
    op_u = ref_buf125(raw_op_in) if model == 2 else 0
    total_u = exec_u + l1_u + op_u

    exec_hi = ref_hi32(exec_u)
    l1_hi = ref_hi32(l1_u)
    op_hi = ref_hi32(op_u)
    tot_hi = ref_hi32(total_u)

    out = [0] * out_words
    out[0] = 1 if (model > 0 and gl > 0 and gp > 0) else 0
    out[1] = model
    out[2] = exec_u - exec_hi * 4_294_967_296
    out[3] = exec_hi
    out[4] = l1_u - l1_hi * 4_294_967_296
    out[5] = l1_hi
    out[6] = op_u - op_hi * 4_294_967_296
    out[7] = op_hi
    out[8] = total_u - tot_hi * 4_294_967_296
    out[9] = tot_hi
    return b"".join(struct.pack("<I", w) for w in out)


def run_elf(payload):
    return subprocess.run(
        [ELF],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=5,
    )


def main():
    cases = [
        (12, [1, 21000, 30_000_000_000 % 2**32, 0, 0]),
        (12, [1, 21000, 2_000_000_000, 999, 888]),
        (12, [56, 200_000, 1_000_000_000, 12345, 67890]),
        (12, [137, 1_500_000, 500_000_000, 0, 0]),
        (12, [42161, 2_000_000_000, 2_000_000_000, 0, 0]),
        (12, [43114, 100_000, 25_000_000, 0, 0]),
        (12, [10, 21000, 100_000, 1000, 2000]),
        (12, [8453, 150_000, 2_000_000, 1_717_986_917, 1_000_000]),
        (12, [42220, 500_000, 5_000_000, 1_717_986_918, 0xFFFFFFFF]),
        (12, [999999, 21000, 100, 500, 600]),
        (12, [1, 0, 100, 0, 0]),
        (12, [1, 21000, 0, 0, 0]),
        (12, [1, 2_000_000_001, 100, 0, 0]),
        (12, [1, 21000, 2_000_000_001, 0, 0]),
        (10, [10, 21000, 100, 1, 2]),
        (12, []),
        (12, [10, 21000]),
        (16, [8453, 300_000, 500_000, 777, 888, 999]),
    ]

    passed = 0
    for out_words, inp_words in cases:
        payload = encode_frame(out_words, inp_words)
        proc = run_elf(payload)
        expected = ref_eval(out_words, inp_words)
        if proc.returncode != 0 or proc.stdout != expected:
            print(f"FAIL case out={out_words} inp={inp_words} rc={proc.returncode}")
            print(f"  got: {proc.stdout.hex()}")
            print(f"  exp: {expected.hex()}")
            sys.exit(1)
        passed += 1

    # Negative fail-closed tests
    neg_cases = [
        ("empty_stdin", b""),
        ("short_header", b"\x0c\x00\x00\x00"),
        ("reserved_r1_nonzero", struct.pack("<IIII", 12, 1, 0, 0)),
        ("reserved_r3_nonzero", struct.pack("<IIII", 12, 0, 0, 1)),
        ("out_words_lt_10", struct.pack("<IIII", 9, 0, 0, 0)),
        ("out_words_gt_max", struct.pack("<IIII", 1025, 0, 0, 0)),
        ("inp_words_gt_max", struct.pack("<IIII", 12, 0, 1025, 0)),
        ("short_payload", struct.pack("<IIII", 12, 0, 5, 0) + b"\x01\x00\x00\x00"),
        ("trailing_garbage", encode_frame(12, [1, 21000, 100, 0, 0]) + b"\x00"),
    ]
    neg_passed = 0
    for name, payload in neg_cases:
        proc = run_elf(payload)
        if proc.returncode == 0 or proc.stdout != b"":
            print(f"FAIL neg={name} rc={proc.returncode} stdout={proc.stdout.hex()}")
            sys.exit(1)
        neg_passed += 1

    # Ensure zero .js / .mjs / .mcpbackup files in this dir
    bad = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    if bad:
        print(f"FAIL forbidden files present: {bad}")
        sys.exit(1)

    print(f"PARITY_OK={passed}/{len(cases)} NEG_FAIL_CLOSED_OK={neg_passed}/{len(neg_cases)} FORBIDDEN_FILES=0")


if __name__ == "__main__":
    main()
