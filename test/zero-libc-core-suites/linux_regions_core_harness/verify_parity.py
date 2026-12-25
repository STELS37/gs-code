#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "linux_regions_core_harness.elf")


def pack_payload(kind, val):
    if isinstance(val, str):
        assert kind == "u16"
        return val.encode("utf-16le", errors="surrogatepass")
    if kind == "u8":
        return struct.pack(f"<{len(val)}B", *val)
    if kind == "u16":
        return struct.pack(f"<{len(val)}H", *val)
    if kind == "u32":
        return struct.pack(f"<{len(val)}I", *val)
    if kind == "s32":
        return struct.pack(f"<{len(val)}i", *val)
    raise ValueError(kind)


def pack_input(kind, regions, scalars=()):
    widths = {"u8": 1, "u16": 2, "u32": 4, "s32": 4}
    payloads = [pack_payload(kind, r) for r in regions]
    hdr = b"".join(struct.pack("<Q", len(p) // widths[kind]) for p in payloads)
    hdr += b"".join(struct.pack("<q", s) for s in scalars)
    return hdr + b"".join(payloads)


def run_op(op, data):
    return subprocess.run(
        [ELF, "--op", op],
        input=data,
        env={"PATH": ""},
        capture_output=True,
    )


def scalar(res):
    assert res.returncode == 0, f"rc={res.returncode} stderr={res.stderr!r}"
    assert len(res.stdout) == 8, f"len={len(res.stdout)}"
    return struct.unpack("<q", res.stdout)[0]


def mulberry32(seed, steps):
    a = seed & 0xFFFFFFFF
    out = 0
    for _ in range(steps):
        a = (a + 0x6D2B79F5) & 0xFFFFFFFF
        x = ((a ^ (a >> 15)) * (1 | a)) & 0xFFFFFFFF
        x = (x + (((x ^ (x >> 7)) * (61 | x)) & 0xFFFFFFFF)) ^ x
        x &= 0xFFFFFFFF
        out = (x ^ (x >> 14)) & 0xFFFFFFFF
    return out


def main():
    passed = 0

    # 1. text_eq / text_neq incl lone surrogates, emoji, 4097-char string
    texts = ["", "a", "b", "aa", "\u0000", "\ud800", "\udfff", "\uffff", "😀", "a\u0000", "a\ud800", "中" * 4097]
    for x in texts:
        for y in (texts if len(x) < 10 else ["", "中" * 4097, "中" * 4096]):
            r = scalar(run_op("text_eq", pack_input("u16", [x, y])))
            assert r == (1 if x == y else 0), (x[:8], y[:8], r)
            passed += 1
    for x, y in [("", "a"), ("a", "a"), ("a", "ab"), ("\ud800", "\udfff")]:
        r = scalar(run_op("text_neq", pack_input("u16", [x, y])))
        assert r == (1 if x != y else 0)
        passed += 1

    # 2. text_slice_eq
    for x, y in [("", ""), ("abc", "bc"), ("abc", "abc"), ("abc", "c"), ("\ud800x", "x")]:
        for i in [-2, -1, 0, 1, 2, 3, 4]:
            st = max(0, min(len(x), i))
            want = 1 if x[st:] == y else 0
            r = scalar(run_op("text_slice_eq", pack_input("u16", [x, y], [i])))
            assert r == want, (x, y, i, r, want)
            passed += 1

    # 3. text_at / text_len
    s = "A\0\ud800\ud83d\ude00\uffff\udc00"
    for i in range(-1, len(s) + 1):
        want = ord(s[i]) if 0 <= i < len(s) else -1
        assert scalar(run_op("text_at", pack_input("u16", [s], [i]))) == want
        passed += 1
    assert scalar(run_op("text_len", pack_input("u16", [s]))) == len(s)
    assert scalar(run_op("text_len", pack_input("u16", [""]))) == 0
    passed += 2

    # 4. dynamic record regions u8/u16/u32/s32 + empty + huge OOB
    for kind, vals in [
        ("u8", [0, 128, 255]),
        ("u16", [0, 32768, 65535]),
        ("u32", [0, 2147483648, 4294967295]),
        ("s32", [-2147483648, -1, 2147483647]),
    ]:
        for i in [-1, 0, 1, 2, 3, 9007199254740991]:
            want = vals[i] if 0 <= i < len(vals) else -17
            assert scalar(run_op(f"ints_get_{kind}", pack_input(kind, [vals], [i]))) == want
            passed += 1
        assert scalar(run_op(f"ints_get_{kind}", pack_input(kind, [[]], [0]))) == -17
        passed += 1

    # 5. ints_put_u16 domain & value guards
    res = run_op("ints_put_u16", pack_input("u16", [[7, 8, 9]], [1, 65535]))
    assert res.returncode == 0 and res.stdout == pack_payload("u16", [7, 65535, 9])
    passed += 1
    for i, v in [(1, 65536), (1, -1), (11, 1)]:
        res = run_op("ints_put_u16", pack_input("u16", [[7, 8]], [i, v]))
        assert res.returncode == 3 and len(res.stdout) == 0
        passed += 1
    # out-of-bounds index with in-domain v returns unchanged
    res = run_op("ints_put_u16", pack_input("u16", [[7, 8]], [-1, 65536]))
    assert res.returncode == 0 and res.stdout == pack_payload("u16", [7, 8])
    passed += 1

    # 6. ints_swap_s32 immutable old-state swap
    res = run_op("ints_swap_s32", pack_input("s32", [[9, 3]]))
    assert res.returncode == 0 and res.stdout == pack_payload("s32", [3, 9])
    passed += 1

    # 7. guarded_get_s32 + fail-closed rejections
    assert scalar(run_op("guarded_get_s32", pack_input("s32", [[12, 34]], [1, 1]))) == 34
    assert scalar(run_op("guarded_get_s32", pack_input("s32", [[12, 34]], [1, 0]))) == -1
    passed += 2
    for i, b in [(-1, 1), (2, 1), (0, 2), (0, -1), (101, 1)]:
        res = run_op("guarded_get_s32", pack_input("s32", [[12, 34]], [i, b]))
        assert res.returncode == 3 and len(res.stdout) == 0
        passed += 1
    for bad in [b"\x00" * 23, pack_input("s32", [[12, 34]], [0, 1])[:31]]:
        res = run_op("guarded_get_s32", bad)
        assert res.returncode == 2 and len(res.stdout) == 0
        passed += 1
    for bad_len in [1 << 32, 1 << 30]:
        res = run_op("guarded_get_s32", struct.pack("<QQQ", bad_len, 0, 0))
        assert res.returncode == 3 and len(res.stdout) == 0
        passed += 1

    # 8. graph_child CSR
    offsets, edges = [0, 3, 3, 5], [12, 13, 14, 21, 22]
    for node in range(-1, 5):
        for idx in range(-1, 5):
            if 0 <= node < len(offsets) - 1 and idx >= 0:
                s0, e0 = offsets[node], offsets[node + 1]
                want = edges[s0 + idx] if s0 + idx < e0 else -1
            else:
                want = -1
            assert scalar(run_op("graph_child", pack_input("s32", [offsets, edges], [node, idx]))) == want
            passed += 1

    # 9. mulberry32 exact parity
    for seed, steps in [(0, 1), (1, 10), (42, 100), (20261225, 50)]:
        assert scalar(run_op("mulberry32", pack_input("u8", [], [seed, steps]))) == mulberry32(seed, steps)
        passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
