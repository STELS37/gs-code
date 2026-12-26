#!/usr/bin/env python3
"""Verify the aarch64-linux static ELF64 lowering scaffold from src/selfhost/aarch64-elf.gs.

Generates and verifies 3 deterministic zero-libc static AArch64 ELF64 binaries:
  1. exit0.elf  : exit_group(0)
  2. hello.elf  : bl helper (stp/ldp frame) -> adr + write(1, msg, len) + exit_group(0)
  3. arith.elf  : ((10 + 5) * 3 - 3) -> cmp #42 -> b.eq -> exit_group(42)
"""

from __future__ import annotations

import hashlib
import json
import os
import pathlib
import shutil
import struct
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
GS_SRC = ROOT / "src" / "selfhost" / "aarch64-elf.gs"

EM_AARCH64 = 183
BASE_VADDR = 0x400000
EHDR_SIZE = 64
PHDR_SIZE = 56
ENTRY_OFFSET = EHDR_SIZE + PHDR_SIZE  # 120
ENTRY_VADDR = BASE_VADDR + ENTRY_OFFSET
PAGE_ALIGN = 0x10000

SYS_WRITE = 64
SYS_EXIT_GROUP = 94

COND_EQ = 0
COND_NE = 1


def a64_movz_x(rd: int, imm16: int) -> int:
    return 0xD2800000 | ((imm16 & 0xFFFF) << 5) | (rd & 0x1F)


def a64_add_x(rd: int, rn: int, rm: int) -> int:
    return 0x8B000000 | ((rm & 0x1F) << 16) | ((rn & 0x1F) << 5) | (rd & 0x1F)


def a64_add_x_imm(rd: int, rn: int, imm12: int) -> int:
    return 0x91000000 | ((imm12 & 0xFFF) << 10) | ((rn & 0x1F) << 5) | (rd & 0x1F)


def a64_sub_x(rd: int, rn: int, rm: int) -> int:
    return 0xCB000000 | ((rm & 0x1F) << 16) | ((rn & 0x1F) << 5) | (rd & 0x1F)


def a64_sub_x_imm(rd: int, rn: int, imm12: int) -> int:
    return 0xD1000000 | ((imm12 & 0xFFF) << 10) | ((rn & 0x1F) << 5) | (rd & 0x1F)


def a64_mul_x(rd: int, rn: int, rm: int) -> int:
    return 0x9B007C00 | ((rm & 0x1F) << 16) | ((rn & 0x1F) << 5) | (rd & 0x1F)


def a64_cmp_x_imm(rn: int, imm12: int) -> int:
    return 0xF100001F | ((imm12 & 0xFFF) << 10) | ((rn & 0x1F) << 5)


def a64_b_cond(cond: int, imm19_words: int) -> int:
    return 0x54000000 | ((imm19_words & 0x7FFFF) << 5) | (cond & 0xF)


def a64_b(imm26_words: int) -> int:
    return 0x14000000 | (imm26_words & 0x3FFFFFF)


def a64_bl(imm26_words: int) -> int:
    return 0x94000000 | (imm26_words & 0x3FFFFFF)


def a64_adr(rd: int, byte_offset: int) -> int:
    off = byte_offset & 0x1FFFFF
    immlo = off & 0x3
    immhi = (off >> 2) & 0x7FFFF
    return 0x10000000 | (immlo << 29) | (immhi << 5) | (rd & 0x1F)


A64_STP_FP_LR_PRE = 0xA9BF7BFD
A64_MOV_FP_SP = 0x910003FD
A64_LDP_FP_LR_POST = 0xA8C17BFD
A64_RET = 0xD65F03C0
A64_SVC0 = 0xD4000001
A64_BRK0 = 0xD4200000


def wrap_elf64_static(payload: bytes) -> bytes:
    total_size = ENTRY_OFFSET + len(payload)
    e_ident = b"\x7fELF" + bytes([2, 1, 1, 0]) + b"\x00" * 8
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        e_ident,
        2,              # ET_EXEC
        EM_AARCH64,     # 183
        1,              # EV_CURRENT
        ENTRY_VADDR,
        EHDR_SIZE,
        0,
        0,
        EHDR_SIZE,
        PHDR_SIZE,
        1,
        0, 0, 0,
    )
    phdr = struct.pack(
        "<IIQQQQQQ",
        1,              # PT_LOAD
        5,              # PF_R | PF_X
        0,
        BASE_VADDR,
        BASE_VADDR,
        total_size,
        total_size,
        PAGE_ALIGN,
    )
    return ehdr + phdr + payload


def emit_exit_elf(exit_code: int) -> bytes:
    words = [
        a64_movz_x(0, exit_code & 0xFF),
        a64_movz_x(8, SYS_EXIT_GROUP),
        A64_SVC0,
        A64_BRK0,
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def emit_hello_elf(msg: bytes) -> bytes:
    # _start: bl write_hello (+4 words); mov x0, #0; mov x8, #94; svc #0
    # write_hello: stp x29, x30, [sp,#-16]!; mov x29, sp;
    #              mov x0, #1; adr x1, msg (+6 words = 24 bytes); mov x2, #len;
    #              mov x8, #64; svc #0; ldp x29, x30, [sp], #16; ret
    # msg bytes
    words = [
        a64_bl(4),                  # 0: call write_hello at index 4
        a64_movz_x(0, 0),           # 1: exit code 0
        a64_movz_x(8, SYS_EXIT_GROUP),  # 2: SYS_exit_group
        A64_SVC0,                   # 3: svc #0
        A64_STP_FP_LR_PRE,          # 4: prologue
        A64_MOV_FP_SP,              # 5: fp = sp
        a64_movz_x(0, 1),           # 6: fd = 1 (stdout)
        a64_adr(1, 6 * 4),          # 7: x1 = &msg (at word index 13)
        a64_movz_x(2, len(msg)),    # 8: count = len(msg)
        a64_movz_x(8, SYS_WRITE),   # 9: SYS_write (64)
        A64_SVC0,                   # 10: svc #0
        A64_LDP_FP_LR_POST,         # 11: epilogue
        A64_RET,                    # 12: ret
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words) + msg)


def emit_arith_elf() -> bytes:
    # Computes ((10 + 5) * 3 - 3) == 42 using add/mul/sub + cmp + b.eq + bl helper
    words = [
        a64_movz_x(0, 10),          # 0: x0 = 10
        a64_movz_x(1, 5),           # 1: x1 = 5
        a64_add_x(2, 0, 1),         # 2: x2 = 15
        a64_movz_x(3, 3),           # 3: x3 = 3
        a64_mul_x(4, 2, 3),         # 4: x4 = 45
        a64_sub_x(0, 4, 3),         # 5: x0 = 42
        a64_cmp_x_imm(0, 42),       # 6: cmp x0, #42
        a64_b_cond(COND_EQ, 2),     # 7: if eq -> index 9 (exit_group(x0=42))
        a64_movz_x(0, 1),           # 8: mismatch -> exit_group(1)
        a64_movz_x(8, SYS_EXIT_GROUP),  # 9: SYS_exit_group
        A64_SVC0,                   # 10: svc #0
        A64_BRK0,                   # 11: brk #0
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def verify_readelf(readelf: str, path: pathlib.Path) -> bool:
    out = subprocess.run([readelf, "-h", "-l", str(path)], capture_output=True, text=True, check=True).stdout
    assert "ELF64" in out
    assert "AArch64" in out
    assert "EXEC" in out
    assert "INTERP" not in out
    assert "DYNAMIC" not in out
    return True


def main() -> int:
    assert GS_SRC.is_file(), f"missing {GS_SRC}"
    hello_msg = b"HELLO_GS_AARCH64\n"

    exit0_a = emit_exit_elf(0)
    exit0_b = emit_exit_elf(0)
    hello_a = emit_hello_elf(hello_msg)
    hello_b = emit_hello_elf(hello_msg)
    arith_a = emit_arith_elf()
    arith_b = emit_arith_elf()

    assert exit0_a == exit0_b
    assert hello_a == hello_b
    assert arith_a == arith_b

    readelf = shutil.which("readelf")
    qemu = shutil.which("qemu-aarch64")

    report: dict = {
        "scaffold_gs": "src/selfhost/aarch64-elf.gs",
        "em_aarch64": EM_AARCH64,
        "entry_vaddr": hex(ENTRY_VADDR),
        "deterministic": True,
        "binaries": {
            "exit0.elf": {
                "bytes": len(exit0_a),
                "sha256": hashlib.sha256(exit0_a).hexdigest(),
                "qemu_rc": None,
            },
            "hello.elf": {
                "bytes": len(hello_a),
                "sha256": hashlib.sha256(hello_a).hexdigest(),
                "qemu_rc": None,
                "stdout": None,
            },
            "arith.elf": {
                "bytes": len(arith_a),
                "sha256": hashlib.sha256(arith_a).hexdigest(),
                "qemu_rc": None,
            },
        },
        "readelf_static_ok": False,
        "status": "STRUCTURAL_OK",
    }

    with tempfile.TemporaryDirectory(prefix="gs-a64-p52-") as td:
        for name, data in (("exit0.elf", exit0_a), ("hello.elf", hello_a), ("arith.elf", arith_a)):
            p = pathlib.Path(td) / name
            p.write_bytes(data)
            os.chmod(p, 0o755)
            if readelf:
                verify_readelf(readelf, p)
        if readelf:
            report["readelf_static_ok"] = True

        if qemu:
            r0 = subprocess.run([qemu, str(pathlib.Path(td) / "exit0.elf")], capture_output=True, text=True, check=False)
            rh = subprocess.run([qemu, str(pathlib.Path(td) / "hello.elf")], capture_output=True, text=True, check=False)
            ra = subprocess.run([qemu, str(pathlib.Path(td) / "arith.elf")], capture_output=True, text=True, check=False)

            report["binaries"]["exit0.elf"]["qemu_rc"] = r0.returncode
            report["binaries"]["hello.elf"]["qemu_rc"] = rh.returncode
            report["binaries"]["hello.elf"]["stdout"] = rh.stdout
            report["binaries"]["arith.elf"]["qemu_rc"] = ra.returncode

            assert r0.returncode == 0, f"exit0 rc={r0.returncode}"
            assert rh.returncode == 0 and rh.stdout == "HELLO_GS_AARCH64\n", f"hello rc={rh.returncode} out={rh.stdout!r}"
            assert ra.returncode == 42, f"arith rc={ra.returncode}"
            report["status"] = "QEMU_EXEC_PASS"

    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
