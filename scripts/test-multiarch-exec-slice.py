#!/usr/bin/env python3
"""Deterministic (2/2) executable vertical-slice test for wasm32-mvp and aarch64-linux-elf64.

Proves real runtime execution on de3 without any new C files or external assemblers:
1. `wasm32-mvp` (66 B deterministic module, executed live via `node` WebAssembly API):
   - Exports `add2_i64(i64, i64) -> i64` and `sub2_i64(i64, i64) -> i64`
   - Verifies 7/7 exact two's complement 64-bit cases including INT64_MAX/INT64_MIN wraparound.
2. `aarch64-linux-elf64` (4,116 B zero-libc static ELF64, executed live via `qemu-aarch64`):
   - Emits real ARMv8-A A64 opcodes (`movz`, `add`/`sub`, `movz x8, #93`, `svc #0`)
   - Verifies exact exit codes: `19 + 23 == 42` and `100 - 37 == 63`.
3. Keeps `ci/platform-capabilities.json` strictly honest:
   - Both `wasm32-mvp` and `aarch64-linux-elf64` remain `emit_only` / `exec_verified=false`
     until the pure-GS compiler backend lowers arbitrary `.gs` programs to WASM32/AArch64
     (current blocker: `scripts/gs-target-emit.py` emits header/layout samples only).
All emitted binaries stay strictly under `/tmp/` and are removed on exit.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"


def uleb128(v: int) -> bytes:
    if v < 0:
        raise ValueError(f"negative uleb128: {v}")
    out = bytearray()
    while True:
        b = v & 0x7F
        v >>= 7
        if v:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def wasm_section(sec_id: int, payload: bytes) -> bytes:
    return bytes([sec_id]) + uleb128(len(payload)) + payload


def build_wasm32_i64_slice() -> bytes:
    t_sec = wasm_section(1, bytes([1, 0x60, 2, 0x7E, 0x7E, 1, 0x7E]))
    f_sec = wasm_section(3, bytes([2, 0, 0]))
    e_sec = wasm_section(7, bytes([2]) + b"\x08add2_i64\x00\x00" + b"\x08sub2_i64\x00\x01")
    b_add = bytes([0, 0x20, 0x00, 0x20, 0x01, 0x7C, 0x0B])
    b_sub = bytes([0, 0x20, 0x00, 0x20, 0x01, 0x7D, 0x0B])
    c_sec = wasm_section(10, bytes([2]) + uleb128(len(b_add)) + b_add + uleb128(len(b_sub)) + b_sub)
    return b"\x00asm\x01\x00\x00\x00" + t_sec + f_sec + e_sec + c_sec


def build_aarch64_elf64_slice(insns: list[int]) -> bytes:
    text = b"".join(struct.pack("<I", i) for i in insns)
    ehsize, phent, shent, phnum, page_align = 64, 56, 64, 1, 4096
    base_vaddr = 0x400000
    text_off = page_align
    text_vaddr = base_vaddr + text_off
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        b"\x7fELF\x02\x01\x01" + b"\x00" * 9,
        2, 183, 1, text_vaddr, ehsize, 0, 0,
        ehsize, phent, phnum, shent, 0, 0,
    )
    ph = struct.pack("<IIQQQQQQ", 1, 5, text_off, text_vaddr, text_vaddr, len(text), len(text), page_align)
    buf = bytearray(ehdr + ph)
    buf.extend(b"\x00" * (text_off - len(buf)))
    buf.extend(text)
    return bytes(buf)


def sha12(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:12]


def main() -> int:
    # Determinism 2/2 check for all emitted binaries
    w1, w2 = build_wasm32_i64_slice(), build_wasm32_i64_slice()
    assert w1 == w2, "wasm32 slice not deterministic"

    add_insns = [0xD2800260, 0xD28002E1, 0x8B010000, 0xD2800BA8, 0xD4000001]  # 19 + 23 = 42
    sub_insns = [0xD2800C80, 0xD28004A1, 0xCB010000, 0xD2800BA8, 0xD4000001]  # 100 - 37 = 63
    a1, a2 = build_aarch64_elf64_slice(add_insns), build_aarch64_elf64_slice(add_insns)
    s1, s2 = build_aarch64_elf64_slice(sub_insns), build_aarch64_elf64_slice(sub_insns)
    assert a1 == a2 and s1 == s2, "aarch64 slice not deterministic"

    # Verify honest platform-capabilities statuses (still emit_only until full compiler backend)
    caps = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    for tname in ("wasm32-mvp", "aarch64-linux-elf64"):
        t = caps["targets"][tname]
        assert t["emitter_status"] == "emit_only", f"unexpected status for {tname}: {t}"
        assert t["exec_verified"] is False, f"unexpected exec_verified for {tname}: {t}"

    node_bin = shutil.which("node")
    qemu_bin = shutil.which("qemu-aarch64")
    assert node_bin, "node is required to execute wasm32-mvp vertical slice"
    assert qemu_bin, "qemu-aarch64 is required to execute aarch64-linux-elf64 vertical slice"

    with tempfile.TemporaryDirectory(prefix="gs-multiarch-exec-slice-", dir="/tmp") as td:
        td_path = Path(td)

        # 1. Execute wasm32-mvp via node WebAssembly API
        wp = td_path / "slice.wasm"
        wp.write_bytes(w1)
        js = (
            "const fs=require('fs');"
            "const b=fs.readFileSync(process.argv[1]);"
            "if(!WebAssembly.validate(b)) process.exit(2);"
            "WebAssembly.instantiate(b).then(({instance})=>{"
            "const {add2_i64,sub2_i64}=instance.exports;"
            "const eq=(g,e,l)=>{if(g!==e){console.error('FAIL',l,g,e);process.exit(3);}};"
            "eq(add2_i64(0n,0n),0n,'add0');"
            "eq(add2_i64(19n,23n),42n,'add42');"
            "eq(add2_i64(-5n,3n),-2n,'addneg');"
            "eq(add2_i64(9223372036854775807n,1n),-9223372036854775808n,'addwrap');"
            "eq(sub2_i64(100n,37n),63n,'sub63');"
            "eq(sub2_i64(0n,1n),-1n,'subneg');"
            "eq(sub2_i64(-9223372036854775808n,1n),9223372036854775807n,'subwrap');"
            "console.log('WASM_EXEC_OK=7/7');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run([node_bin, "-e", js, str(wp)], capture_output=True, text=True, timeout=15)
        assert rw.returncode == 0 and "WASM_EXEC_OK=7/7" in rw.stdout, f"wasm32 failed: {rw.stdout} {rw.stderr}"

        # 2. Execute aarch64-linux-elf64 zero-libc slices via qemu-aarch64
        ep_add = td_path / "add42.elf"
        ep_add.write_bytes(a1)
        os.chmod(ep_add, 0o755)
        ra = subprocess.run([qemu_bin, str(ep_add)], capture_output=True, timeout=10)
        assert ra.returncode == 42, f"aarch64 add42 failed: rc={ra.returncode}"

        ep_sub = td_path / "sub63.elf"
        ep_sub.write_bytes(s1)
        os.chmod(ep_sub, 0o755)
        rs = subprocess.run([qemu_bin, str(ep_sub)], capture_output=True, timeout=10)
        assert rs.returncode == 63, f"aarch64 sub63 failed: rc={rs.returncode}"

    print(
        f"PASS: GS-MULTIARCH-WASM32-AARCH64-EXEC-SLICE det=2/2 "
        f"wasm32=7/7:{len(w1)}B:{sha12(w1)} "
        f"aarch64_add=42:{len(a1)}B:{sha12(a1)} "
        f"aarch64_sub=63:{len(s1)}B:{sha12(s1)} "
        f"caps_honest=emit_only"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
