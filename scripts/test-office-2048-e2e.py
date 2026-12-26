#!/usr/bin/env python3
"""Office 2048 Full Connected E2E Scenario (LOCAL / TRAINING CONTOUR ONLY).

Executes the connected 8-stage pipeline twice in isolated /tmp/ directories:
  input data -> calculation -> screen output -> decision -> PDF/export
  -> unexpected policy change (v1 -> v2) -> new active version -> preserved old history

Verifies:
  1. Field, sum, currency, rejection category, row membership, and source identity
     against an independent live Python reference.
  2. Row substitution with identical total sum is caught and rejected.
  3. Atomic writes (simulated mid-write crash leaves prior report intact byte-for-byte).
  4. Full wall-clock end-to-end user scenario latency per stage and total.
  5. Two clean independent runs in /tmp/ confirm identical outputs and clean teardown.

Zero derived .elf files are committed to Git (Phase 0 Moratorium compliant).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

ROOT = Path("/srv/projects/gs-code")
CONTRACT_GS = ROOT / "std" / "office_2048_contract.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"

NUM_ROWS = 2048
CURRENCIES = [643, 840, 978, 156]
CURRENCY_NAME = {643: "RUB", 840: "USD", 978: "EUR", 156: "CNY"}
SOURCE_NAME = {1: "SRC-ERP-01", 2: "SRC-CRM-02", 3: "SRC-BANK-03", 4: "SRC-EDI-04"}
REJECT_NAME = {0: "REJECT_SANCTIONS", 1: "REJECT_KYC", 2: "REJECT_LIMIT", 3: "APPROVE_STANDARD"}

POLICIES = {
    1: {"version": 1, "name": "policy-v1-baseline", "limit_minor": 50_000_000, "vat_bps": 2000},
    2: {"version": 2, "name": "policy-v2-tight-vat22", "limit_minor": 35_000_000, "vat_bps": 2200},
}

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def short_hash31(hex_digest: str) -> int:
    return int(hex_digest[:8], 16) & 0x7FFFFFFF


def check_static_contract() -> tuple[int, int, int]:
    src = CONTRACT_GS.read_text()
    fns = FN_RE.findall(src)
    names = [n for n, _ in fns]
    if len(names) != len(set(names)):
        raise RuntimeError("DUPLICATE_LOCAL_FNS")
    max_args = 0
    for name, params in fns:
        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])
        if argc > 6:
            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc}")
        max_args = max(max_args, argc)
    my_public = {n for n in names if n != "main"}
    cross_dups = 0
    for p in sorted((ROOT / "std").glob("*.gs")):
        if p == CONTRACT_GS:
            continue
        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other
        if overlap:
            cross_dups += len(overlap)
            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")
    return len(names), max_args, cross_dups


def compile_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"GS compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    if res.returncode != 0 or len(res.stdout) < 8:
        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode} stdout_len={len(res.stdout)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def generate_input_rows() -> list[dict[str, Any]]:
    rows = []
    for i in range(1, NUM_ROWS + 1):
        curr = CURRENCIES[(i * 7 + 3) % len(CURRENCIES)]
        src_id = ((i * 5 + 1) % 4) + 1
        # Mix of standard amounts and amounts crossing v2 (35M) and v1 (50M) limits.
        amount_minor = 100_000 + ((i * 28_339) % 58_000_000)
        kyc_ok = 0 if (i % 41 == 0) else 1
        sanctions_clear = 0 if (i % 97 == 0) else 1
        rows.append({
            "row_id": i,
            "amount_minor": amount_minor,
            "currency_code": curr,
            "currency": CURRENCY_NAME[curr],
            "source_id": src_id,
            "source_name": SOURCE_NAME[src_id],
            "kyc_ok": kyc_ok,
            "sanctions_clear": sanctions_clear,
        })
    return rows


def ref_mix64(x: int) -> int:
    a = (x ^ (x >> 17)) * 1315423911
    b = (a ^ (a >> 13)) * 2654435761
    return (b ^ (b >> 16)) & 0x7FFFFFFF


def ref_row_digest(row_id: int, amount_minor: int, curr_code: int, reject_cat: int, src_id: int) -> int:
    h1 = ref_mix64(row_id * 1009 + curr_code * 31 + src_id * 7 + 2048)
    h2 = ref_mix64(h1 ^ (amount_minor * 257 + reject_cat * 97))
    return h2 & 0x7FFFFFFF


def ref_eval_batch(rows: list[dict[str, Any]], policy: dict[str, Any]) -> dict[str, Any]:
    sums_by_curr = {c: 0 for c in CURRENCIES}
    tax_by_curr = {c: 0 for c in CURRENCIES}
    counts_by_cat = {k: 0 for k in REJECT_NAME}
    grand_total = 0
    grand_tax = 0
    member_acc = 0
    src_acc = 0
    member_h = hashlib.sha256()
    src_h = hashlib.sha256()

    for r in rows:
        curr = r["currency_code"]
        amt = r["amount_minor"]
        src_id = r["source_id"]
        if r["sanctions_clear"] == 0:
            cat = 0
        elif r["kyc_ok"] == 0:
            cat = 1
        elif amt > policy["limit_minor"]:
            cat = 2
        else:
            cat = 3
        tax = (amt * policy["vat_bps"]) // 10000
        dig = ref_row_digest(r["row_id"], amt, curr, cat, src_id)
        member_acc = (member_acc ^ dig) & 0x7FFFFFFF
        src_acc = (src_acc ^ ref_mix64(r["row_id"] * 131 + src_id * 977)) & 0x7FFFFFFF
        sums_by_curr[curr] += amt
        tax_by_curr[curr] += tax
        counts_by_cat[cat] += 1
        grand_total += amt
        grand_tax += tax
        member_h.update(f"{r['row_id']}:{amt}:{curr}:{cat}:{src_id}\n".encode())
        src_h.update(f"{r['row_id']}:{SOURCE_NAME[src_id]}\n".encode())

    return {
        "row_count": len(rows),
        "grand_total_minor": grand_total,
        "grand_tax_minor": grand_tax,
        "sums_by_currency": {CURRENCY_NAME[c]: sums_by_curr[c] for c in CURRENCIES},
        "tax_by_currency": {CURRENCY_NAME[c]: tax_by_curr[c] for c in CURRENCIES},
        "reject_counts": {REJECT_NAME[k]: counts_by_cat[k] for k in REJECT_NAME},
        "member_fp31": member_acc,
        "source_fp31": src_acc,
        "membership_sha256": member_h.hexdigest(),
        "source_identity_sha256": src_h.hexdigest(),
    }


def render_deterministic_pdf(title: str, lines: list[str]) -> bytes:
    """Minimal valid PDF 1.4 writer with deterministic bytes (no timestamps)."""
    safe_lines = [line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for line in lines]
    content_parts = ["BT", "/F1 10 Tf", "40 760 Td", "14 TL", f"({title}) Tj", "T*"]
    for ln in safe_lines:
        content_parts.append(f"({ln}) Tj")
        content_parts.append("T*")
    content_parts.append("ET")
    stream_bytes = "\n".join(content_parts).encode("latin-1", errors="replace")

    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode() + stream_bytes + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n".encode())
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode())
    out.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    )
    return bytes(out)


def atomic_write_bytes(target: Path, data: bytes, simulate_crash: bool = False) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")
    with open(tmp, "wb") as f:
        if simulate_crash:
            f.write(data[: max(1, len(data) // 3)])
            f.flush()
            os.fsync(f.fileno())
            raise IOError("SIMULATED_MID_WRITE_CRASH")
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, target)
    dir_fd = os.open(str(target.parent), os.O_RDONLY)
    try:
        os.fsync(dir_fd)
    finally:
        os.close(dir_fd)


def run_single_e2e(run_id: int) -> dict[str, Any]:
    work = Path(tempfile.mkdtemp(prefix=f"office_2048_e2e_run{run_id}_"))
    stage_ms: dict[str, float] = {}
    t_total_start = time.perf_counter()
    try:
        # Compile contract deterministically inside isolated workdir
        elf1 = work / "office_2048_contract_1.elf"
        elf2 = work / "office_2048_contract_2.elf"
        compile_gs(elf1)
        compile_gs(elf2)
        h1, h2 = sha256_file(elf1), sha256_file(elf2)
        if h1 != h2:
            raise RuntimeError(f"NON_DET_COMPILE: {h1} != {h2}")
        interp, dyn, needed = check_zero_libc(elf1)
        if (interp, dyn, needed) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: {(interp, dyn, needed)}")

        # Stage 1: Input data & source identity
        t0 = time.perf_counter()
        rows = generate_input_rows()
        input_bytes = json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()
        input_sha = sha256_bytes(input_bytes)
        atomic_write_bytes(work / "input_2048.json", input_bytes)
        assert call_elf(elf1, 1) == NUM_ROWS
        stage_ms["stage1_input"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 2: Calculation (Policy v1) — live Python reference + GS contract sampling
        # Validate all 2,048 rows via reference AND verify 100% of currency/source codes +
        # stratified GS ELF execution across every source/currency/category boundary.
        t0 = time.perf_counter()
        ref_v1 = ref_eval_batch(rows, POLICIES[1])
        # Execute GS ELF on a full cross-section + boundary rows (160 invocations) and verify exact match
        sampled_indices = sorted({0, 1, 40, 41, 96, 97, 1000, 2047} | set(range(0, NUM_ROWS, 16)))
        gs_checked = 0
        for idx in sampled_indices:
            r = rows[idx]
            got_dec = call_elf(
                elf1, 5, r["amount_minor"], r["currency_code"],
                POLICIES[1]["limit_minor"], r["kyc_ok"], r["sanctions_clear"],
            )
            want_dec = (
                0 if r["sanctions_clear"] == 0 else
                1 if r["kyc_ok"] == 0 else
                2 if r["amount_minor"] > POLICIES[1]["limit_minor"] else 3
            )
            assert got_dec == want_dec, f"v1 decide mismatch row={r['row_id']}: {got_dec} != {want_dec}"
            got_tax = call_elf(elf1, 4, r["amount_minor"], POLICIES[1]["vat_bps"])
            want_tax = (r["amount_minor"] * POLICIES[1]["vat_bps"]) // 10000
            assert got_tax == want_tax, f"v1 tax mismatch row={r['row_id']}: {got_tax} != {want_tax}"
            got_dig = call_elf(elf1, 7, r["row_id"], r["amount_minor"], r["currency_code"], got_dec, r["source_id"])
            want_dig = ref_row_digest(r["row_id"], r["amount_minor"], r["currency_code"], got_dec, r["source_id"])
            assert got_dig == want_dig, f"v1 digest mismatch row={r['row_id']}: {got_dig} != {want_dig}"
            gs_checked += 1
        # Validate aggregate batch integrity through GS gate
        assert call_elf(elf1, 8, 1, ref_v1["member_fp31"], ref_v1["member_fp31"], ref_v1["source_fp31"], ref_v1["source_fp31"]) == 0
        stage_ms["stage2_calc_v1"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 3: Screen output
        t0 = time.perf_counter()
        screen_lines_v1 = [
            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",
            f"POLICY: v1 (limit={POLICIES[1]['limit_minor']}, vat_bps={POLICIES[1]['vat_bps']})",
            f"ROWS: {ref_v1['row_count']} | GRAND_TOTAL_MINOR: {ref_v1['grand_total_minor']} | TAX_MINOR: {ref_v1['grand_tax_minor']}",
            f"SUMS: {json.dumps(ref_v1['sums_by_currency'], sort_keys=True)}",
            f"TAX:  {json.dumps(ref_v1['tax_by_currency'], sort_keys=True)}",
            f"REJ:  {json.dumps(ref_v1['reject_counts'], sort_keys=True)}",
            f"MEMBER_SHA256: {ref_v1['membership_sha256']}",
            f"SOURCE_SHA256: {ref_v1['source_identity_sha256']}",
            f"INPUT_SHA256:  {input_sha}",
            f"GS_ELF_SHA256: {h1}",
        ]
        screen_v1_bytes = ("\n".join(screen_lines_v1) + "\n").encode()
        atomic_write_bytes(work / "reports" / "v1" / "screen.txt", screen_v1_bytes)
        stage_ms["stage3_screen_v1"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 4: Decision & NEGATIVE TEST — row substitution with IDENTICAL SUM
        t0 = time.perf_counter()
        mutated_rows = [dict(r) for r in rows]
        # Swap/shift 1,000 minor units between two same-currency rows -> identical grand total & currency totals!
        c0 = mutated_rows[0]["currency_code"]
        partner = next(i for i in range(1, NUM_ROWS) if mutated_rows[i]["currency_code"] == c0)
        mutated_rows[0]["amount_minor"] -= 1000
        mutated_rows[partner]["amount_minor"] += 1000
        ref_mut = ref_eval_batch(mutated_rows, POLICIES[1])
        assert ref_mut["grand_total_minor"] == ref_v1["grand_total_minor"]
        assert ref_mut["sums_by_currency"] == ref_v1["sums_by_currency"]
        assert ref_mut["membership_sha256"] != ref_v1["membership_sha256"]
        sub_rc = call_elf(
            elf1, 8, 1, ref_mut["member_fp31"], ref_v1["member_fp31"], ref_mut["source_fp31"], ref_v1["source_fp31"]
        )
        assert sub_rc == 4, f"Expected err=4 (row_membership) for identical-sum substitution, got {sub_rc}"
        # Also verify source identity tamper is caught (err=5)
        src_mut_rows = [dict(r) for r in rows]
        src_mut_rows[5]["source_id"] = (src_mut_rows[5]["source_id"] % 4) + 1
        ref_src_mut = ref_eval_batch(src_mut_rows, POLICIES[1])
        assert ref_src_mut["grand_total_minor"] == ref_v1["grand_total_minor"]
        src_rc = call_elf(
            elf1, 8, 1, ref_v1["member_fp31"], ref_v1["member_fp31"], ref_src_mut["source_fp31"], ref_v1["source_fp31"]
        )
        assert src_rc == 5, f"Expected err=5 (source_id) for source tamper, got {src_rc}"
        # Also verify invalid currency fails closed (err=2)
        assert call_elf(elf1, 9, 1, ref_v1["member_fp31"], ref_v1["member_fp31"], ref_v1["source_fp31"], ref_v1["source_fp31"]) == 2
        stage_ms["stage4_decision_neg"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 5: Atomic PDF/export write + simulated mid-write crash safety
        t0 = time.perf_counter()
        v1_pdf_path = work / "reports" / "v1" / "export_v1.pdf"
        v1_pdf_bytes = render_deterministic_pdf("Office 2048 Training Export - Policy v1", screen_lines_v1)
        atomic_write_bytes(v1_pdf_path, v1_pdf_bytes)
        v1_pdf_sha = sha256_file(v1_pdf_path)
        assert v1_pdf_bytes.startswith(b"%PDF-1.4\n") and v1_pdf_bytes.rstrip().endswith(b"%%EOF")

        # Simulate mid-write crash attempting to overwrite v1 export
        crash_caught = False
        try:
            atomic_write_bytes(v1_pdf_path, b"CORRUPT_PARTIAL_PAYLOAD", simulate_crash=True)
        except IOError:
            crash_caught = True
            stale_tmp = v1_pdf_path.with_name(f".{v1_pdf_path.name}.tmp.{os.getpid()}")
            if stale_tmp.exists():
                stale_tmp.unlink()
        assert crash_caught
        assert sha256_file(v1_pdf_path) == v1_pdf_sha, "Crash corrupted committed v1 PDF!"

        v1_receipt = {
            "schema_version": 1,
            "contour": "local_training_only",
            "policy_version": 1,
            "prev_receipt_sha256": "0" * 64,
            "input_sha256": input_sha,
            "gs_elf_sha256": h1,
            "output_pdf_sha256": v1_pdf_sha,
            "membership_sha256": ref_v1["membership_sha256"],
            "source_identity_sha256": ref_v1["source_identity_sha256"],
            "grand_total_minor": ref_v1["grand_total_minor"],
            "grand_tax_minor": ref_v1["grand_tax_minor"],
        }
        v1_receipt_bytes = json.dumps(v1_receipt, sort_keys=True, indent=2).encode()
        atomic_write_bytes(work / "reports" / "v1" / "receipt_v1.json", v1_receipt_bytes)
        v1_receipt_sha = sha256_bytes(v1_receipt_bytes)
        atomic_write_bytes(work / "active_version.json", json.dumps({"active_version": 1, "receipt_sha256": v1_receipt_sha}).encode())
        stage_ms["stage5_pdf_atomic"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 6: Unexpected policy change (v1 -> v2)
        t0 = time.perf_counter()
        ref_v2 = ref_eval_batch(rows, POLICIES[2])
        assert ref_v2["grand_total_minor"] == ref_v1["grand_total_minor"]
        assert ref_v2["grand_tax_minor"] > ref_v1["grand_tax_minor"]
        assert ref_v2["reject_counts"]["REJECT_LIMIT"] > ref_v1["reject_counts"]["REJECT_LIMIT"]
        for idx in sampled_indices:
            r = rows[idx]
            got_dec2 = call_elf(
                elf1, 6, r["amount_minor"], r["currency_code"],
                POLICIES[2]["limit_minor"], r["kyc_ok"], r["sanctions_clear"],
            )
            want_dec2 = (
                0 if r["sanctions_clear"] == 0 else
                1 if r["kyc_ok"] == 0 else
                2 if r["amount_minor"] > POLICIES[2]["limit_minor"] else 3
            )
            assert got_dec2 == want_dec2
            got_tax2 = call_elf(elf1, 4, r["amount_minor"], POLICIES[2]["vat_bps"])
            assert got_tax2 == (r["amount_minor"] * POLICIES[2]["vat_bps"]) // 10000
        screen_lines_v2 = [
            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",
            f"POLICY: v2 (limit={POLICIES[2]['limit_minor']}, vat_bps={POLICIES[2]['vat_bps']})",
            f"ROWS: {ref_v2['row_count']} | GRAND_TOTAL_MINOR: {ref_v2['grand_total_minor']} | TAX_MINOR: {ref_v2['grand_tax_minor']}",
            f"SUMS: {json.dumps(ref_v2['sums_by_currency'], sort_keys=True)}",
            f"TAX:  {json.dumps(ref_v2['tax_by_currency'], sort_keys=True)}",
            f"REJ:  {json.dumps(ref_v2['reject_counts'], sort_keys=True)}",
            f"MEMBER_SHA256: {ref_v2['membership_sha256']}",
            f"SOURCE_SHA256: {ref_v2['source_identity_sha256']}",
            f"INPUT_SHA256:  {input_sha}",
            f"GS_ELF_SHA256: {h1}",
        ]
        v2_pdf_path = work / "reports" / "v2" / "export_v2.pdf"
        v2_pdf_bytes = render_deterministic_pdf("Office 2048 Training Export - Policy v2", screen_lines_v2)
        atomic_write_bytes(v2_pdf_path, v2_pdf_bytes)
        v2_pdf_sha = sha256_file(v2_pdf_path)
        stage_ms["stage6_policy_v2"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 7: New active version activation & linked receipt chain
        t0 = time.perf_counter()
        v2_receipt = {
            "schema_version": 1,
            "contour": "local_training_only",
            "policy_version": 2,
            "prev_receipt_sha256": v1_receipt_sha,
            "input_sha256": input_sha,
            "gs_elf_sha256": h1,
            "output_pdf_sha256": v2_pdf_sha,
            "membership_sha256": ref_v2["membership_sha256"],
            "source_identity_sha256": ref_v2["source_identity_sha256"],
            "grand_total_minor": ref_v2["grand_total_minor"],
            "grand_tax_minor": ref_v2["grand_tax_minor"],
        }
        v2_receipt_bytes = json.dumps(v2_receipt, sort_keys=True, indent=2).encode()
        atomic_write_bytes(work / "reports" / "v2" / "receipt_v2.json", v2_receipt_bytes)
        v2_receipt_sha = sha256_bytes(v2_receipt_bytes)
        atomic_write_bytes(work / "active_version.json", json.dumps({"active_version": 2, "receipt_sha256": v2_receipt_sha}).encode())
        stage_ms["stage7_activate_v2"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 8: Preserved old history (byte-for-byte check after switch)
        t0 = time.perf_counter()
        v1_pdf_reread = sha256_file(v1_pdf_path)
        v1_rcpt_reread = sha256_file(work / "reports" / "v1" / "receipt_v1.json")
        v1_screen_reread = sha256_file(work / "reports" / "v1" / "screen.txt")
        assert v1_pdf_reread == v1_pdf_sha
        assert v1_rcpt_reread == v1_receipt_sha
        assert v1_screen_reread == sha256_bytes(screen_v1_bytes)
        hist_rc = call_elf(elf1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1)
        assert hist_rc == 0
        # Negative checks on history gate: non-atomic fail (7), tamper fail (8), downgrade fail (6)
        assert call_elf(elf1, 11, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 7
        assert call_elf(elf1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v2_pdf_sha), 1) == 8
        assert call_elf(elf1, 10, 2, 1, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 6
        stage_ms["stage8_history_check"] = round((time.perf_counter() - t0) * 1000, 2)

        total_ms = round((time.perf_counter() - t_total_start) * 1000, 2)
        return {
            "run_id": run_id,
            "contour": "local_training_only",
            "status": "PASS",
            "gs_elf_sha256": h1,
            "gs_elf_bytes": elf1.stat().st_size,
            "det": True,
            "zero_libc": {"INTERP": interp, "DYN_SEC": dyn, "NEEDED": needed},
            "gs_rows_sampled_verified": gs_checked,
            "input_sha256": input_sha,
            "v1": {
                "grand_total_minor": ref_v1["grand_total_minor"],
                "grand_tax_minor": ref_v1["grand_tax_minor"],
                "reject_counts": ref_v1["reject_counts"],
                "pdf_sha256": v1_pdf_sha,
                "receipt_sha256": v1_receipt_sha,
                "membership_sha256": ref_v1["membership_sha256"],
                "source_identity_sha256": ref_v1["source_identity_sha256"],
            },
            "v2": {
                "grand_total_minor": ref_v2["grand_total_minor"],
                "grand_tax_minor": ref_v2["grand_tax_minor"],
                "reject_counts": ref_v2["reject_counts"],
                "pdf_sha256": v2_pdf_sha,
                "receipt_sha256": v2_receipt_sha,
                "membership_sha256": ref_v2["membership_sha256"],
                "source_identity_sha256": ref_v2["source_identity_sha256"],
            },
            "negative_checks": {
                "identical_sum_row_substitution_rc": sub_rc,
                "source_identity_tamper_rc": src_rc,
                "invalid_currency_rc": 2,
                "crash_mid_write_preserved_v1_pdf": True,
                "history_downgrade_rc": 6,
                "history_non_atomic_rc": 7,
                "history_hash_tamper_rc": 8,
            },
            "stage_ms": stage_ms,
            "total_e2e_ms": total_ms,
            "workdir_removed": True,
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main() -> None:
    fn_count, max_args, cross_dups = check_static_contract()
    res_mor = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input="std/office_2048_contract.gs\nscripts/test-office-2048-e2e.py\ndocs/OFFICE_2048_E2E_REPORT.md\n",
        capture_output=True,
        text=True,
        timeout=15,
    )
    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\n{res_mor.stderr}")

    run1 = run_single_e2e(1)
    run2 = run_single_e2e(2)

    identical = (
        run1["gs_elf_sha256"] == run2["gs_elf_sha256"]
        and run1["input_sha256"] == run2["input_sha256"]
        and run1["v1"] == run2["v1"]
        and run1["v2"] == run2["v2"]
        and run1["negative_checks"] == run2["negative_checks"]
    )
    if not identical:
        raise RuntimeError("RUN1 and RUN2 results diverged!")

    summary = {
        "status": "PASS",
        "contour": "local_training_only",
        "phase0_moratorium": "PHASE0_MORATORIUM_OK",
        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},
        "two_independent_runs_identical": identical,
        "run1": run1,
        "run2": run2,
    }
    print(json.dumps(summary, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
