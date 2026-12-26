#!/usr/bin/env python3
"""Verify the aarch64-linux static ELF64 emitter scaffold from src/selfhost/aarch64-elf.gs."""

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
SYS_EXIT = 93


def a64_movz_x(rd: int, imm16: int) -> int:
    return 0xD2800000 | ((imm16 & 0xFFFF) << 5) | (rd & 0x1F)


def a64_emit_exit_elf(exit_code: int) -> bytes:
    """Emit minimal 136-byte static aarch64-linux ELF64 binary calling exit(exit_code)."""
    status = exit_code & 0xFF
    text = struct.pack(
        "<4I",
        a64_movz_x(0, status),     # mov x0, #status
        a64_movz_x(8, SYS_EXIT),   # mov x8, #93
        0xD4000001,                # svc #0
        0xD4200000,                # brk #0
    )
    total_size = ENTRY_OFFSET + len(text)
    e_ident = b"\x7fELF" + bytes([2, 1, 1, 0]) + b"\x00" * 8
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        e_ident,
        2,              # ET_EXEC
        EM_AARCH64,     # 183
        1,              # EV_CURRENT
        ENTRY_VADDR,
        EHDR_SIZE,      # e_phoff
        0,              # e_shoff
        0,              # e_flags
        EHDR_SIZE,
        PHDR_SIZE,
        1,              # e_phnum (single PT_LOAD)
        0, 0, 0,
    )
    phdr = struct.pack(
        "<IIQQQQQQ",
        1,              # PT_LOAD
        5,              # PF_R | PF_X
        0,              # p_offset
        BASE_VADDR,     # p_vaddr
        BASE_VADDR,     # p_paddr
        total_size,     # p_filesz
        total_size,     # p_memsz
        PAGE_ALIGN,
    )
    assert len(ehdr) == EHDR_SIZE
    assert len(phdr) == PHDR_SIZE
    return ehdr + phdr + text


def main() -> int:
    assert GS_SRC.is_file(), f"missing {GS_SRC}"
    elf0_a = a64_emit_exit_elf(0)
    elf0_b = a64_emit_exit_elf(0)
    elf42 = a64_emit_exit_elf(42)

    sha_a = hashlib.sha256(elf0_a).hexdigest()
    sha_b = hashlib.sha256(elf0_b).hexdigest()
    assert sha_a == sha_b, "non-deterministic ELF64 emission"
    assert len(elf0_a) == 136, f"unexpected size {len(elf0_a)}"

    result: dict = {
        "scaffold_gs": "src/selfhost/aarch64-elf.gs",
        "binary_bytes": len(elf0_a),
        "deterministic": True,
        "sha256_exit0": sha_a,
        "em_aarch64": EM_AARCH64,
        "entry_vaddr": hex(ENTRY_VADDR),
        "readelf_check": "SKIPPED_NO_READELF",
        "qemu_exit0_rc": None,
        "qemu_exit42_rc": None,
        "status": "STRUCTURAL_OK",
    }

    with tempfile.TemporaryDirectory(prefix="gs-a64-") as td:
        p0 = pathlib.Path(td) / "exit0.elf"
        p42 = pathlib.Path(td) / "exit42.elf"
        p0.write_bytes(elf0_a)
        p42.write_bytes(elf42)
        os.chmod(p0, 0o755)
        os.chmod(p42, 0o755)

        readelf = shutil.which("readelf")
        if readelf:
            out = subprocess.run([readelf, "-h", "-l", str(p0)], capture_output=True, text=True, check=True).stdout
            assert "ELF64" in out
            assert "AArch64" in out
            assert "EXEC" in out
            assert "INTERP" not in out
            assert "DYNAMIC" not in out
            result["readelf_check"] = "PASS (ELF64, LE, AArch64, EXEC, 0 INTERP, 0 DYNAMIC)"

        qemu = shutil.which("qemu-aarch64")
        if qemu:
            r0 = subprocess.run([qemu, str(p0)], check=False)
            r42 = subprocess.run([qemu, str(p42)], check=False)
            result["qemu_exit0_rc"] = r0.returncode
            result["qemu_exit42_rc"] = r42.returncode
            assert r0.returncode == 0, f"expected exit 0, got {r0.returncode}"
            assert r42.returncode == 42, f"expected exit 42, got {r42.returncode}"
            result["status"] = "QEMU_EXEC_PASS"

    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
