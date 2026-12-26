#!/usr/bin/env python3
"""Regression test for GS-MASTER-FRAME-ABI-SIGNED-I64-RC3-FIX.

Verifies:
1. Default zero-libc Frame-ABI v1 ELF64 (`fn add2(a: int, b: int) -> int = a + b;`)
   rebuilds deterministically (2/2) and enforces the default unsigned u32
   [0, 4294967295] scalar input domain (exiting with rc=3 and empty stdout on
   negative values and values > UINT32_MAX).
2. An isolated signed-i64 proto copy (patching only the 17-byte unsigned u32
   upper-bound guard in `src/selfhost/record-instruction-atlas.gs:58` to NOPs,
   leaving live `gs_driver_p3.elf` and arena/seccomp guards untouched) rebuilds
   deterministically (2/2) and computes exact 64-bit two's complement results on
   0, -1, -5, INT64_MAX, INT64_MIN, and add2(-5, 3) == -2.
"""

import hashlib
import os
import struct
import subprocess
import sys
import tempfile

INT64_MAX = (1 << 63) - 1
INT64_MIN = -(1 << 63)
UINT32_MAX = (1 << 32) - 1

# Exact 17-byte guard emitted by src/selfhost/record-instruction-atlas.gs:58:
#   mov eax, 0xffffffff; cmp [rbp-8], rax; ja +21; cmp [rbp-16], rax; ja +15
U32_SCALAR2_GUARD = bytes([
    0xB8, 0xFF, 0xFF, 0xFF, 0xFF,
    0x48, 0x39, 0x45, 0xF8,
    0x77, 0x15,
    0x48, 0x39, 0x45, 0xF0,
    0x77, 0x0F,
])


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def run_add2(elf_path: str, a: int, b: int):
    r = subprocess.run(
        [elf_path],
        input=struct.pack("<qq", a, b),
        capture_output=True,
        check=False,
    )
    val = struct.unpack("<q", r.stdout)[0] if len(r.stdout) == 8 else None
    return r.returncode, val, r.stdout


def main() -> int:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    drv = os.path.join(root, "selfhost-pure-gs", "bin", "gs_driver_p3.elf")
    if not os.path.isfile(drv):
        print(f"FAIL: missing {drv}", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory(prefix="gs-frame-abi-i64-proto-") as td:
        src = os.path.join(td, "add2.gs")
        elf1 = os.path.join(td, "add2_1.elf")
        elf2 = os.path.join(td, "add2_2.elf")
        with open(src, "w", encoding="utf-8") as f:
            f.write("fn add2(a: int, b: int) -> int = a + b;\n")

        cmd_base = [
            drv, "--det-compile", src,
        ]
        cmd_tail = [
            "--ordinal", "-1", "--regions", "0", "--scalars", "2",
            "--bool-mask", "0", "--scalar-result",
        ]
        for out_elf in (elf1, elf2):
            c = subprocess.run(cmd_base + [out_elf] + cmd_tail, capture_output=True, text=True)
            if c.returncode != 0:
                print(f"FAIL: compile failed rc={c.returncode}: {c.stderr}", file=sys.stderr)
                return 1

        b1 = open(elf1, "rb").read()
        b2 = open(elf2, "rb").read()
        assert b1 == b2, "default Frame-ABI v1 rebuild is not deterministic"
        assert b1.count(U32_SCALAR2_GUARD) == 1, "expected exact 1x U32_SCALAR2_GUARD in add2.elf"
        h_default = sha256_bytes(b1)

        # 1. Verify default non-negative u32 domain & fail-closed rc=3 behavior
        default_ok = [
            (0, 0, 0),
            (2, 3, 5),
            (0, UINT32_MAX, UINT32_MAX),
            (UINT32_MAX, 1, UINT32_MAX + 1),
            (UINT32_MAX, UINT32_MAX, 2 * UINT32_MAX),
        ]
        for a, b, exp in default_ok:
            rc, val, raw = run_add2(elf1, a, b)
            assert rc == 0 and val == exp, f"default add2({a},{b}) -> rc={rc} val={val} raw={raw!r}"

        default_reject = [
            (-1, 0),
            (0, -1),
            (-5, 3),
            (0, UINT32_MAX + 1),
            (INT64_MAX, 0),
            (INT64_MIN, 0),
        ]
        for a, b in default_reject:
            rc, val, raw = run_add2(elf1, a, b)
            assert rc == 3 and raw == b"", f"expected rc=3 empty stdout for add2({a},{b}), got rc={rc} raw={raw!r}"

        # 2. Isolated signed-i64 proto (NOP only the 17-byte u32 upper-bound check)
        nop = b"\x90" * len(U32_SCALAR2_GUARD)
        p1_bytes = b1.replace(U32_SCALAR2_GUARD, nop, 1)
        p2_bytes = b2.replace(U32_SCALAR2_GUARD, nop, 1)
        assert p1_bytes == p2_bytes and len(p1_bytes) == len(b1)
        p_elf = os.path.join(td, "add2_signed_i64_proto.elf")
        with open(p_elf, "wb") as f:
            f.write(p1_bytes)
        os.chmod(p_elf, 0o755)
        h_proto = sha256_bytes(p1_bytes)

        signed_cases = [
            (0, 0, 0),
            (-1, 0, -1),
            (0, -1, -1),
            (-5, 3, -2),
            (-5, -3, -8),
            (INT64_MAX, 0, INT64_MAX),
            (INT64_MIN, 0, INT64_MIN),
            (INT64_MAX, -1, INT64_MAX - 1),
            (INT64_MIN, 1, INT64_MIN + 1),
            (UINT32_MAX, 1, UINT32_MAX + 1),
        ]
        for a, b, exp in signed_cases:
            rc, val, raw = run_add2(p_elf, a, b)
            assert rc == 0 and val == exp, f"proto add2({a},{b}) -> rc={rc} val={val} exp={exp}"

        print(
            f"PASS: GS-MASTER-FRAME-ABI-SIGNED-I64-RC3-FIX "
            f"default_det=2/2 proto_det=2/2 "
            f"default_ok={len(default_ok)}/{len(default_ok)} "
            f"default_rc3={len(default_reject)}/{len(default_reject)} "
            f"signed_i64={len(signed_cases)}/{len(signed_cases)} "
            f"bytes={len(b1)} default_sha={h_default[:16]} proto_sha={h_proto[:16]}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
