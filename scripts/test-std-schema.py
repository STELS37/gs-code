#!/usr/bin/env python3
"""Verify std/schema.gs without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_GS = ROOT / "std" / "schema.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
ELF_PATH = Path("/tmp/gs_schema_test.elf")
ELF_DET = Path("/tmp/gs_schema_test_det.elf")


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_static_contract(src: str) -> tuple[int, int]:
    fns = re.findall(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", src, re.M)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        dups = sorted({n for n in names if names.count(n) > 1})
        raise RuntimeError(f"DUPLICATE_FN_NAMES: {dups}")
    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6 args")
        max_args = max(max_args, argc)
    return len(names), max_args



def resolve_gen_dir() -> Path:
    for cand in (
        ROOT / ".gs-cache" / "cas",
        ROOT / "bootstrap" / "stages",
        ROOT / "selfhost-pure-gs" / "gen",
    ):
        if (cand / "native-source-inventory-builder-linux.elf").is_file():
            return cand
    return ROOT / "bootstrap" / "stages"


def compile_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(SCHEMA_GS), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        env={**os.environ, "GS_SELFHOST_GEN_DIR": str(resolve_gen_dir())},
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"compile failed: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_elf(op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(ELF_PATH)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {(op, a, b, c, d, e)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def main() -> None:
    try:
        src = SCHEMA_GS.read_text()
        fn_count, max_args = check_static_contract(src)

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

        # (fmt, max_bytes, max_depth, max_keys)
        formats = [
            ("INI", 1, 65536, 2, 4096),
            ("JSON", 2, 1048576, 32, 16384),
            ("YAML", 3, 262144, 16, 8192),
            ("TOML", 4, 262144, 8, 4096),
            ("ENV", 5, 65536, 1, 1024),
        ]

        for label, fmt, mb, md, mk in formats:
            # Metadata queries
            expect((1, fmt), mb, f"{label}.max_bytes")
            expect((2, fmt), md, f"{label}.max_depth")
            expect((3, fmt), mk, f"{label}.max_keys")
            # Positive validate
            expect((0, fmt, 128, 256, 4, md * 1000 + 0), 0, f"{label}.ok")
            # Fail-closed negatives
            expect((0, fmt, 0, 256, 4, 0), 102, f"{label}.zero_bytes")
            expect((0, fmt, 300, 256, 4, 0), 102, f"{label}.truncated")
            expect((0, fmt, mb + 1, mb + 10, 4, 0), 102, f"{label}.too_big")
            expect((0, fmt, 128, 256, mk + 1, 0), 103, f"{label}.too_many_keys")
            expect((0, fmt, 128, 256, 4, (md + 1) * 1000), 104, f"{label}.too_deep")
            expect((0, fmt, 128, 256, 4, 1), 105, f"{label}.struct_err")
            expect((0, fmt, 128, 256, 4, 2), 106, f"{label}.forbidden_flag")

        # Unknown format & op
        expect((0, 0, 10, 20, 1, 0), 101, "bad_fmt_0")
        expect((0, 6, 10, 20, 1, 0), 101, "bad_fmt_6")
        expect((99, 1, 10, 20, 1, 0), 201, "bad_op")

        # Declarative range & required-keys rules
        expect((4, 50, 1, 100), 0, "range.ok")
        expect((4, 0, 1, 100), 107, "range.low")
        expect((4, 101, 1, 100), 107, "range.high")
        expect((4, 50, 100, 1), 107, "range.inverted")
        expect((5, 5, 1, 10), 0, "keys.ok")
        expect((5, 0, 1, 10), 103, "keys.low")
        expect((5, 11, 1, 10), 103, "keys.high")

        print(f"FN_COUNT={fn_count} MAX_ARGS={max_args} DUP_FNS=0")
        print(f"DET=true INTERP=0 DYN_SEC=0 NEEDED=0 ELF_BYTES={ELF_PATH.stat().st_size} ELF_SHA12={h1[:12]}")
        print(f"TESTS: {passed}/{passed + failed} PASS (FAIL={failed})")
        if failed != 0:
            raise SystemExit(1)
    finally:
        for p in (ELF_PATH, ELF_DET):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
