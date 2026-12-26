#!/usr/bin/env python3
"""Verify std/target_abi.gs (Phase 5) without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
TARGET_GS = STD_DIR / "target_abi.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
ELF_PATH = Path("/tmp/gs_phase5_target_abi.elf")
ELF_DET = Path("/tmp/gs_phase5_target_abi_det.elf")

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_static_contract() -> tuple[int, int, int]:
    src = TARGET_GS.read_text()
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

    # Check 0 duplicate std_target_abi_* / non-main function names against all std/*.gs
    my_public = {n for n in names if n != "main"}
    cross_dups = []
    for p in sorted(STD_DIR.glob("*.gs")):
        if p == TARGET_GS:
            continue
        other_names = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other_names
        if overlap:
            cross_dups.append((p.name, sorted(overlap)))
    if cross_dups:
        raise RuntimeError(f"CROSS_STD_DUPLICATES: {cross_dups}")

    return len(names), max_args, len(cross_dups)


def compile_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(TARGET_GS), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_elf_raw(op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> tuple[int, int]:
    res = subprocess.run(
        [str(ELF_PATH)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    out = struct.unpack("<q", res.stdout[:8])[0] if len(res.stdout) >= 8 else -999999
    return res.returncode, out


def run_elf(op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    rc, out = run_elf_raw(op, a, b, c, d, e)
    if rc != 0:
        raise RuntimeError(f"unexpected rc={rc} for {(op, a, b, c, d, e)}")
    return out


def main() -> None:
    try:
        fn_count, max_args, cross_dups = check_static_contract()

        compile_gs(ELF_PATH)
        compile_gs(ELF_DET)
        h1, h2 = sha256_file(ELF_PATH), sha256_file(ELF_DET)
        if h1 != h2:
            raise RuntimeError(f"NON_DET: {h1} != {h2}")
        i, d, n = check_zero_libc(ELF_PATH)
        if (i, d, n) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={i} DYN={d} NEEDED={n}")

        passed = 0
        failed = 0

        def expect(args: tuple[int, ...], want: int, label: str) -> None:
            nonlocal passed, failed
            got = run_elf(*args)
            if got == want:
                passed += 1
            else:
                failed += 1
                print(f"FAIL {label}: got={got} want={want}")

        # (name, id, ptr_bits, endian, conv, align, hw_reg_args, elf_machine, page_size)
        targets = [
            ("x86_64-linux", 1, 64, 1, 1, 16, 6, 62, 4096),
            ("aarch64-linux", 2, 64, 1, 2, 16, 8, 183, 4096),
            ("wasm32-wasi", 3, 32, 1, 3, 8, 0, 0, 65536),
        ]

        for name, tid, ptr, endian, conv, align, hw_args, mach, page in targets:
            # Metadata queries
            expect((1, tid), ptr, f"{name}.ptr")
            expect((2, tid), endian, f"{name}.endian")
            expect((3, tid), conv, f"{name}.conv")
            expect((4, tid), align, f"{name}.align")
            expect((5, tid), hw_args, f"{name}.hw_args")
            expect((6, tid), mach, f"{name}.elf_machine")
            expect((7, tid), page, f"{name}.page_size")
            expect((8, tid), 6, f"{name}.gs_arg_cap")

            # Positive full validate (max align + max GS args)
            expect((0, tid, ptr, endian, conv, align * 100 + 6), 0, f"{name}.validate.ok_max")
            expect((0, tid, ptr, endian, conv, 8 * 100 + 0), 0, f"{name}.validate.ok_min")

            # Standalone alignment & arg-count positive checks
            expect((9, tid, align), 0, f"{name}.align.ok")
            expect((10, tid, 6), 0, f"{name}.args.ok")

            # Fail-closed negative checks
            expect((0, tid, 128, endian, conv, align * 100 + 6), 102, f"{name}.bad_ptr")
            expect((0, tid, ptr, 2, conv, align * 100 + 6), 103, f"{name}.bad_endian")
            expect((0, tid, ptr, endian, 9, align * 100 + 6), 104, f"{name}.bad_conv")
            expect((0, tid, ptr, endian, conv, (align * 2) * 100 + 6), 105, f"{name}.align_too_big")
            expect((0, tid, ptr, endian, conv, 3 * 100 + 6), 105, f"{name}.align_non_pow2")
            expect((0, tid, ptr, endian, conv, align * 100 + 7), 106, f"{name}.argc_over_cap")
            expect((9, tid, 0), 105, f"{name}.align_zero")
            expect((9, tid, align * 2), 105, f"{name}.align_exceed")
            expect((10, tid, -1), 106, f"{name}.args_neg")
            expect((10, tid, 7), 106, f"{name}.args_7")

        # Negative target_id must fail closed (rc!=0 at runtime or 101 from contract)
        rc_neg, out_neg = run_elf_raw(0, -1, 64, 1, 1, 1606)
        if rc_neg != 0 or out_neg == 101:
            passed += 1
        else:
            failed += 1
            print(f"FAIL bad_tid_-1.validate: rc={rc_neg} out={out_neg}")

        # Unknown target IDs & unknown op (fail-closed)
        for bad_tid in (0, 4, 99):
            expect((0, bad_tid, 64, 1, 1, 1606), 101, f"bad_tid_{bad_tid}.validate")
            expect((1, bad_tid), 0, f"bad_tid_{bad_tid}.ptr")
            expect((5, bad_tid), -1, f"bad_tid_{bad_tid}.hw_args")
            expect((6, bad_tid), -1, f"bad_tid_{bad_tid}.elf_machine")
            expect((8, bad_tid), 0, f"bad_tid_{bad_tid}.gs_arg_cap")
            expect((9, bad_tid, 8), 101, f"bad_tid_{bad_tid}.align")
            expect((10, bad_tid, 1), 101, f"bad_tid_{bad_tid}.args")

        expect((99, 1, 0, 0, 0, 0), 201, "bad_op")

        print(f"FN_COUNT={fn_count} MAX_ARGS={max_args} CROSS_STD_DUPS={cross_dups}")
        print(f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} ELF_BYTES={ELF_PATH.stat().st_size} ELF_SHA12={h1[:12]}")
        print(f"TESTS: {passed}/{passed + failed} PASS (FAIL={failed})")
        if failed != 0:
            raise SystemExit(1)
    finally:
        for p in (ELF_PATH, ELF_DET):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
