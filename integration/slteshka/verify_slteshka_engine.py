#!/usr/bin/env python3
"""Differential parity, determinism, and zero-libc audit for persistent Slteshka pure-GS engine."""

from concurrent.futures import ThreadPoolExecutor
import struct
import subprocess
import sys
import time
from pathlib import Path

BASE = Path(__file__).resolve().parent
ELF = BASE / "slteshka_security_engine.elf"
CACHE_ELF = Path("/srv/projects/gs-code/.gs-cache/.verify.woN0yq/slteshka.1.elf")
CACHE_ZERO = Path("/srv/projects/gs-code/.gs-cache/.verify.woN0yq/slteshka.zero.in")
CACHE_NZ = Path("/srv/projects/gs-code/.gs-cache/.verify.woN0yq/slteshka.nz.in")

FLAG_V22_V102 = 6917529027641081856  # (1 << 62) | (1 << 61)
FLAG_BIT61 = 2305843009213693952     # (1 << 61)
ENFORCE_BIT = 32768                  # 1 << 15


def run_elf(binary: Path, args: list[int]) -> int:
    payload = struct.pack("<15q", *args)
    res = subprocess.run(
        [str(binary)],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={},
        check=True,
    )
    if len(res.stdout) != 8:
        raise RuntimeError(f"Expected 8 bytes stdout from {binary}, got {len(res.stdout)}")
    return struct.unpack("<q", res.stdout)[0]


def make_vec(**overrides: int) -> list[int]:
    v = [0] * 15
    mapping = {
        "rbac": 0, "quota": 1, "quorum": 2,
        "g1_4": 3, "g5_8": 4, "g9_12": 5,
        "v10": 6, "v12": 7, "v14": 8,
        "v16": 9, "v18": 10, "v20": 11,
        "v22": 12, "v24": 13, "v26": 14,
    }
    for k, val in overrides.items():
        v[mapping[k]] = val
    return v


def check_case(case: tuple[str, list[int], int | None], has_cache_elf: bool) -> tuple[str, int, float]:
    name, vec, exact_expected = case
    t0 = time.perf_counter()
    got = run_elf(ELF, vec)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    if exact_expected is not None:
        assert got == exact_expected, f"{name}: expected {exact_expected}, got {got}"
    if has_cache_elf:
        ref = run_elf(CACHE_ELF, vec)
        assert got == ref, f"Parity mismatch vs cached ELF on {name}: got={got} ref={ref}"
    return name, got, dt_ms


def main() -> int:
    assert ELF.is_file(), f"Missing {ELF}"
    # 1. Hygiene checks
    js_files = [p for p in BASE.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs")]
    bk_files = [p for p in BASE.rglob("*") if p.is_file() and ".mcpbackup" in p.name]
    assert len(js_files) == 0, f"Forbidden JS/MJS files: {js_files}"
    assert len(bk_files) == 0, f"Forbidden backup files: {bk_files}"

    # 2. Static ELF64 audit via readelf
    re_out = subprocess.check_output(["readelf", "-l", "-d", str(ELF)], text=True)
    assert "INTERP" not in re_out, "ELF must not contain PT_INTERP"
    assert "There is no dynamic section" in re_out, "ELF must not contain a dynamic section"

    # 3. Core spec & differential parity vectors
    cases: list[tuple[str, list[int], int | None]] = [
        ("zero_all", make_vec(), None),
        ("neg_v22", make_vec(v22=-1), 99000),
        ("neg_v24", make_vec(v24=-1), 99000),
        ("neg_v26", make_vec(v26=-1), 99000),
        ("neg_all_ext", make_vec(v22=-5, v24=-10, v26=-99), 99000),
        ("bit61_only_no_v102", make_vec(v22=FLAG_BIT61 | 512, quorum=ENFORCE_BIT), None),
        ("v102_b1_e1", make_vec(v22=FLAG_V22_V102 | (1 << 9), quorum=ENFORCE_BIT), None),
        ("v102_b1_e0", make_vec(v22=FLAG_V22_V102 | (1 << 9), quorum=0), None),
        ("v102_b2_e1", make_vec(v22=FLAG_V22_V102 | (2 << 9), quorum=ENFORCE_BIT), None),
        ("v102_b2_e0", make_vec(v22=FLAG_V22_V102 | (2 << 9), quorum=0), None),
        ("v101_b1_e1", make_vec(v22=FLAG_V22_V102 | (1 << 11), quorum=ENFORCE_BIT), None),
        ("v101_b2_e1", make_vec(v22=FLAG_V22_V102 | (2 << 11), quorum=ENFORCE_BIT), None),
        ("v100_b1_e1", make_vec(v22=FLAG_V22_V102 | (1 << 13), quorum=ENFORCE_BIT), None),
    ]
    if CACHE_ZERO.is_file():
        cases.append(("cache_zero_in", list(struct.unpack("<15q", CACHE_ZERO.read_bytes())), None))
    if CACHE_NZ.is_file():
        cases.append(("cache_nz_in", list(struct.unpack("<15q", CACHE_NZ.read_bytes())), None))

    has_cache_elf = CACHE_ELF.is_file()
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda c: check_case(c, has_cache_elf), cases))

    # Determinism check: re-run zero_all and cache_nz_in (if present)
    sample_outputs = {name: val for name, val, _ in results}
    assert run_elf(ELF, make_vec()) == sample_outputs["zero_all"], "Non-deterministic zero_all"
    if CACHE_NZ.is_file():
        nz_vec = list(struct.unpack("<15q", CACHE_NZ.read_bytes()))
        assert run_elf(ELF, nz_vec) == sample_outputs["cache_nz_in"], "Non-deterministic cache_nz_in"

    avg_ms = sum(dt for _, _, dt in results) / len(results)
    print(f"PARITY_CASES={len(results)}/{len(cases)} PASS")
    print("DET_RUNS=true")
    print(f"ELF_BYTES={ELF.stat().st_size}")
    print("INTERP=0 DYN_SEC=0 NEEDED=0 ZERO_LIBC=true")
    print("JS_MJS_COUNT=0 MCPBACKUP_COUNT=0")
    print(f"CACHE_ELF_PARITY={'true' if has_cache_elf else 'skipped'}")
    print(f"MEAN_LAT_MS={avg_ms:.2f}")
    for k in ("zero_all", "neg_v22", "bit61_only_no_v102", "v102_b1_e1", "v102_b1_e0", "v102_b2_e1", "v102_b2_e0", "v101_b1_e1", "cache_nz_in"):
        if k in sample_outputs:
            print(f"SAMPLE {k}={sample_outputs[k]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
