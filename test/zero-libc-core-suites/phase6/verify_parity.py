#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for raster_algebra_core_harness.elf."""
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raster_algebra_core_harness.elf")


def run_op(op: str, *vals: int) -> subprocess.CompletedProcess:
    payload = struct.pack("<" + "q" * len(vals), *vals)
    return subprocess.run(
        [ELF, "--op", op],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )


def main() -> int:
    passed = 0

    # 1. over(s, d, a) — corner & mid grid matching test/native-raster.test.mjs
    for a in [0, 1, 64, 127, 128, 254, 255]:
        for s in [0, 1, 127, 255]:
            for d in [0, 64, 255]:
                r = run_op("over", s, d, a)
                assert r.returncode == 0
                got = struct.unpack("<q", r.stdout)[0]
                exp = s * a + d * (255 - a)
                assert got == exp and 0 <= got <= 65025
    passed += 1

    # 2. blend_u8(s, d, a)
    for s, d, a in [(255, 0, 128), (0, 255, 128), (100, 200, 64), (255, 255, 255), (0, 0, 0)]:
        r = run_op("blend_u8", s, d, a)
        assert r.returncode == 0
        got = struct.unpack("<q", r.stdout)[0]
        exp = (s * a + d * (255 - a) + 127) // 255
        assert got == exp
        passed += 1

    # 3. gradient_t(x, y, x0, y0, x1, y1)
    for args in [
        (0, 0, 0, 0, 256, 0),
        (128, 0, 0, 0, 256, 0),
        (256, 0, 0, 0, 256, 0),
        (-50, 0, 0, 0, 256, 0),
        (500, 0, 0, 0, 256, 0),
        (10, 10, 10, 10, 10, 10),  # zero-length gradient -> 0
        (300, 400, 0, 0, 1000, 1000),
    ]:
        x, y, x0, y0, x1, y1 = args
        dx, dy = x1 - x0, y1 - y0
        d = dx * dx + dy * dy
        n = (x - x0) * dx + (y - y0) * dy
        exp = 0 if (d == 0 or n <= 0) else (255 if n >= d else (n * 255 + d // 2) // d)
        r = run_op("gradient_t", *args)
        assert r.returncode == 0
        assert struct.unpack("<q", r.stdout)[0] == exp
        passed += 1

    # 4. rect_covered
    for x, y, a, b, d, e, exp in [
        (0, 0, 0, 0, 2, 2, 1),
        (1, 1, 0, 0, 2, 2, 1),
        (2, 1, 0, 0, 2, 2, 0),
        (-1, 0, 0, 0, 2, 2, 0),
    ]:
        r = run_op("rect_covered", x, y, a, b, d, e)
        assert r.returncode == 0
        assert struct.unpack("<q", r.stdout)[0] == exp
        passed += 1

    # 5. ellipse_covered
    for x, y, a, b, d, e, exp in [
        (2, 2, 0, 0, 4, 4, 1),
        (0, 2, 0, 0, 4, 4, 1),
        (0, 0, 0, 0, 4, 4, 0),
        (2, 2, 4, 0, 2, 4, 0),  # degenerate width
    ]:
        r = run_op("ellipse_covered", x, y, a, b, d, e)
        assert r.returncode == 0
        assert struct.unpack("<q", r.stdout)[0] == exp
        passed += 1

    # 6. resolve_4x
    for sr, sg, sb, sa, exp in [
        (0, 0, 0, 0, (0, 0, 0, 0)),
        (1020, 0, 0, 1020, (255, 0, 0, 255)),
        (255, 0, 0, 255, (255, 0, 0, 64)),
        (510, 0, 0, 510, (255, 0, 0, 128)),
    ]:
        r = run_op("resolve_4x", sr, sg, sb, sa)
        assert r.returncode == 0
        assert struct.unpack("<4q", r.stdout) == exp
        passed += 1

    # 7. Negative fail-closed tests
    assert run_op("over", 256, 0, 0).returncode == 3
    passed += 1
    assert run_op("over", -1, 0, 0).returncode == 3
    passed += 1
    assert run_op("blend_u8", 0, 0, 300).returncode == 3
    passed += 1
    assert run_op("resolve_4x", 0, 0, 0, 1021).returncode == 3
    passed += 1
    assert run_op("over", 1, 2).returncode == 2  # truncated
    passed += 1
    assert run_op("bad_op").returncode == 2
    passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
