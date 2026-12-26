#!/usr/bin/env python3
"""Verify integration/e2e-contracts/office_exact_contract.gs (GS-MASTER-MATH-OFFICE-EXACT-MEMBERSHIP-DEPS).

Compiles into /tmp/ with 2x deterministic SHA-256 check, verifies zero-libc,
runs all positive and real counterexample proofs under env -i PATH="",
and removes all temporary binaries in finally:. Zero .elf written to Git.
"""
from __future__ import annotations

import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_GS = ROOT / "integration" / "e2e-contracts" / "office_exact_contract.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
ELF_A = Path("/tmp/gs_office_exact_contract_a.elf")
ELF_B = Path("/tmp/gs_office_exact_contract_b.elf")

MASK31 = 2147483647
FNV_PRIME = 16777619
DOMAIN_ROW = 1329939282
DOMAIN_CHAIN = 1329939267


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
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc} > 6")
        max_args = max(max_args, argc)

    # Check zero collision of non-main helper names across std/*.gs
    my_helpers = {n for n in names if n != "main"}
    for other in sorted((ROOT / "std").glob("*.gs")):
        if other == SRC_GS:
            continue
        other_fns = set(re.findall(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(", other.read_text(), re.M))
        coll = my_helpers & other_fns
        if coll:
            raise RuntimeError(f"STD_FN_COLLISION with {other.name}: {sorted(coll)}")
    return len(names), max_args


def compile_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(SRC_GS), str(out_path), "--regions", "0", "--scalars", "6"],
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


def run_elf(op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(ELF_A)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0:
        raise RuntimeError(f"unexpected rc={res.returncode} for {(op, a, b, c, d, e)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def ref_row_tag(row_id: int, source_id: int, ccy: int, amount_minor: int) -> int:
    def mix(acc: int, val: int) -> int:
        return ((acc ^ val) * FNV_PRIME) & MASK31

    h = DOMAIN_ROW
    for v in (row_id, source_id, ccy, amount_minor):
        h = mix(h, v)
    return 1 if h == 0 else h


def ref_multiset(tags: list[int]) -> int:
    acc = 0
    for t in tags:
        s = (acc & MASK31) + (t & MASK31)
        acc = s - MASK31 if s >= MASK31 else s
    return acc


def ref_chain(tags: list[int]) -> int:
    h = 0
    for t in tags:
        base = DOMAIN_CHAIN if h == 0 else h
        h = (((base * FNV_PRIME) & MASK31) ^ t) & MASK31
        if h == 0:
            h = 1
    return h


def expect_eq(label: str, got: int, want: int) -> None:
    if got != want:
        raise AssertionError(f"FAIL {label}: got={got} want={want}")


def main() -> None:
    checks = 0
    try:
        src = SRC_GS.read_text()
        fn_count, max_args = check_static_contract(src)

        compile_gs(ELF_A)
        compile_gs(ELF_B)
        h1, h2 = sha256_file(ELF_A), sha256_file(ELF_B)
        if h1 != h2:
            raise RuntimeError(f"NON_DET_BUILD: {h1} != {h2}")

        interp, dyn, needed = check_zero_libc(ELF_A)
        if (interp, dyn, needed) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={interp} DYN={dyn} NEEDED={needed}")

        # --- 1. Row Membership & Source Identity (exact sum-preserving counterexamples) ---
        r1 = (101, 1001, 840, 50000)
        r2 = (102, 1002, 840, 50000)
        t1 = run_elf(0, *r1)
        t2 = run_elf(0, *r2)
        expect_eq("row_tag_r1_parity", t1, ref_row_tag(*r1))
        expect_eq("row_tag_r2_parity", t2, ref_row_tag(*r2))
        checks += 2

        ms_orig = run_elf(1, run_elf(1, 0, t1), t2)
        expect_eq("multiset_orig_parity", ms_orig, ref_multiset([t1, t2]))
        ms_comm = run_elf(1, run_elf(1, 0, t2), t1)
        expect_eq("multiset_commutative", ms_comm, ms_orig)
        # Duplicate rows do NOT cancel out (unlike XOR)
        ms_dup = run_elf(1, run_elf(1, 0, t1), t1)
        assert ms_dup != 0 and ms_dup != ms_orig, f"duplicate cancellation: {ms_dup}"
        checks += 3

        # Exact-match pass
        expect_eq("membership_ok", run_elf(4, 0, 2, 2, ms_orig, ms_orig), 0)
        # Sum mismatch (diff = 1)
        expect_eq("membership_sum_mismatch", run_elf(4, 1, 2, 2, ms_orig, ms_orig), 101)
        # Count mismatch (same sum diff=0)
        expect_eq("membership_count_mismatch", run_elf(4, 0, 2, 3, ms_orig, ms_orig), 102)
        checks += 3

        # Counterexample A: Sum-preserving & count-preserving row substitution!
        # (101,1001,50000)+(102,1002,50000) = 100000 vs (101,1001,40000)+(103,1003,60000) = 100000
        s1 = (101, 1001, 840, 40000)
        s2 = (103, 1003, 840, 60000)
        assert (r1[3] + r2[3]) == (s1[3] + s2[3]) == 100000
        ms_sub = run_elf(1, run_elf(1, 0, run_elf(0, *s1)), run_elf(0, *s2))
        expect_eq("ce_sum_preserving_row_substitution", run_elf(4, 0, 2, 2, ms_orig, ms_sub), 103)
        checks += 1

        # Counterexample B: Source identity swap (identical row_id, ccy, amount, sum, count)
        r2_bad_src = (102, 9999, 840, 50000)
        ms_src_swap = run_elf(1, run_elf(1, 0, t1), run_elf(0, *r2_bad_src))
        expect_eq("ce_source_identity_swap", run_elf(4, 0, 2, 2, ms_orig, ms_src_swap), 103)
        checks += 1

        # Counterexample C: Silent row permutation (same sum, count, multiset; wrong order)
        ch_orig = run_elf(2, run_elf(2, 0, t1), t2)
        ch_swap = run_elf(2, run_elf(2, 0, t2), t1)
        expect_eq("chain_parity", ch_orig, ref_chain([t1, t2]))
        expect_eq("ordered_report_ok", run_elf(5, ms_orig, ms_orig, ch_orig, ch_orig), 0)
        expect_eq("ce_row_permutation", run_elf(5, ms_orig, ms_comm, ch_orig, ch_swap), 104)
        expect_eq("ordered_bad_tag", run_elf(5, 0, ms_orig, ch_orig, ch_orig), 105)
        checks += 4

        # --- 2. Currency Discipline ---
        expect_eq("ccy_usd_usd_ok", run_elf(6, 840, 840, 12500, 7500), 0)
        expect_eq("ccy_rub_rub_ok", run_elf(6, 643, 643, 50000, -10000), 0)
        expect_eq("ce_ccy_mixed_usd_eur", run_elf(6, 840, 978, 10000, 10000), 202)
        expect_eq("ce_ccy_mixed_rub_cny", run_elf(6, 643, 156, 100, 200), 202)
        expect_eq("ce_ccy_invalid_code", run_elf(6, 999, 999, 100, 100), 201)
        expect_eq("ce_ccy_amount_overflow", run_elf(6, 840, 840, 999999999999, 1), 203)
        checks += 6

        # --- 3. Action Ordering & Causal Dependencies ---
        for step in range(1, 6):
            expect_eq(f"order_step_{step}_to_{step+1}", run_elf(7, step, step + 1, step * 10, (step + 1) * 10), 0)
            checks += 1
        expect_eq("ce_order_skip_1_to_3", run_elf(7, 1, 3, 10, 20), 303)
        expect_eq("ce_order_backward_4_to_1", run_elf(7, 4, 1, 40, 50), 303)
        expect_eq("ce_order_dup_seq", run_elf(7, 1, 2, 10, 10), 302)
        expect_eq("ce_order_regress_seq", run_elf(7, 1, 2, 10, 9), 302)
        expect_eq("ce_order_invalid_step", run_elf(7, 0, 1, 1, 2), 301)
        expect_eq("dep_satisfied_ok", run_elf(8, 0b0111, 0b1111), 0)
        expect_eq("ce_dep_missing", run_elf(8, 0b0111, 0b0101), 304)
        checks += 7

        # --- 4. Revision & Context Isolation ---
        expect_eq("rev_active_strict_ok", run_elf(9, 5, 5, 5, 5, 1), 0)
        expect_eq("rev_old_open_pinned_ok", run_elf(9, 5, 4, 4, 4, 0), 0)
        expect_eq("ce_rev_stale_strict", run_elf(9, 5, 4, 4, 4, 1), 402)
        expect_eq("ce_rev_ctx_leakage", run_elf(9, 5, 4, 5, 4, 0), 403)
        expect_eq("ce_rev_snap_leakage", run_elf(9, 5, 4, 4, 5, 0), 403)
        expect_eq("ce_rev_future_unactivated", run_elf(9, 5, 6, 6, 6, 0), 404)
        expect_eq("ce_rev_invalid_zero", run_elf(9, 5, 0, 0, 0, 1), 401)
        checks += 7

        # --- 5. Two-Phase Atomic Commit Receipt ---
        expect_eq("commit_atomic_ok", run_elf(10, 5, 5, 5, 1, 1), 0)
        expect_eq("ce_commit_partial_stage", run_elf(10, 5, 4, 4, 1, 1), 502)
        expect_eq("ce_commit_partial_write", run_elf(10, 5, 5, 4, 1, 1), 503)
        expect_eq("ce_commit_no_fsync", run_elf(10, 5, 5, 5, 0, 1), 504)
        expect_eq("ce_commit_non_atomic_rename", run_elf(10, 5, 5, 5, 1, 0), 505)
        expect_eq("ce_commit_receipt_mismatch", run_elf(11, 5, 5, 1, 1, 0), 506)
        expect_eq("ce_commit_invalid_zero", run_elf(10, 0, 0, 0, 1, 1), 501)
        checks += 7

        # --- 6. Unified Gate & Unknown Op ---
        expect_eq("gate_all_ok", run_elf(12, 0, 0, 0, 0, 0), 0)
        expect_eq("gate_fail_membership", run_elf(12, 103, 0, 0, 0, 0), 103)
        expect_eq("gate_fail_currency", run_elf(12, 0, 202, 0, 0, 0), 202)
        expect_eq("gate_fail_order", run_elf(12, 0, 0, 303, 0, 0), 303)
        expect_eq("gate_fail_rev", run_elf(12, 0, 0, 0, 403, 0), 403)
        expect_eq("gate_fail_commit", run_elf(12, 0, 0, 0, 0, 503), 503)
        expect_eq("unknown_op", run_elf(99, 0, 0, 0, 0, 0), 901)
        checks += 7

        print(
            f"PASS std-office-exact-contract: fns={fn_count} max_args={max_args} "
            f"checks={checks}/{checks} det_sha256={h1[:16]} "
            f"zero_libc=0/0/0 elf_size={ELF_A.stat().st_size}"
        )
    finally:
        for p in (ELF_A, ELF_B):
            if p.exists():
                p.unlink()


if __name__ == "__main__":
    main()
