#!/usr/bin/env python3
import os
import struct
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "owned_sequence_core_harness.elf")


def run_op(op, data):
    return subprocess.run([ELF, "--op", op], input=data, env={"PATH": ""}, capture_output=True)


def pack_seq(xs, scals=()):
    return struct.pack("<Q", len(xs)) + b"".join(struct.pack("<q", s) for s in scals) + b"".join(struct.pack("<q", x) for x in xs)


def scalar(res):
    assert res.returncode == 0, f"rc={res.returncode} stderr={res.stderr!r}"
    assert len(res.stdout) == 8
    return struct.unpack("<q", res.stdout)[0]


def arr(res):
    assert res.returncode == 0, f"rc={res.returncode} stderr={res.stderr!r}"
    assert len(res.stdout) % 8 == 0
    return list(struct.unpack(f"<{len(res.stdout)//8}q", res.stdout))


def ref_pair_pass(xs, n, k):
    out = list(xs)
    for i in range(n):
        if 0 <= i < len(out):
            old = out[i]
            out[i] = old + k
            if i + 1 < len(out):
                out[i + 1] = old - k
    return out


def main():
    passed = 0

    # 1. pair_run (2 passes, n=512, len=513, k=-3) matching test/native-owned-sequence.test.mjs
    n = 512
    inp = [(i % 17) - 8 for i in range(n + 1)]
    want_1 = ref_pair_pass(inp, n, -3)
    want_2 = ref_pair_pass(want_1, n, -3)
    assert arr(run_op("pair_stage", pack_seq(inp, (n, -3)))) == want_1
    assert arr(run_op("pair_run", pack_seq(inp, (n, -3)))) == want_2
    passed += 2

    # 2. wide-dependent (n=2048, len=2049, base=2^45, k=-3) matching benchmark-native-owned-sequence.mjs
    n2 = 2048
    base = 1 << 45
    inp2 = [base + (i % 17) - 8 for i in range(n2 + 1)]
    assert arr(run_op("pair_stage", pack_seq(inp2, (n2, -3)))) == ref_pair_pass(inp2, n2, -3)
    passed += 1

    # 3. select_format table matching test/native-owned-sequence.test.mjs lines 46-50
    SMAX = 9007199254740991
    fmt_cases = [
        (-2147483648, 4, 1, 0),    # s32
        (2147483647, 4, 1, 2),     # safe64
        (4294967295, 4, -1, 1),    # u32
        (4294967295, 4, 1, 2),     # safe64
        (-2147483648, 4, -1, 2),   # safe64
        (-SMAX + 10, 4, -1, 2),    # safe64
        (SMAX, 4, 1, 3),           # fallback
        (SMAX + 1, 4, 1, 3),       # fallback
    ]
    for val, cnt, k, want in fmt_cases:
        assert scalar(run_op("select_format", struct.pack("<qqq", val, cnt, k))) == want
        passed += 1

    # 4. Scalar demand consumers (report, old, read, positive, both) over n=512, k=3
    exp = ref_pair_pass(inp, n, 3)
    assert scalar(run_op("demand_report", pack_seq(inp, (n, 3)))) == exp[0] + exp[1] + exp[n]
    assert scalar(run_op("demand_old", pack_seq(inp, (n, 3)))) == exp[0] + exp[1] + inp[0]
    passed += 2
    for j in [-1, 0, 1, n, n + 1]:
        want_r = exp[j] if 0 <= j < len(exp) else -77
        assert scalar(run_op("demand_read", pack_seq(inp, (n, 3, j)))) == want_r
        want_p = 1 if (0 <= j < len(exp) and exp[j] > 0) else 0
        assert scalar(run_op("demand_positive", pack_seq(inp, (n, 3, j)))) == want_p
        passed += 2
    for b in (0, 1):
        want_b = (exp[0] + exp[1]) if b else exp[n]
        assert scalar(run_op("demand_both", pack_seq(inp, (n, 3, b)))) == want_b
        passed += 1

    # 5. Negative fail-closed tests
    assert run_op("pair_stage", b"\x00" * 10).returncode == 2
    assert run_op("pair_stage", pack_seq(inp, (-1, 3))).returncode == 3
    assert run_op("pair_stage", struct.pack("<QQQ", 1 << 20, 0, 0)).returncode == 3
    assert run_op("demand_both", pack_seq(inp, (n, 3, 2))).returncode == 3
    assert run_op("select_format", b"\x00" * 16).returncode == 2
    assert run_op("select_format", struct.pack("<qqq", 0, -1, 1)).returncode == 3
    passed += 6

    print(f"FULL_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
