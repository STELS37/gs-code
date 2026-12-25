#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for native_collection_opt_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_collection_opt_core_harness.elf")

CMD_RESET = 1
CMD_SET_X = 2
CMD_SET_Y = 3
CMD_PIPELINE_FUSED = 4
CMD_PIPELINE_MAT = 5
CMD_LENGTH_FUSED = 6
CMD_ELEMENT_FUSED = 7
CMD_ELEMENT_MAT = 8
CMD_GUARDED_SEED = 9

RC_OK = 0
RC_OOB = 1
RC_PRECOND_FAIL = 2
RC_BAD_OP = 3


def u64(v: int) -> int:
    return v & 0xFFFFFFFFFFFFFFFF


def split_i128(v: int):
    u = v & ((1 << 128) - 1)
    return u & 0xFFFFFFFFFFFFFFFF, (u >> 64) & 0xFFFFFFFFFFFFFFFF


def run_batch(frames):
    payload = b"".join(struct.pack("<QQQQ", c, u64(a0), u64(a1), u64(a2)) for c, a0, a1, a2 in frames)
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 32 * len(frames), f"len mismatch {len(p.stdout)} != {32 * len(frames)}"
    return [struct.unpack("<QQQQ", p.stdout[i * 32:(i + 1) * 32]) for i in range(len(frames))]


def py_full(xs, ys):
    a = [2 * v + i for i, v in enumerate(xs)]
    b = [3 * v + i for i, v in enumerate(ys)]
    return [v - g * 3 for g, v in enumerate(a + b)]


def py_pipeline(xs, ys):
    acc = 7
    for g, v in enumerate(py_full(xs, ys)):
        acc = acc + v * 5 + g
    return acc


def main():
    samples = [[], [0], [1, 2], [-7, 3, 1000000000000]]
    passed = 0
    for xs in samples:
        for ys in samples:
            frames = [(CMD_RESET, 0, 0, 0)]
            for i, v in enumerate(xs):
                frames.append((CMD_SET_X, i, v, 0))
            for i, v in enumerate(ys):
                frames.append((CMD_SET_Y, i, v, 0))
            frames.append((CMD_PIPELINE_FUSED, len(xs), len(ys), 0))
            frames.append((CMD_PIPELINE_MAT, len(xs), len(ys), 0))
            frames.append((CMD_LENGTH_FUSED, len(xs), len(ys), 0))
            for idx in (-1, 0, 1, 2, 5):
                frames.append((CMD_ELEMENT_FUSED, len(xs), len(ys), idx))
                frames.append((CMD_ELEMENT_MAT, len(xs), len(ys), idx))
            out = run_batch(frames)
            base = 1 + len(xs) + len(ys)
            exp_p = (RC_OK, *split_i128(py_pipeline(xs, ys)), 0)
            assert out[base] == exp_p and out[base + 1] == exp_p, (xs, ys, out[base], out[base + 1], exp_p)
            assert out[base + 2] == (RC_OK, len(xs) + len(ys), 0, 0)
            full = py_full(xs, ys)
            for k, idx in enumerate((-1, 0, 1, 2, 5)):
                val = full[idx] if 0 <= idx < len(full) else -99
                exp_e = (RC_OK, *split_i128(val), 0)
                ef = out[base + 3 + 2 * k]
                em = out[base + 4 + 2 * k]
                assert ef == exp_e and em == exp_e, (xs, ys, idx, ef, em, exp_e)
            passed += 1

    # Negative & protocol fail-closed checks
    neg = run_batch([
        (CMD_SET_X, 64, 1, 0),
        (CMD_PIPELINE_FUSED, 65, 0, 0),
        (CMD_GUARDED_SEED, 0, 0, 0),
        (CMD_GUARDED_SEED, -3, 0, 0),
        (CMD_GUARDED_SEED, 7, 0, 0),
        (99, 0, 0, 0),
    ])
    assert neg[0][0] == RC_OOB and neg[1][0] == RC_OOB
    assert neg[2][0] == RC_PRECOND_FAIL and neg[3][0] == RC_PRECOND_FAIL
    assert neg[4] == (RC_OK, 7, 0, 0) and neg[5][0] == RC_BAD_OP
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 7, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4
    passed += 9

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
