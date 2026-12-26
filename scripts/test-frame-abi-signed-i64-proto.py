#!/usr/bin/env python3
"""Contract regression test for Frame-ABI v1 scalar domain & opt-in signed i64 proto.

Verifies (read-only against live `selfhost-pure-gs/bin/gs_driver_p3.elf`):
1. `src/selfhost/record-instruction-atlas.gs` still emits the exact 17-byte
   unsigned u32 upper-bound prologue guard (`U32_SCALAR2_GUARD`).
2. `ci/platform-capabilities.json` 2-context rule (`min_independent_contexts == 2`)
   across 2 independent contexts:
   - `games`: `fn game_hp_step(hp: int, dmg: int) -> int = hp - dmg;`
   - `servers_and_db`: `fn db_ledger_apply(balance: int, delta: int) -> int = balance + delta;`
3. Zero regression on default Frame-ABI v1 unsigned u32 domain (`[0, UINT32_MAX]`):
   - 2/2 deterministic rebuild per context
   - `rc=0` with exact 64-bit result on non-negative u32 inputs
   - `rc=3` with empty stdout on negative values and values > UINT32_MAX
4. Isolated opt-in signed i64 proto (NOPing only the 17-byte guard, leaving
   arena/overflow/seccomp guards and live `gs_driver_p3.elf` untouched):
   - 2/2 deterministic rebuild per context
   - Exact 64-bit two's complement results on `INT64_MIN`, `INT64_MAX`, `-1`, `0`,
     `UINT32_MAX`, `UINT32_MAX + 1`, and wraparound/overflow boundaries.
"""

import hashlib
import json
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
U32_SCALAR2_GUARD_DEC = ",".join(str(b) for b in U32_SCALAR2_GUARD)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def run_scalar2(elf_path: str, a: int, b: int):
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
    atlas_path = os.path.join(root, "src", "selfhost", "record-instruction-atlas.gs")
    caps_path = os.path.join(root, "ci", "platform-capabilities.json")

    for req in (drv, atlas_path, caps_path):
        if not os.path.isfile(req):
            print(f"FAIL: missing {req}", file=sys.stderr)
            return 1

    # Pin the exact decimal guard bytes in record-instruction-atlas.gs
    atlas_text = open(atlas_path, "r", encoding="utf-8").read()
    assert U32_SCALAR2_GUARD_DEC in atlas_text, (
        "U32_SCALAR2_GUARD bytes not found in src/selfhost/record-instruction-atlas.gs"
    )

    # Check 2-context rule in ci/platform-capabilities.json
    caps = json.load(open(caps_path, "r", encoding="utf-8"))
    min_ctx = caps["core_admission_rule"]["min_independent_contexts"]
    assert min_ctx == 2, f"expected min_independent_contexts==2, got {min_ctx}"
    matrix = caps["universality_matrix"]
    contexts = [
        {
            "name": "servers_and_db",
            "source": "fn db_ledger_apply(balance: int, delta: int) -> int = balance + delta;\n",
            "default_ok": [
                (0, 0, 0),
                (2, 3, 5),
                (0, UINT32_MAX, UINT32_MAX),
                (UINT32_MAX, 1, UINT32_MAX + 1),
                (UINT32_MAX, UINT32_MAX, 2 * UINT32_MAX),
            ],
            "signed_cases": [
                (0, 0, 0),
                (-1, 0, -1),
                (0, -1, -1),
                (-5, 3, -2),
                (-5, -3, -8),
                (UINT32_MAX, 1, UINT32_MAX + 1),
                (UINT32_MAX + 1, -1, UINT32_MAX),
                (INT64_MAX, 0, INT64_MAX),
                (INT64_MIN, 0, INT64_MIN),
                (INT64_MAX, -1, INT64_MAX - 1),
                (INT64_MIN, 1, INT64_MIN + 1),
                (INT64_MAX, 1, INT64_MIN),            # wraparound overflow
                (INT64_MIN, -1, INT64_MAX),           # wraparound underflow
                (INT64_MIN, INT64_MIN, 0),            # 64-bit wraparound
                (INT64_MAX, INT64_MAX, -2),           # 64-bit wraparound
            ],
        },
        {
            "name": "games",
            "source": "fn game_hp_step(hp: int, dmg: int) -> int = hp - dmg;\n",
            "default_ok": [
                (0, 0, 0),
                (100, 35, 65),
                (UINT32_MAX, 0, UINT32_MAX),
                (UINT32_MAX, UINT32_MAX, 0),
                (0, 1, -1),
            ],
            "signed_cases": [
                (0, 0, 0),
                (0, 1, -1),
                (-1, 0, -1),
                (10, 50, -40),                        # lethal overkill
                (10, -25, 35),                        # heal via negative dmg
                (UINT32_MAX, UINT32_MAX + 1, -1),
                (UINT32_MAX + 1, 1, UINT32_MAX),
                (INT64_MAX, 0, INT64_MAX),
                (INT64_MIN, 0, INT64_MIN),
                (INT64_MAX, 1, INT64_MAX - 1),
                (INT64_MIN, -1, INT64_MIN + 1),
                (INT64_MIN, 1, INT64_MAX),            # wraparound underflow
                (INT64_MAX, -1, INT64_MIN),           # wraparound overflow
                (0, INT64_MIN, INT64_MIN),            # -INT64_MIN wraps to INT64_MIN
                (-1, INT64_MAX, INT64_MIN),           # 64-bit wraparound
            ],
        },
    ]
    assert len(contexts) >= min_ctx
    for ctx in contexts:
        assert ctx["name"] in matrix, f"context {ctx['name']} missing in universality_matrix"

    default_reject = [
        (-1, 0),
        (0, -1),
        (-5, 3),
        (0, UINT32_MAX + 1),
        (INT64_MAX, 0),
        (INT64_MIN, 0),
    ]

    summaries = []
    with tempfile.TemporaryDirectory(prefix="gs-frame-abi-i64-optin-") as td:
        for ctx in contexts:
            cname = ctx["name"]
            src = os.path.join(td, f"{cname}.gs")
            elf1 = os.path.join(td, f"{cname}_1.elf")
            elf2 = os.path.join(td, f"{cname}_2.elf")
            with open(src, "w", encoding="utf-8") as f:
                f.write(ctx["source"])

            cmd_tail = [
                "--ordinal", "-1", "--regions", "0", "--scalars", "2",
                "--bool-mask", "0", "--scalar-result",
            ]
            for out_elf in (elf1, elf2):
                c = subprocess.run(
                    [drv, "--det-compile", src, out_elf] + cmd_tail,
                    capture_output=True,
                    text=True,
                )
                if c.returncode != 0:
                    print(f"FAIL: [{cname}] compile failed rc={c.returncode}: {c.stderr}", file=sys.stderr)
                    return 1

            b1 = open(elf1, "rb").read()
            b2 = open(elf2, "rb").read()
            assert b1 == b2, f"[{cname}] default Frame-ABI v1 rebuild is not deterministic"
            assert b1.count(U32_SCALAR2_GUARD) == 1, f"[{cname}] expected exact 1x U32_SCALAR2_GUARD"
            h_default = sha256_bytes(b1)

            for a, b, exp in ctx["default_ok"]:
                rc, val, raw = run_scalar2(elf1, a, b)
                assert rc == 0 and val == exp, (
                    f"[{cname}] default ({a},{b}) -> rc={rc} val={val} exp={exp} raw={raw!r}"
                )

            for a, b in default_reject:
                rc, val, raw = run_scalar2(elf1, a, b)
                assert rc == 3 and raw == b"", (
                    f"[{cname}] expected rc=3 empty stdout for ({a},{b}), got rc={rc} raw={raw!r}"
                )

            # Isolated signed-i64 proto (NOP only the 17-byte u32 upper-bound check)
            nop = b"\x90" * len(U32_SCALAR2_GUARD)
            p1_bytes = b1.replace(U32_SCALAR2_GUARD, nop, 1)
            p2_bytes = b2.replace(U32_SCALAR2_GUARD, nop, 1)
            assert p1_bytes == p2_bytes and len(p1_bytes) == len(b1)
            p_elf = os.path.join(td, f"{cname}_signed_i64_proto.elf")
            with open(p_elf, "wb") as f:
                f.write(p1_bytes)
            os.chmod(p_elf, 0o755)
            h_proto = sha256_bytes(p1_bytes)

            for a, b, exp in ctx["signed_cases"]:
                rc, val, raw = run_scalar2(p_elf, a, b)
                assert rc == 0 and val == exp, (
                    f"[{cname}] proto ({a},{b}) -> rc={rc} val={val} exp={exp}"
                )

            summaries.append(
                f"{cname}:det=2/2,pdet=2/2,"
                f"ok={len(ctx['default_ok'])}/{len(ctx['default_ok'])},"
                f"rc3={len(default_reject)}/{len(default_reject)},"
                f"i64={len(ctx['signed_cases'])}/{len(ctx['signed_cases'])},"
                f"bytes={len(b1)},dsha={h_default[:12]},psha={h_proto[:12]}"
            )

    print(
        f"PASS: GS-FRAME-ABI-SIGNED-I64-OPTIN-AND-CI "
        f"contexts={len(contexts)}/{min_ctx} atlas_guard=1 "
        + " ".join(summaries)
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
