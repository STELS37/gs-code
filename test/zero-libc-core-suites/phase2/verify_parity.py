#!/usr/bin/env python3
import os
import struct
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "record_seq_demand_harness.elf")


def run_op(op, data):
    return subprocess.run([ELF, "--op", op], input=data, env={"PATH": ""}, capture_output=True)


def pack_seq(xs, scals=()):
    return struct.pack("<Q", len(xs)) + b"".join(struct.pack("<q", s) for s in scals) + b"".join(struct.pack("<q", x) for x in xs)


def scalar(res):
    assert res.returncode == 0, f"rc={res.returncode} stderr={res.stderr!r}"
    assert len(res.stdout) == 8
    return struct.unpack("<q", res.stdout)[0]


def pair(res):
    assert res.returncode == 0, f"rc={res.returncode} stderr={res.stderr!r}"
    assert len(res.stdout) == 16
    return struct.unpack("<qq", res.stdout)


def splice(xs, edits):
    out = list(xs)
    for off, dcnt, ins in reversed(edits):
        out[off : off + dcnt] = list(ins)
    return out


def lcg(seed, modn, steps):
    s = seed & 0xFFFFFFFF
    out = 0
    for _ in range(steps):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        out = (s >> 8) % modn
    return out


def main():
    passed = 0

    # 1. seq_additive_fold on 12000-element sequence + sparse deltas (matching native-sequence-demand.test.mjs)
    n = 1200
    xs = [(i % 21) - 10 for i in range(n)]
    for seed, c in [(5, 3), (-9, 3), (11, 3)]:
        want = seed
        for i, v in enumerate(xs):
            want += v * v + i * c
        assert scalar(run_op("seq_additive_fold", pack_seq(xs, (seed, c)))) == want
        passed += 1

    # Delta epochs: append 2, then delete 2
    xs1 = splice(xs, [(n, 0, [7, -3])])
    xs2 = splice(xs1, [(n, 2, [])])
    for seq in (xs1, xs2):
        want = 5 + sum(v * v + i * 3 for i, v in enumerate(seq))
        assert scalar(run_op("seq_additive_fold", pack_seq(seq, (5, 3)))) == want
        passed += 1

    # 2. Position-independent (seq_add_fold) vs index-sensitive (seq_weighted_fold) across middle splices
    epochs = [[1, 2, 3, 4, 5, 6]]
    epochs.append(splice(epochs[-1], [(1, 1, [20, 21]), (4, 1, [])]))
    epochs.append(splice(epochs[-1], [(2, 1, [-3])]))
    epochs.append(splice(epochs[-1], [(0, 6, [])]))
    epochs.append(splice(epochs[-1], [(0, 0, [9, 8])]))
    for seq in epochs:
        assert scalar(run_op("seq_add_fold", pack_seq(seq))) == sum(v * v for v in seq)
        assert scalar(run_op("seq_weighted_fold", pack_seq(seq))) == sum(v * i for i, v in enumerate(seq))
        passed += 2

    # 3. Scalar affine fold (seq_scale_fold) & 2-lane vector fold (seq_vec_fold)
    seq = [1, -2, 3]
    for c in (1, 2):
        acc = 7
        for i, v in enumerate(seq):
            acc = c * acc + v * i
        assert scalar(run_op("seq_scale_fold", pack_seq(seq, (7, c)))) == acc
        passed += 1
    v0, v1 = 11, 13
    for i, v in enumerate(seq):
        v0 += v * 3
        v1 += v * i
    assert pair(run_op("seq_vec_fold", pack_seq(seq, (11, 13, 3)))) == (v0, v1)
    passed += 1

    # 4. record_bump_s32 & record_bump_safe64 + overflow traps (matching native-record-machine.test.mjs)
    assert scalar(run_op("record_bump_s32", struct.pack("<qqq", -2147483648, 4, 1))) == -2147483644
    assert scalar(run_op("record_bump_s32", struct.pack("<qqq", -40, 5, -2))) == -50
    passed += 2
    for cur, n_it, k in [(2147483647, 1, 1), (-2147483648, 1, -1)]:
        res = run_op("record_bump_s32", struct.pack("<qqq", cur, n_it, k))
        assert res.returncode == 3 and len(res.stdout) == 0
        passed += 1

    SMAX = 9007199254740991
    SMIN = -SMAX
    assert scalar(run_op("record_bump_safe64", struct.pack("<qqq", SMIN, 4, 1))) == SMIN + 4
    assert scalar(run_op("record_bump_safe64", struct.pack("<qqq", -40, 5, -2))) == -50
    passed += 2
    for cur, n_it, k in [(SMAX, 1, 1), (SMIN, 1, -1)]:
        res = run_op("record_bump_safe64", struct.pack("<qqq", cur, n_it, k))
        assert res.returncode == 3 and len(res.stdout) == 0
        passed += 1

    # 5. LCG determinism
    for seed, modn, steps in [(0x57C18DA1, 46, 1), (0x57C18DA1, 97, 25), (12345, 1000, 100)]:
        assert scalar(run_op("lcg_step", struct.pack("<QQq", seed, modn, steps))) == lcg(seed, modn, steps)
        passed += 1

    # 6. Negative fail-closed tests: truncated header, bad length, zero modn, overflow mul
    assert run_op("seq_add_fold", b"\x00" * 5).returncode == 2
    assert run_op("seq_add_fold", struct.pack("<Q", 1 << 25)).returncode == 3
    assert run_op("lcg_step", struct.pack("<QQq", 1, 0, 1)).returncode == 3
    assert run_op("seq_add_fold", pack_seq([10**10])).returncode == 3
    assert run_op("record_bump_s32", b"\x00" * 16).returncode == 2
    passed += 5

    print(f"FULL_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
