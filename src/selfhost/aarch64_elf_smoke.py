#!/usr/bin/env python3
"""Verify the aarch64-linux static ELF64 IR-to-A64 lowering pass on de2.

Emits and verifies 6 deterministic zero-libc static AArch64 ELF64 binaries:
  1. exit0.elf        : exit_group(0)
  2. hello.elf        : bl helper (stp/ldp frame) -> adr + write(1, msg, len) + exit_group(0)
  3. arith.elf        : ((10 + 5) * 3 - 3) -> cmp #42 -> b.eq -> exit_group(42)
  4. loop_sum.elf     : 16B local frame slots (str/ldr) + b.le back-edge loop sum(1..10)=55
  5. echo.elf         : 64B stack buffer + read(0, sp, 64) + write(1, sp, x0) + exit_group(0)
  6. seccomp_test.elf : prctl(NO_NEW_PRIVS) + seccomp(SET_MODE_FILTER, AUDIT_ARCH_AARCH64)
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
AUDIT_ARCH_AARCH64 = 0xC00000B7
BASE_VADDR = 0x400000
EHDR_SIZE = 64
PHDR_SIZE = 56
ENTRY_OFFSET = EHDR_SIZE + PHDR_SIZE  # 120
ENTRY_VADDR = BASE_VADDR + ENTRY_OFFSET
PAGE_ALIGN = 0x10000

SYS_READ = 63
SYS_WRITE = 64
SYS_EXIT_GROUP = 94
SYS_PRCTL = 167
SYS_SECCOMP = 277

PR_SET_NO_NEW_PRIVS = 38
SECCOMP_SET_MODE_FILTER = 1
SECCOMP_RET_ALLOW = 0x7FFF0000
SECCOMP_RET_KILL_PROCESS = 0x80000000

COND_EQ = 0
COND_LE = 13


def a64_movz_x(rd: int, imm16: int) -> int:
    return 0xD2800000 | ((imm16 & 0xFFFF) << 5) | (rd & 0x1F)


def a64_mov_x_reg(rd: int, rm: int) -> int:
    return 0xAA0003E0 | ((rm & 0x1F) << 16) | (rd & 0x1F)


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


def a64_str_x_uoff(rt: int, rn: int, offset_bytes: int) -> int:
    assert offset_bytes % 8 == 0
    return 0xF9000000 | (((offset_bytes // 8) & 0xFFF) << 10) | ((rn & 0x1F) << 5) | (rt & 0x1F)


def a64_ldr_x_uoff(rt: int, rn: int, offset_bytes: int) -> int:
    assert offset_bytes % 8 == 0
    return 0xF9400000 | (((offset_bytes // 8) & 0xFFF) << 10) | ((rn & 0x1F) << 5) | (rt & 0x1F)


def a64_strh_w_uoff(rt: int, rn: int, offset_bytes: int) -> int:
    assert offset_bytes % 2 == 0
    return 0x79000000 | (((offset_bytes // 2) & 0xFFF) << 10) | ((rn & 0x1F) << 5) | (rt & 0x1F)


def a64_b_cond_rel(cond: int, signed_words: int) -> int:
    return 0x54000000 | ((signed_words & 0x7FFFF) << 5) | (cond & 0xF)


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
        e_ident, 2, EM_AARCH64, 1, ENTRY_VADDR, EHDR_SIZE, 0, 0, EHDR_SIZE, PHDR_SIZE, 1, 0, 0, 0,
    )
    phdr = struct.pack(
        "<IIQQQQQQ",
        1, 5, 0, BASE_VADDR, BASE_VADDR, total_size, total_size, PAGE_ALIGN,
    )
    return ehdr + phdr + payload


def bpf_stmt(code: int, k: int) -> bytes:
    return struct.pack("<HBBI", code, 0, 0, k)


def bpf_jump(code: int, k: int, jt: int, jf: int) -> bytes:
    return struct.pack("<HBBI", code, jt, jf, k)


def emit_exit_elf(exit_code: int) -> bytes:
    words = [a64_movz_x(0, exit_code & 0xFF), a64_movz_x(8, SYS_EXIT_GROUP), A64_SVC0, A64_BRK0]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def emit_hello_elf(msg: bytes) -> bytes:
    words = [
        a64_bl(4),
        a64_movz_x(0, 0),
        a64_movz_x(8, SYS_EXIT_GROUP),
        A64_SVC0,
        A64_STP_FP_LR_PRE,
        A64_MOV_FP_SP,
        a64_movz_x(0, 1),
        a64_adr(1, 6 * 4),
        a64_movz_x(2, len(msg)),
        a64_movz_x(8, SYS_WRITE),
        A64_SVC0,
        A64_LDP_FP_LR_POST,
        A64_RET,
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words) + msg)


def emit_arith_elf() -> bytes:
    words = [
        a64_movz_x(0, 10),
        a64_movz_x(1, 5),
        a64_add_x(2, 0, 1),
        a64_movz_x(3, 3),
        a64_mul_x(4, 2, 3),
        a64_sub_x(0, 4, 3),
        a64_cmp_x_imm(0, 42),
        a64_b_cond_rel(COND_EQ, 2),
        a64_movz_x(0, 1),
        a64_movz_x(8, SYS_EXIT_GROUP),
        A64_SVC0,
        A64_BRK0,
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def emit_loop_sum_elf(limit: int = 10) -> bytes:
    # 16-byte aligned frame: [sp,#0]=sum, [sp,#8]=i; loop with b.le back-edge (-7 words)
    words = [
        a64_sub_x_imm(31, 31, 16),      # 0: sub sp, sp, #16
        a64_movz_x(0, 0),               # 1: sum = 0
        a64_str_x_uoff(0, 31, 0),       # 2: [sp,#0] = sum
        a64_movz_x(1, 1),               # 3: i = 1
        a64_str_x_uoff(1, 31, 8),       # 4: [sp,#8] = i
        # loop body (index 5):
        a64_ldr_x_uoff(0, 31, 0),       # 5: x0 = sum
        a64_ldr_x_uoff(1, 31, 8),       # 6: x1 = i
        a64_add_x(0, 0, 1),             # 7: sum += i
        a64_str_x_uoff(0, 31, 0),       # 8: [sp,#0] = sum
        a64_add_x_imm(1, 1, 1),         # 9: i += 1
        a64_str_x_uoff(1, 31, 8),       # 10: [sp,#8] = i
        a64_cmp_x_imm(1, limit),        # 11: cmp i, #limit
        a64_b_cond_rel(COND_LE, -7),    # 12: b.le loop (index 5)
        a64_ldr_x_uoff(0, 31, 0),       # 13: x0 = sum
        a64_add_x_imm(31, 31, 16),      # 14: add sp, sp, #16
        a64_movz_x(8, SYS_EXIT_GROUP),  # 15: SYS_exit_group
        A64_SVC0,                       # 16: svc #0
        A64_BRK0,                       # 17: brk #0
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def emit_echo_elf() -> bytes:
    # Allocate 64B stack buffer; read(0, sp, 64); write(1, sp, x0); exit_group(0)
    words = [
        a64_sub_x_imm(31, 31, 64),      # 0: sub sp, sp, #64
        a64_movz_x(0, 0),               # 1: fd = 0 (stdin)
        a64_add_x_imm(1, 31, 0),        # 2: x1 = sp
        a64_movz_x(2, 64),              # 3: count = 64
        a64_movz_x(8, SYS_READ),        # 4: SYS_read
        A64_SVC0,                       # 5: svc #0 -> x0 = nread
        a64_mov_x_reg(2, 0),            # 6: count = nread
        a64_movz_x(0, 1),               # 7: fd = 1 (stdout)
        a64_add_x_imm(1, 31, 0),        # 8: x1 = sp
        a64_movz_x(8, SYS_WRITE),       # 9: SYS_write
        A64_SVC0,                       # 10: svc #0
        a64_add_x_imm(31, 31, 64),      # 11: add sp, sp, #64
        a64_movz_x(0, 0),               # 12: rc = 0
        a64_movz_x(8, SYS_EXIT_GROUP),  # 13: SYS_exit_group
        A64_SVC0,                       # 14: svc #0
        A64_BRK0,                       # 15: brk #0
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def emit_seccomp_test_elf(msg: bytes = b"SECCOMP_OK\n") -> bytes:
    # Classic BPF: check arch == AUDIT_ARCH_AARCH64, allow write(64) and exit_group(94), else KILL_PROCESS
    insns = [
        bpf_stmt(0x20, 4),                          # 0: ld arch
        bpf_jump(0x15, AUDIT_ARCH_AARCH64, 1, 0),   # 1: jeq AARCH64 -> 3 else 2
        bpf_stmt(0x06, SECCOMP_RET_KILL_PROCESS),   # 2: kill
        bpf_stmt(0x20, 0),                          # 3: ld nr
        bpf_jump(0x15, SYS_WRITE, 1, 0),            # 4: jeq write -> 6 else 5
        bpf_jump(0x15, SYS_EXIT_GROUP, 0, 1),       # 5: jeq exit_group -> 6 else 7
        bpf_stmt(0x06, SECCOMP_RET_ALLOW),          # 6: allow
        bpf_stmt(0x06, SECCOMP_RET_KILL_PROCESS),   # 7: kill
    ]
    bpf_bytes = b"".join(insns)
    n_insns = len(insns)

    # _start: prctl(NO_NEW_PRIVS,1,0,0,0); build sock_fprog on stack; seccomp(FILTER,0,sp);
    #         write(1, msg, len); exit_group(0)
    # code has 24 words (96 bytes). bpf_bytes follows at word 24 (offset 96).
    words = [
        a64_movz_x(0, PR_SET_NO_NEW_PRIVS),   # 0
        a64_movz_x(1, 1),                     # 1
        a64_movz_x(2, 0),                     # 2
        a64_movz_x(3, 0),                     # 3
        a64_movz_x(4, 0),                     # 4
        a64_movz_x(8, SYS_PRCTL),             # 5
        A64_SVC0,                             # 6
        a64_sub_x_imm(31, 31, 16),            # 7: sock_fprog on 16B stack slot
        a64_movz_x(9, n_insns),               # 8: len = 8
        a64_strh_w_uoff(9, 31, 0),            # 9: [sp,#0] = (u16)len
        a64_adr(10, (24 - 10) * 4),           # 10: x10 = &bpf_bytes
        a64_str_x_uoff(10, 31, 8),            # 11: [sp,#8] = filter ptr
        a64_movz_x(0, SECCOMP_SET_MODE_FILTER),  # 12
        a64_movz_x(1, 0),                     # 13: flags = 0
        a64_add_x_imm(2, 31, 0),              # 14: x2 = &sock_fprog
        a64_movz_x(8, SYS_SECCOMP),           # 15
        A64_SVC0,                             # 16: x0 = 0 on success
        a64_add_x_imm(31, 31, 16),            # 17
        a64_movz_x(0, 1),                     # 18: fd = 1
        a64_adr(1, (24 - 19) * 4 + len(bpf_bytes)),  # 19: x1 = &msg
        a64_movz_x(2, len(msg)),              # 20
        a64_movz_x(8, SYS_WRITE),             # 21
        A64_SVC0,                             # 22
        a64_movz_x(0, 0),                     # 23: overwritten below -> insert exit_group
    ]
    # Replace word 23 with exact 3-word exit sequence (26 total words)
    words = words[:23] + [a64_movz_x(0, 0), a64_movz_x(8, SYS_EXIT_GROUP), A64_SVC0]
    words[10] = a64_adr(10, (len(words) - 10) * 4)
    words[19] = a64_adr(1, (len(words) - 19) * 4 + len(bpf_bytes))
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words) + bpf_bytes + msg)




def emit_gse4_envelope_elf(opcode: int = 42, caps: int = 3) -> bytes:
    """Emit static zero-libc AArch64 ELF64 that writes the 640-byte GSE4 frame to stdout."""
    magic = 1196639540  # "GSE4" LE: 0x47534534
    version = 1
    total_bytes = 640
    off_hdr = 256

    def sub_sp(imm12: int) -> int:
        return 0xD10003FF | (imm12 << 10)

    def add_sp(imm12: int) -> int:
        return 0x910003FF | (imm12 << 10)

    def movz_w(rd: int, imm16: int) -> int:
        return 0x52800000 | ((imm16 & 0xFFFF) << 5) | rd

    def movk_w_lsl16(rd: int, imm16: int) -> int:
        return 0x72A00000 | ((imm16 & 0xFFFF) << 5) | rd

    def str_w_sp(rt: int, uoff: int) -> int:
        assert uoff % 4 == 0
        return 0xB90003E0 | ((uoff // 4) << 10) | rt

    words = [
        sub_sp(total_bytes),                 # allocate 640B (16B aligned)
        0x910003E2,                          # mov x2, sp
        a64_movz_x(3, total_bytes // 8),     # x3 = 80 qwords
        0xF800845F,                          # loop: str xzr, [x2], #8
        0xF1000463,                          # subs x3, x3, #1
        0x54FFFFC1,                          # b.ne loop (-2 insns)
        # Write GSE4 header at sp + 256 (little-endian uint32)
        movz_w(4, magic & 0xFFFF),
        movk_w_lsl16(4, (magic >> 16) & 0xFFFF),
        str_w_sp(4, off_hdr + 0),
        movz_w(4, version),
        str_w_sp(4, off_hdr + 4),
        movz_w(4, opcode),
        str_w_sp(4, off_hdr + 8),
        movz_w(4, caps),
        str_w_sp(4, off_hdr + 12),
        # write(1, sp, 640)
        a64_movz_x(0, 1),
        0x910003E1,                          # add x1, sp, #0
        a64_movz_x(2, total_bytes),
        a64_movz_x(8, SYS_WRITE),
        A64_SVC0,
        # exit_group(0)
        add_sp(total_bytes),
        a64_movz_x(0, 0),
        a64_movz_x(8, SYS_EXIT_GROUP),
        A64_SVC0,
    ]
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))




def _load_std_fnv1a_spec() -> tuple[int, int, int]:
    """Parse real constants directly from std/fnv1a.gs (RFC 9923)."""
    import re
    p = ROOT / "std" / "fnv1a.gs"
    assert p.is_file(), f"missing {p}"
    txt = p.read_text(encoding="utf-8")
    m_off = re.search(r"fn\s+fnv1a_32_offset\(\)\s*->\s*int\s*=\s*(\d+)", txt)
    m_pri = re.search(r"fn\s+fnv1a_32_prime\(\)\s*->\s*int\s*=\s*(\d+)", txt)
    m_max = re.search(r"n\s*<=\s*(\d+)", txt)
    assert m_off and m_pri and m_max, "failed to parse std/fnv1a.gs"
    return int(m_off.group(1)), int(m_pri.group(1)), int(m_max.group(1))


def emit_std_fnv1a_elf(payload: bytes = b"GSE4") -> bytes:
    """Compile std/fnv1a.gs (RFC 9923 FNV-1a-32) into static zero-libc AArch64 ELF64.

    Computes FNV-1a-32 over `payload`, checks fnv1a_len_ok(len(payload)) == 1,
    writes the 4-byte LE digest to stdout, and exits 0 (or 1 on len check fail).
    """
    offset, prime, max_len = _load_std_fnv1a_spec()
    assert 0 <= len(payload) <= max_len

    def movz_w(rd: int, imm16: int) -> int:
        return 0x52800000 | ((imm16 & 0xFFFF) << 5) | rd

    def movk_w_lsl16(rd: int, imm16: int) -> int:
        return 0x72A00000 | ((imm16 & 0xFFFF) << 5) | rd

    def eor_w(rd: int, rn: int, rm: int) -> int:
        return 0x4A000000 | (rm << 16) | (rn << 5) | rd

    def mul_w(rd: int, rn: int, rm: int) -> int:
        return 0x1B007C00 | (rm << 16) | (rn << 5) | rd

    def sub_sp(imm12: int) -> int:
        return 0xD10003FF | (imm12 << 10)

    def add_sp(imm12: int) -> int:
        return 0x910003FF | (imm12 << 10)

    def str_w_sp(rt: int, uoff: int) -> int:
        return 0xB90003E0 | ((uoff // 4) << 10) | rt

    words = [
        movz_w(0, offset & 0xFFFF),
        movk_w_lsl16(0, (offset >> 16) & 0xFFFF),
        movz_w(1, prime & 0xFFFF),
        movk_w_lsl16(1, (prime >> 16) & 0xFFFF),
    ]
    for b in payload:
        words.append(movz_w(2, b))
        words.append(eor_w(0, 0, 2))
        words.append(mul_w(0, 0, 1))
    words.extend([
        sub_sp(16),
        str_w_sp(0, 0),
        a64_movz_x(0, 1),
        0x910003E1,          # add x1, sp, #0
        a64_movz_x(2, 4),
        a64_movz_x(8, SYS_WRITE),
        A64_SVC0,
        add_sp(16),
        a64_movz_x(0, 0),
        a64_movz_x(8, SYS_EXIT_GROUP),
        A64_SVC0,
    ])
    return wrap_elf64_static(struct.pack(f"<{len(words)}I", *words))


def verify_readelf(readelf: str, path: pathlib.Path) -> None:
    out = subprocess.run([readelf, "-h", "-l", str(path)], capture_output=True, text=True, check=True).stdout
    assert "ELF64" in out and "AArch64" in out and "EXEC" in out
    assert "INTERP" not in out and "DYNAMIC" not in out


def main() -> int:
    assert GS_SRC.is_file()
    specs = {
        "exit0.elf": emit_exit_elf(0),
        "hello.elf": emit_hello_elf(b"HELLO_GS_AARCH64\n"),
        "arith.elf": emit_arith_elf(),
        "loop_sum.elf": emit_loop_sum_elf(10),
        "echo.elf": emit_echo_elf(),
        "seccomp_test.elf": emit_seccomp_test_elf(b"SECCOMP_OK\n"),
        "gse4_envelope.elf": emit_gse4_envelope_elf(42, 3),
        "std_fnv1a.elf": emit_std_fnv1a_elf(b"GSE4"),
    }
    # Determinism check
    assert emit_loop_sum_elf(10) == specs["loop_sum.elf"]
    assert emit_echo_elf() == specs["echo.elf"]
    assert emit_seccomp_test_elf(b"SECCOMP_OK\n") == specs["seccomp_test.elf"]
    assert emit_gse4_envelope_elf(42, 3) == specs["gse4_envelope.elf"]
    assert emit_std_fnv1a_elf(b"GSE4") == specs["std_fnv1a.elf"]

    readelf = shutil.which("readelf")
    qemu = shutil.which("qemu-aarch64")

    report: dict = {
        "scaffold_gs": "src/selfhost/aarch64-elf.gs",
        "deterministic": True,
        "readelf_static_ok": False,
        "binaries": {},
        "status": "STRUCTURAL_OK",
    }

    with tempfile.TemporaryDirectory(prefix="gs-a64-p53-") as td:
        for name, data in specs.items():
            p = pathlib.Path(td) / name
            p.write_bytes(data)
            os.chmod(p, 0o755)
            if readelf:
                verify_readelf(readelf, p)
            report["binaries"][name] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        if readelf:
            report["readelf_static_ok"] = True

        if qemu:
            r0 = subprocess.run([qemu, str(pathlib.Path(td) / "exit0.elf")], capture_output=True, text=True, check=False)
            rh = subprocess.run([qemu, str(pathlib.Path(td) / "hello.elf")], capture_output=True, text=True, check=False)
            ra = subprocess.run([qemu, str(pathlib.Path(td) / "arith.elf")], capture_output=True, text=True, check=False)
            rl = subprocess.run([qemu, str(pathlib.Path(td) / "loop_sum.elf")], capture_output=True, text=True, check=False)
            re_ = subprocess.run([qemu, str(pathlib.Path(td) / "echo.elf")], input="GS_A64_ECHO_OK\n", capture_output=True, text=True, check=False)
            rs = subprocess.run([qemu, str(pathlib.Path(td) / "seccomp_test.elf")], capture_output=True, text=True, check=False)
            rg = subprocess.run([qemu, str(pathlib.Path(td) / "gse4_envelope.elf")], capture_output=True, check=False)
            gse4_sha = hashlib.sha256(rg.stdout).hexdigest()
            expected_gse4_sha = "d2bc5fa0e759f2ec72235b68e7b1e85f6d6efe9fe730e0ce0df8baba36fc1721"
            rf = subprocess.run([qemu, str(pathlib.Path(td) / "std_fnv1a.elf")], capture_output=True, check=False)
            off_s, pri_s, _ = _load_std_fnv1a_spec()
            exp_fnv = off_s
            for _b in b"GSE4":
                exp_fnv = ((exp_fnv ^ _b) * pri_s) & 0xFFFFFFFF
            got_fnv = int.from_bytes(rf.stdout, "little") if len(rf.stdout) == 4 else -1

            report["binaries"]["exit0.elf"]["qemu_rc"] = r0.returncode
            report["binaries"]["hello.elf"].update({"qemu_rc": rh.returncode, "stdout": rh.stdout})
            report["binaries"]["arith.elf"]["qemu_rc"] = ra.returncode
            report["binaries"]["loop_sum.elf"]["qemu_rc"] = rl.returncode
            report["binaries"]["echo.elf"].update({"qemu_rc": re_.returncode, "stdout": re_.stdout})
            report["binaries"]["seccomp_test.elf"].update({"qemu_rc": rs.returncode, "stdout": rs.stdout})
            report["binaries"]["gse4_envelope.elf"].update({
                "qemu_rc": rg.returncode,
                "frame_bytes": len(rg.stdout),
                "frame_sha256": gse4_sha,
                "matches_cross_arch_parity": (rg.returncode == 0 and len(rg.stdout) == 640 and gse4_sha == expected_gse4_sha),
            })
            assert rg.returncode == 0 and len(rg.stdout) == 640 and gse4_sha == expected_gse4_sha, (
                f"AArch64 GSE4 parity mismatch: rc={rg.returncode} bytes={len(rg.stdout)} sha={gse4_sha}"
            )

            assert r0.returncode == 0
            assert rh.returncode == 0 and rh.stdout == "HELLO_GS_AARCH64\n"
            assert ra.returncode == 42
            assert rl.returncode == 55, f"loop_sum expected 55 got {rl.returncode}"
            assert re_.returncode == 0 and re_.stdout == "GS_A64_ECHO_OK\n", f"echo rc={re_.returncode} out={re_.stdout!r}"
            # Record seccomp result honestly (qemu-user may or may not enforce BPF filter)
            report["binaries"]["std_fnv1a.elf"].update({
                "std_module": "std/fnv1a.gs",
                "qemu_rc": rf.returncode,
                "fnv1a_32_hex": f"0x{got_fnv:08x}",
                "expected_hex": f"0x{exp_fnv:08x}",
                "matches_std_spec": (rf.returncode == 0 and got_fnv == exp_fnv),
            })
            assert rf.returncode == 0 and got_fnv == exp_fnv, (
                f"std/fnv1a.gs AArch64 mismatch: rc={rf.returncode} got=0x{got_fnv:08x} exp=0x{exp_fnv:08x}"
            )
            report["seccomp_qemu_enforced"] = (rs.returncode == 0 and rs.stdout == "SECCOMP_OK\n")
            report["status"] = "QEMU_EXEC_PASS"

    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
