#!/usr/bin/env python3
"""Verify std/target_header.gs (Phase 5) without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
HDR_GS = STD_DIR / "target_header.gs"
ABI_GS = STD_DIR / "target_abi.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"

HDR_ELF = Path("/tmp/gs_phase5_target_header.elf")
HDR_DET = Path("/tmp/gs_phase5_target_header_det.elf")
ABI_ELF = Path("/tmp/gs_phase5_target_abi_rt.elf")

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)

ELF_MAGIC = struct.unpack("<I", b"\x7fELF")[0]   # 1179403647
WASM_MAGIC = struct.unpack("<I", b"\x00asm")[0]  # 1836278016


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_static_contract() -> tuple[int, int, int]:
    src = HDR_GS.read_text()
    fns = FN_RE.findall(src)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        dups = sorted({n for n in names if names.count(n) > 1})
        raise RuntimeError(f"DUPLICATE_LOCAL_FNS: {dups}")

    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6 args")
        max_args = max(max_args, argc)

    my_public = {n for n in names if n != "main"}
    cross_dups = []
    for p in sorted(STD_DIR.glob("*.gs")):
        if p == HDR_GS:
            continue
        other_names = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other_names
        if overlap:
            cross_dups.append((p.name, sorted(overlap)))
    if cross_dups:
        raise RuntimeError(f"CROSS_STD_DUPLICATES: {cross_dups}")

    return len(names), max_args, len(cross_dups)


def compile_gs(src_path: Path, out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(src_path), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed ({src_path.name}): {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_elf_raw(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> tuple[int, int]:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    out = struct.unpack("<q", res.stdout[:8])[0] if len(res.stdout) >= 8 else -999999
    return res.returncode, out


def run_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    rc, out = run_elf_raw(elf, op, a, b, c, d, e)
    if rc != 0:
        raise RuntimeError(f"unexpected rc={rc} for {elf.name} {(op, a, b, c, d, e)}")
    return out


def main() -> None:
    try:
        fn_count, max_args, cross_dups = check_static_contract()

        compile_gs(HDR_GS, HDR_ELF)
        compile_gs(HDR_GS, HDR_DET)
        compile_gs(ABI_GS, ABI_ELF)

        h1, h2 = sha256_file(HDR_ELF), sha256_file(HDR_DET)
        if h1 != h2:
            raise RuntimeError(f"NON_DET: {h1} != {h2}")

        i, d, n = check_zero_libc(HDR_ELF)
        if (i, d, n) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={i} DYN={d} NEEDED={n}")

        passed = 0
        failed = 0

        def expect(elf: Path, args: tuple[int, ...], want: int, label: str) -> None:
            nonlocal passed, failed
            got = run_elf(elf, *args)
            if got == want:
                passed += 1
            else:
                failed += 1
                print(f"FAIL {label}: got={got} want={want}")

        # (name, tid, fmt, magic, cls, endian, ver, e_type, e_mach, ehsize, phent, shent, page, align, ptr, conv)
        targets = [
            ("x86_64-linux",  1, 1, ELF_MAGIC,  2, 1, 1, 2, 62,  64, 56, 64, 4096,  16, 64, 1),
            ("aarch64-linux", 2, 1, ELF_MAGIC,  2, 1, 1, 2, 183, 64, 56, 64, 4096,  16, 64, 2),
            ("wasm32-wasi",   3, 2, WASM_MAGIC, 1, 1, 1, 0, 0,   8,  0,  0,  65536, 8,  32, 3),
        ]

        for (name, tid, fmt, magic, cls, endian, ver, etype, emach, ehsize, phent, shent, page, align, ptr, conv) in targets:
            # Canonical metadata queries
            expect(HDR_ELF, (1, tid), fmt, f"{name}.format_id")
            expect(HDR_ELF, (2, tid), magic, f"{name}.magic_u32")
            expect(HDR_ELF, (3, tid), cls, f"{name}.ei_class")
            expect(HDR_ELF, (4, tid), endian, f"{name}.endianness")
            expect(HDR_ELF, (5, tid), ver, f"{name}.version")
            expect(HDR_ELF, (6, tid), etype, f"{name}.e_type")
            expect(HDR_ELF, (7, tid), emach, f"{name}.e_machine")
            expect(HDR_ELF, (8, tid), ehsize, f"{name}.header_size")
            expect(HDR_ELF, (9, tid), phent, f"{name}.phentsize")
            expect(HDR_ELF, (10, tid), shent, f"{name}.shentsize")

            # Canonical emitter op=14
            for fidx, want in enumerate([magic, cls, endian, ver, etype, emach, ehsize, phent, shent, page, align, ptr, conv]):
                expect(HDR_ELF, (14, tid, fidx), want, f"{name}.emit.{fidx}")

            # Round-trip cross-check against compiled std/target_abi.gs
            abi_ptr = run_elf(ABI_ELF, 1, tid)
            abi_endian = run_elf(ABI_ELF, 2, tid)
            abi_conv = run_elf(ABI_ELF, 3, tid)
            abi_align = run_elf(ABI_ELF, 4, tid)
            abi_emach = run_elf(ABI_ELF, 6, tid)
            abi_page = run_elf(ABI_ELF, 7, tid)

            expect(HDR_ELF, (14, tid, 11), abi_ptr, f"{name}.rt_abi.ptr")
            expect(HDR_ELF, (14, tid, 2), abi_endian, f"{name}.rt_abi.endian")
            expect(HDR_ELF, (14, tid, 12), abi_conv, f"{name}.rt_abi.conv")
            expect(HDR_ELF, (14, tid, 10), abi_align, f"{name}.rt_abi.align")
            expect(HDR_ELF, (14, tid, 5), abi_emach, f"{name}.rt_abi.e_machine")
            expect(HDR_ELF, (14, tid, 9), abi_page, f"{name}.rt_abi.page")
            expect(HDR_ELF, (15, tid, abi_ptr, abi_endian, abi_conv, abi_align), 0, f"{name}.check_abi_pair.ok")

            # Positive core, layout, and full validate
            expect(HDR_ELF, (0, tid, magic, cls, endian, ver), 0, f"{name}.validate_core.ok")
            expect(HDR_ELF, (12, tid, etype, ehsize, phent, shent), 0, f"{name}.validate_layout.ok")
            cve = cls * 100 + ver * 10 + endian
            sizes = ehsize * 10000 + phent * 100 + shent
            expect(HDR_ELF, (13, tid, magic, cve, sizes, 0), 0, f"{name}.validate_full.ok")

            # Fail-closed negative checks
            expect(HDR_ELF, (0, tid, magic ^ 1, cls, endian, ver), 102, f"{name}.bad_magic")
            expect(HDR_ELF, (0, tid, magic, cls + 1, endian, ver), 103, f"{name}.bad_class")
            expect(HDR_ELF, (0, tid, magic, cls, 2, ver), 104, f"{name}.bad_endian")
            expect(HDR_ELF, (0, tid, magic, cls, endian, 2), 105, f"{name}.bad_ver")
            expect(HDR_ELF, (12, tid, etype + 1, ehsize, phent, shent), 110, f"{name}.bad_etype")
            expect(HDR_ELF, (12, tid, etype, ehsize + 4, phent, shent), 107, f"{name}.bad_ehsize")
            expect(HDR_ELF, (12, tid, etype, ehsize, phent + 8, shent), 108, f"{name}.bad_phent")
            expect(HDR_ELF, (12, tid, etype, ehsize, phent, shent + 8), 108, f"{name}.bad_shent")
            expect(HDR_ELF, (13, tid, magic, cve, sizes, 1), 109, f"{name}.bad_zerolibc_needed")
            expect(HDR_ELF, (13, tid, magic, cve, sizes, 100), 109, f"{name}.bad_zerolibc_interp")
            expect(HDR_ELF, (15, tid, abi_ptr + 1, abi_endian, abi_conv, abi_align), 111, f"{name}.bad_abi_pair")

        # Standalone zero-libc invariant check
        expect(HDR_ELF, (11, 0, 0, 0), 0, "zero_libc.ok")
        expect(HDR_ELF, (11, 1, 0, 0), 109, "zero_libc.interp")
        expect(HDR_ELF, (11, 0, 1, 0), 109, "zero_libc.dyn")
        expect(HDR_ELF, (11, 0, 0, 1), 109, "zero_libc.needed")

        # Unknown target IDs & unknown op (fail-closed)
        for bad_tid in (0, 4, 99):
            expect(HDR_ELF, (0, bad_tid, ELF_MAGIC, 2, 1, 1), 101, f"bad_tid_{bad_tid}.core")
            expect(HDR_ELF, (1, bad_tid), 0, f"bad_tid_{bad_tid}.format_id")
            expect(HDR_ELF, (2, bad_tid), 0, f"bad_tid_{bad_tid}.magic")
            expect(HDR_ELF, (6, bad_tid), -1, f"bad_tid_{bad_tid}.e_type")
            expect(HDR_ELF, (7, bad_tid), -1, f"bad_tid_{bad_tid}.e_machine")
            expect(HDR_ELF, (12, bad_tid, 2, 64, 56, 64), 101, f"bad_tid_{bad_tid}.layout")
            expect(HDR_ELF, (14, bad_tid, 0), -1, f"bad_tid_{bad_tid}.emit")

        # Negative target_id must fail closed
        rc_neg, out_neg = run_elf_raw(HDR_ELF, 0, -1, ELF_MAGIC, 2, 1, 1)
        if rc_neg != 0 or out_neg == 101:
            passed += 1
        else:
            failed += 1
            print(f"FAIL bad_tid_-1.core: rc={rc_neg} out={out_neg}")

        expect(HDR_ELF, (14, 1, 99), -1, "emit.bad_field")
        expect(HDR_ELF, (99, 1, 0, 0, 0, 0), 201, "bad_op")

        print(f"FN_COUNT={fn_count} MAX_ARGS={max_args} CROSS_STD_DUPS={cross_dups}")
        print(f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} ELF_BYTES={HDR_ELF.stat().st_size} ELF_SHA12={h1[:12]}")
        print(f"ROUNDTRIP_TARGET_ABI=PASS")
        print(f"TESTS: {passed}/{passed + failed} PASS (FAIL={failed})")
        if failed != 0:
            raise SystemExit(1)
    finally:
        for p in (HDR_ELF, HDR_DET, ABI_ELF):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
