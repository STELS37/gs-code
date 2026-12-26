#!/usr/bin/env python3
"""Verify benchmarks/agentic-arena/arena_metric.gs (Phase 5) without committing any derived .elf to Git."""
import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STD_DIR = ROOT / "std"
TARGET_GS = ROOT / "benchmarks" / "agentic-arena" / "arena_metric.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"
ELF_PATH = Path("/tmp/gs_phase5_arena_scorer.elf")
ELF_DET = Path("/tmp/gs_phase5_arena_scorer_det.elf")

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


def check_moratorium() -> tuple[str, int]:
    test_paths = "benchmarks/agentic-arena/arena_metric.gs\nscripts/test-phase5-arena-scorer.py\nscripts/gs-test-all.sh\n"
    res = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input=test_paths,
        capture_output=True,
        text=True,
        timeout=15,
    )
    if res.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res.stdout:
        raise RuntimeError(f"MORATORIUM_CHECK_FAIL: {res.stdout}\n{res.stderr}")
    elf_files = sum(1 for line in test_paths.splitlines() if line.strip().endswith(".elf"))
    return "PHASE0_MORATORIUM_OK", elf_files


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

        def expect_fail_closed(args: tuple[int, ...], want: int, label: str) -> None:
            nonlocal passed, failed
            rc, got = run_elf_raw(*args)
            if rc != 0 or got == want:
                passed += 1
            else:
                failed += 1
                print(f"FAIL {label}: rc={rc} got={got} want={want}")

        # op=0 validate_run positive
        expect((0, 54, 54, 0, 1, 1), 0, "validate.full_pass")
        expect((0, 48, 54, 2, 1, 1), 0, "validate.partial_with_defects")
        expect((0, 0, 54, 54, 1, 1), 0, "validate.zero_pass")
        expect((0, 1, 1, 0, 1, 1), 0, "validate.single_task")

        # op=0 validate_run fail-closed negative
        expect((0, 0, 0, 0, 1, 1), 101, "validate.zero_total")
        expect((0, 55, 55, 0, 1, 1), 101, "validate.over_54_tasks")
        expect((0, 55, 54, 0, 1, 1), 101, "validate.passed_gt_total")
        expect_fail_closed((0, -1, 54, 0, 1, 1), 101, "validate.passed_neg")
        expect_fail_closed((0, 54, 54, -1, 1, 1), 103, "validate.defects_neg")
        expect((0, 54, 54, 55, 1, 1), 103, "validate.defects_gt_total")
        expect((0, 54, 54, 0, 0, 1), 104, "validate.det_build_fail")
        expect((0, 54, 54, 0, 1, 0), 104, "validate.det_exec_fail")
        expect((0, 54, 54, 0, 2, 1), 104, "validate.det_build_bad")

        # op=1 pass_at_1_bp
        expect((1, 54, 54), 10000, "pass1.100pct")
        expect((1, 27, 54), 5000, "pass1.50pct")
        expect((1, 0, 54), 0, "pass1.0pct")
        expect((1, 45, 54), 8333, "pass1.45_54")
        expect((1, 10, 0), -1, "pass1.zero_total")
        expect((1, 55, 54), -1, "pass1.gt_total")
        expect_fail_closed((1, -1, 54), -1, "pass1.neg_passed")

        # op=2 token_ratio_bp
        expect((2, 800, 1000), 8000, "tok_ratio.gs_better")
        expect((2, 1000, 1000), 10000, "tok_ratio.tie")
        expect((2, 1250, 1000), 12500, "tok_ratio.gs_higher")
        expect((2, 0, 1000), -1, "tok_ratio.zero_gs")
        expect((2, 800, 0), -1, "tok_ratio.zero_base")
        expect_fail_closed((2, -5, 1000), -1, "tok_ratio.neg_gs")

        # op=3 defect_rate_bp
        expect((3, 0, 648), 0, "defect_rate.zero")
        expect((3, 324, 648), 5000, "defect_rate.half")
        expect((3, 648, 648), 10000, "defect_rate.all")
        expect((3, 1, 0), -1, "defect_rate.zero_runs")
        expect((3, 649, 648), -1, "defect_rate.gt_runs")
        expect_fail_closed((3, -1, 648), -1, "defect_rate.neg")

        # op=4 det_replay_ok
        expect((4, 1, 1), 1, "det.ok")
        expect((4, 0, 1), 0, "det.build_miss")
        expect((4, 1, 0), 0, "det.exec_miss")
        expect((4, 0, 0), 0, "det.both_miss")
        expect((4, 2, 1), 0, "det.invalid_val")

        # op=5 min_wave_runs
        expect((5, 54, 4, 3), 648, "wave.min_54x4x3")
        expect((5, 54, 4, 4), 864, "wave.4_models")
        expect((5, 0, 4, 3), -1, "wave.zero_tasks")
        expect_fail_closed((5, 54, -1, 3), -1, "wave.neg_langs")

        # op=6 check_wave
        expect((6, 54, 4, 3, 648), 0, "check_wave.ok_exact")
        expect((6, 54, 4, 4, 864), 0, "check_wave.ok_larger")
        expect((6, 53, 4, 3, 636), 101, "check_wave.too_few_tasks")
        expect((6, 54, 3, 3, 486), 105, "check_wave.too_few_langs")
        expect((6, 54, 4, 2, 432), 105, "check_wave.too_few_models")
        expect((6, 54, 4, 3, 647), 105, "check_wave.under_sampled")

        # op=7 validate_tokens
        expect((7, 100, 200), 0, "val_tok.ok")
        expect((7, 0, 200), 102, "val_tok.zero_gs")
        expect((7, 100, 0), 102, "val_tok.zero_base")
        expect_fail_closed((7, -1, 200), 102, "val_tok.neg_gs")

        # op=8 score_strict
        expect((8, 54, 54, 0, 1, 1), 0, "strict.perfect")
        expect((8, 53, 54, 0, 1, 1), 106, "strict.missed_task")
        expect((8, 54, 54, 1, 1, 1), 106, "strict.has_defect")
        expect((8, 54, 54, 0, 0, 1), 104, "strict.det_fail")
        expect((8, 55, 54, 0, 1, 1), 101, "strict.bad_count")
        expect((8, 54, 54, 55, 1, 1), 103, "strict.bad_defect")

        # op=9 efficiency_winner
        expect((9, 800, 1000), 1, "winner.gs")
        expect((9, 1000, 1000), 0, "winner.tie")
        expect((9, 1200, 1000), 2, "winner.base")
        expect((9, 0, 1000), -1, "winner.invalid")

        # unknown op
        expect((99, 0, 0, 0, 0, 0), 201, "bad_op")

        moratorium_status, elf_files = check_moratorium()

        print(f"FN_COUNT={fn_count} MAX_ARGS={max_args} CROSS_STD_DUPS={cross_dups}")
        print(f"DET=true INTERP={i} DYN_SEC={d} NEEDED={n} ELF_BYTES={ELF_PATH.stat().st_size} ELF_SHA12={h1[:12]}")
        print(f"MORATORIUM={moratorium_status} elf_files={elf_files}")
        print(f"TESTS: {passed}/{passed + failed} PASS (FAIL={failed})")
        if failed != 0:
            raise SystemExit(1)
    finally:
        for p in (ELF_PATH, ELF_DET):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
