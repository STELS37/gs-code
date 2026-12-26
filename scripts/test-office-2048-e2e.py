#!/usr/bin/env python3
"""Office 2048 Full Connected E2E Scenario (LOCAL / TRAINING CONTOUR ONLY).

Executes the connected 8-stage pipeline twice in isolated /tmp/ directories:
  input data -> single-call Frame-ABI pure-GS batch calculation (all 2,048 rows)
  -> screen output -> decision -> deterministic PDF/export
  -> unexpected policy change (v1 -> v2) -> new active version -> preserved old history

Verifies:
  1. Single Frame-ABI pure-GS batch call (`o2048_batch_frame`, --geo 10256 --region-result)
     executes ALL 2,048 rows inside zero-libc ELF64 for both v1 and v2, matching an
     independent live Python reference bit-for-bit on grand total (lo30/hi), grand tax (lo30/hi),
     reject counts, row membership fingerprint, source identity fingerprint, and receipt_fp31.
  2. Scalar contract (`main`, ordinal 18) remains backward-compatible and matches byte-for-byte.
  3. Identical-sum row substitution is caught and rejected (both Frame-ABI & scalar gate).
  4. Source identity tamper, invalid currency, bad magic/header fail closed in Frame-ABI.
  5. Atomic writes (simulated mid-write crash leaves prior v1 PDF intact byte-for-byte).
  6. Two clean independent runs in /tmp/ confirm identical outputs and clean teardown.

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
import tempfile
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CONTRACT_GS = ROOT / "integration" / "e2e-contracts" / "office_2048_contract.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"

NUM_ROWS = 2048
FRAME_GEO = 10256
FRAME_MAGIC = 1196639793  # "GSF1"
SCALAR_ORDINAL = 8
SALT = 2048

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


def compile_scalar_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),
         "--ordinal", str(SCALAR_ORDINAL), "--regions", "0", "--scalars", "6"],
        capture_output=True, text=True, timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"GS scalar compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def compile_batch_gs(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),
         "--ordinal", "-1", "--regions", "1", "--scalars", "0",
         "--geo", f"{FRAME_GEO},0,0,0,0,0,0,0", "--region-result"],
        capture_output=True, text=True, timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"GS batch Frame-ABI compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True, env={"PATH": ""}, timeout=10,
    )
    if res.returncode != 0 or len(res.stdout) < 8:
        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode} stdout_len={len(res.stdout)}")
    return struct.unpack("<q", res.stdout[:8])[0]


def pack_batch_frame(rows: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> bytes:
    words = [0] * FRAME_GEO
    words[0] = magic
    words[1] = 1
    words[2] = 1
    words[3] = len(rows)
    words[4] = policy["version"]
    words[5] = policy["limit_minor"]
    words[6] = policy["vat_bps"]
    words[7] = SALT
    for i, r in enumerate(rows):
        base = 8 + i * 5
        words[base + 0] = r["row_id"]
        words[base + 1] = r["amount_minor"]
        words[base + 2] = r["currency_code"]
        words[base + 3] = (r["kyc_ok"] & 1) | ((r["sanctions_clear"] & 1) << 1)
        words[base + 4] = r["source_id"]
    return struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)


def call_batch_frame(elf: Path, rows: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> list[int]:
    payload = pack_batch_frame(rows, policy, magic=magic)
    res = subprocess.run(
        [str(elf)], input=payload, capture_output=True, env={"PATH": ""}, timeout=30,
    )
    if res.returncode != 0 or len(res.stdout) < 80:
        raise RuntimeError(f"Batch ELF failed rc={res.returncode} stdout_len={len(res.stdout)}")
    return list(struct.unpack("<20i", res.stdout[:80]))


def generate_input_rows() -> list[dict[str, Any]]:
    rows = []
    for i in range(1, NUM_ROWS + 1):
        curr = CURRENCIES[(i * 7 + 3) % len(CURRENCIES)]
        src_id = ((i * 5 + 1) % 4) + 1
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
    h1 = ref_mix64(row_id * 1009 + curr_code * 31 + src_id * 7 + SALT)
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

    tot_lo = grand_total & 0x3FFFFFFF
    tot_hi = grand_total >> 30
    tax_lo = grand_tax & 0x3FFFFFFF
    tax_hi = grand_tax >> 30
    r0 = ref_mix64(policy["version"] * 101 + len(rows) * 37 + tot_lo)
    r1 = ref_mix64(r0 ^ (tot_hi * 73 + tax_lo))
    rcpt = ref_mix64(r1 ^ ((tax_hi * 19 + member_acc) ^ src_acc)) & 0x7FFFFFFF

    return {
        "row_count": len(rows),
        "grand_total_minor": grand_total,
        "grand_tax_minor": grand_tax,
        "tot_lo30": tot_lo,
        "tot_hi": tot_hi,
        "tax_lo30": tax_lo,
        "tax_hi": tax_hi,
        "sums_by_currency": {CURRENCY_NAME[c]: sums_by_curr[c] for c in CURRENCIES},
        "tax_by_currency": {CURRENCY_NAME[c]: tax_by_curr[c] for c in CURRENCIES},
        "reject_counts": {REJECT_NAME[k]: counts_by_cat[k] for k in REJECT_NAME},
        "cat_counts_list": [counts_by_cat[0], counts_by_cat[1], counts_by_cat[2], counts_by_cat[3]],
        "member_fp31": member_acc,
        "source_fp31": src_acc,
        "receipt_fp31": rcpt,
        "membership_sha256": member_h.hexdigest(),
        "source_identity_sha256": src_h.hexdigest(),
    }


def verify_batch_output(out: list[int], ref: dict[str, Any], policy: dict[str, Any], label: str) -> None:
    assert out[0] == FRAME_MAGIC, f"{label}: bad magic {out[0]}"
    assert out[1] == 0, f"{label}: expected status 0, got {out[1]}"
    assert out[2] == 16, f"{label}: bad out_len {out[2]}"
    assert out[3] == ref["receipt_fp31"], f"{label}: receipt mismatch {out[3]} != {ref['receipt_fp31']}"
    assert out[4] == ref["row_count"], f"{label}: row_count mismatch {out[4]}"
    assert (out[6] << 30) | out[5] == ref["grand_total_minor"], f"{label}: total mismatch"
    assert (out[8] << 30) | out[7] == ref["grand_tax_minor"], f"{label}: tax mismatch"
    assert out[9] == ref["member_fp31"], f"{label}: member_fp31 mismatch {out[9]} != {ref['member_fp31']}"
    assert out[10] == ref["source_fp31"], f"{label}: source_fp31 mismatch {out[10]} != {ref['source_fp31']}"
    assert out[11:15] == ref["cat_counts_list"], f"{label}: reject counts mismatch {out[11:15]} != {ref['cat_counts_list']}"
    assert out[15] == policy["version"], f"{label}: policy_ver mismatch"
    assert out[16] == SALT, f"{label}: salt mismatch"
    assert out[17] == policy["vat_bps"], f"{label}: vat_bps mismatch"
    assert out[18] == policy["limit_minor"], f"{label}: limit_minor mismatch"
    assert out[19] == ref["receipt_fp31"], f"{label}: mirrored receipt mismatch"


def render_deterministic_pdf(title: str, lines: list[str]) -> bytes:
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
    out.extend(f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode())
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
        elf_s1 = work / "office_scalar_1.elf"
        elf_s2 = work / "office_scalar_2.elf"
        elf_b1 = work / "office_batch_1.elf"
        elf_b2 = work / "office_batch_2.elf"
        compile_scalar_gs(elf_s1)
        compile_scalar_gs(elf_s2)
        compile_batch_gs(elf_b1)
        compile_batch_gs(elf_b2)
        hs1, hs2 = sha256_file(elf_s1), sha256_file(elf_s2)
        hb1, hb2 = sha256_file(elf_b1), sha256_file(elf_b2)
        if hs1 != hs2:
            raise RuntimeError(f"NON_DET_SCALAR_COMPILE: {hs1} != {hs2}")
        if hb1 != hb2:
            raise RuntimeError(f"NON_DET_BATCH_COMPILE: {hb1} != {hb2}")
        s_zl = check_zero_libc(elf_s1)
        b_zl = check_zero_libc(elf_b1)
        if s_zl != (0, 0, 0) or b_zl != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: scalar={s_zl} batch={b_zl}")

        # Stage 1: Input data & source identity
        t0 = time.perf_counter()
        rows = generate_input_rows()
        input_bytes = json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()
        input_sha = sha256_bytes(input_bytes)
        atomic_write_bytes(work / "input_2048.json", input_bytes)
        assert call_elf(elf_s1, 1) == NUM_ROWS
        stage_ms["stage1_input"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 2: Single Frame-ABI pure-GS batch call for ALL 2,048 rows (Policy v1)
        t0 = time.perf_counter()
        ref_v1 = ref_eval_batch(rows, POLICIES[1])
        tb = time.perf_counter()
        batch_v1 = call_batch_frame(elf_b1, rows, POLICIES[1])
        batch_v1_ms = round((time.perf_counter() - tb) * 1000, 2)
        verify_batch_output(batch_v1, ref_v1, POLICIES[1], "v1")
        assert call_elf(elf_s1, 8, 1, batch_v1[9], ref_v1["member_fp31"], batch_v1[10], ref_v1["source_fp31"]) == 0
        stage_ms["stage2_calc_v1_batch"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 3: Screen output
        t0 = time.perf_counter()
        screen_lines_v1 = [
            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",
            f"POLICY: v1 (limit={POLICIES[1]['limit_minor']}, vat_bps={POLICIES[1]['vat_bps']})",
            f"ROWS: {ref_v1['row_count']} | GRAND_TOTAL_MINOR: {ref_v1['grand_total_minor']} | TAX_MINOR: {ref_v1['grand_tax_minor']}",
            f"GS_BATCH_RECEIPT_FP31: {batch_v1[3]} | MEMBER_FP31: {batch_v1[9]} | SOURCE_FP31: {batch_v1[10]}",
            f"REJ:  {json.dumps(ref_v1['reject_counts'], sort_keys=True)}",
            f"MEMBER_SHA256: {ref_v1['membership_sha256']}",
            f"SOURCE_SHA256: {ref_v1['source_identity_sha256']}",
            f"GS_BATCH_ELF_SHA256: {hb1}",
        ]
        screen_v1_bytes = ("\n".join(screen_lines_v1) + "\n").encode()
        atomic_write_bytes(work / "reports" / "v1" / "screen.txt", screen_v1_bytes)
        stage_ms["stage3_screen_v1"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 4: Negative tests on BOTH Frame-ABI batch ELF and scalar gate
        t0 = time.perf_counter()
        mutated_rows = [dict(r) for r in rows]
        c0 = mutated_rows[0]["currency_code"]
        partner = next(i for i in range(1, NUM_ROWS) if mutated_rows[i]["currency_code"] == c0)
        mutated_rows[0]["amount_minor"] -= 1000
        mutated_rows[partner]["amount_minor"] += 1000
        batch_mut = call_batch_frame(elf_b1, mutated_rows, POLICIES[1])
        assert (batch_mut[6] << 30) | batch_mut[5] == ref_v1["grand_total_minor"]
        assert batch_mut[9] != batch_v1[9], "Frame-ABI missed identical-sum row substitution!"
        assert batch_mut[3] != batch_v1[3], "Frame-ABI receipt did not change on row substitution!"
        sub_rc = call_elf(elf_s1, 8, 1, batch_mut[9], batch_v1[9], batch_mut[10], batch_v1[10])
        assert sub_rc == 4

        src_mut_rows = [dict(r) for r in rows]
        src_mut_rows[5]["source_id"] = (src_mut_rows[5]["source_id"] % 4) + 1
        batch_src_mut = call_batch_frame(elf_b1, src_mut_rows, POLICIES[1])
        assert batch_src_mut[10] != batch_v1[10], "Frame-ABI missed source tamper!"
        src_rc = call_elf(elf_s1, 8, 1, batch_v1[9], batch_v1[9], batch_src_mut[10], batch_v1[10])
        assert src_rc == 5

        bad_curr_rows = [dict(r) for r in rows]
        bad_curr_rows[10]["currency_code"] = 999
        batch_bad_curr = call_batch_frame(elf_b1, bad_curr_rows, POLICIES[1])
        assert batch_bad_curr[1] == 2, f"Expected Frame-ABI err=2 for bad currency, got {batch_bad_curr[1]}"

        bad_hdr = call_batch_frame(elf_b1, rows, POLICIES[1], magic=0x12345678)
        assert bad_hdr[1] == 1, f"Expected Frame-ABI err=1 for bad magic, got {bad_hdr[1]}"
        stage_ms["stage4_decision_neg"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 5: Atomic PDF/export write + simulated mid-write crash safety
        t0 = time.perf_counter()
        v1_pdf_path = work / "reports" / "v1" / "export_v1.pdf"
        v1_pdf_bytes = render_deterministic_pdf("Office 2048 Frame-ABI Batch Export - Policy v1", screen_lines_v1)
        atomic_write_bytes(v1_pdf_path, v1_pdf_bytes)
        v1_pdf_sha = sha256_file(v1_pdf_path)

        crash_caught = False
        try:
            atomic_write_bytes(v1_pdf_path, b"CORRUPT_PARTIAL_PAYLOAD", simulate_crash=True)
        except IOError:
            crash_caught = True
            stale_tmp = v1_pdf_path.with_name(f".{v1_pdf_path.name}.tmp.{os.getpid()}")
            if stale_tmp.exists():
                stale_tmp.unlink()
        assert crash_caught and sha256_file(v1_pdf_path) == v1_pdf_sha

        v1_receipt = {
            "schema_version": 1, "contour": "local_training_only", "policy_version": 1,
            "prev_receipt_sha256": "0" * 64, "input_sha256": input_sha,
            "gs_batch_elf_sha256": hb1, "gs_batch_receipt_fp31": batch_v1[3],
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

        # Stage 6: Policy change (v1 -> v2) — single Frame-ABI call for ALL 2,048 rows
        t0 = time.perf_counter()
        ref_v2 = ref_eval_batch(rows, POLICIES[2])
        tb2 = time.perf_counter()
        batch_v2 = call_batch_frame(elf_b1, rows, POLICIES[2])
        batch_v2_ms = round((time.perf_counter() - tb2) * 1000, 2)
        verify_batch_output(batch_v2, ref_v2, POLICIES[2], "v2")
        assert batch_v2[3] != batch_v1[3] and batch_v2[9] != batch_v1[9]
        assert batch_v2[10] == batch_v1[10], "Source identity changed unexpectedly across policy v1->v2!"
        screen_lines_v2 = [
            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",
            f"POLICY: v2 (limit={POLICIES[2]['limit_minor']}, vat_bps={POLICIES[2]['vat_bps']})",
            f"ROWS: {ref_v2['row_count']} | GRAND_TOTAL_MINOR: {ref_v2['grand_total_minor']} | TAX_MINOR: {ref_v2['grand_tax_minor']}",
            f"GS_BATCH_RECEIPT_FP31: {batch_v2[3]} | MEMBER_FP31: {batch_v2[9]} | SOURCE_FP31: {batch_v2[10]}",
            f"REJ:  {json.dumps(ref_v2['reject_counts'], sort_keys=True)}",
            f"MEMBER_SHA256: {ref_v2['membership_sha256']}",
            f"SOURCE_SHA256: {ref_v2['source_identity_sha256']}",
            f"GS_BATCH_ELF_SHA256: {hb1}",
        ]
        v2_pdf_path = work / "reports" / "v2" / "export_v2.pdf"
        v2_pdf_bytes = render_deterministic_pdf("Office 2048 Frame-ABI Batch Export - Policy v2", screen_lines_v2)
        atomic_write_bytes(v2_pdf_path, v2_pdf_bytes)
        v2_pdf_sha = sha256_file(v2_pdf_path)
        stage_ms["stage6_policy_v2_batch"] = round((time.perf_counter() - t0) * 1000, 2)

        # Stage 7: Activate v2 with linked receipt chain
        t0 = time.perf_counter()
        v2_receipt = {
            "schema_version": 1, "contour": "local_training_only", "policy_version": 2,
            "prev_receipt_sha256": v1_receipt_sha, "input_sha256": input_sha,
            "gs_batch_elf_sha256": hb1, "gs_batch_receipt_fp31": batch_v2[3],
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

        # Stage 8: Preserved v1 history byte-for-byte + negative history gates
        t0 = time.perf_counter()
        v1_pdf_reread = sha256_file(v1_pdf_path)
        assert v1_pdf_reread == v1_pdf_sha
        assert sha256_file(work / "reports" / "v1" / "receipt_v1.json") == v1_receipt_sha
        assert sha256_file(work / "reports" / "v1" / "screen.txt") == sha256_bytes(screen_v1_bytes)
        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 0
        assert call_elf(elf_s1, 11, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 7
        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v2_pdf_sha), 1) == 8
        assert call_elf(elf_s1, 10, 2, 1, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 6
        # Boundary / off-by-one regression guards (closed via P4 mutation testing)
        assert call_elf(elf_s1, 3, 4) == 1
        assert call_elf(elf_s1, 3, 5) == 0
        assert call_elf(elf_s1, 4, 10000, 10000) == 10000
        assert call_elf(elf_s1, 4, 10000, 10001) == -1
        assert call_elf(elf_s1, 5, 50_000_000, 643, 50_000_000, 1, 1) == 3
        assert call_elf(elf_s1, 5, 50_000_001, 643, 50_000_000, 1, 1) == 2
        assert call_elf(elf_s1, 9, 1, batch_v1[9], batch_v1[9], batch_v1[10], batch_v1[10]) == 2
        stage_ms["stage8_history_check"] = round((time.perf_counter() - t0) * 1000, 2)

        return {
            "run_id": run_id,
            "status": "PASS",
            "contour": "local_training_only",
            "gs_scalar_elf_sha256": hs1,
            "gs_scalar_elf_bytes": elf_s1.stat().st_size,
            "gs_batch_elf_sha256": hb1,
            "gs_batch_elf_bytes": elf_b1.stat().st_size,
            "zero_libc": {"INTERP": 0, "DYN_SEC": 0, "NEEDED": 0},
            "batch_rows_single_call": NUM_ROWS,
            "batch_v1_call_ms": batch_v1_ms,
            "batch_v2_call_ms": batch_v2_ms,
            "input_sha256": input_sha,
            "v1": {
                "grand_total_minor": ref_v1["grand_total_minor"],
                "grand_tax_minor": ref_v1["grand_tax_minor"],
                "reject_counts": ref_v1["reject_counts"],
                "receipt_fp31": batch_v1[3],
                "member_fp31": batch_v1[9],
                "source_fp31": batch_v1[10],
                "pdf_sha256": v1_pdf_sha,
                "receipt_sha256": v1_receipt_sha,
            },
            "v2": {
                "grand_total_minor": ref_v2["grand_total_minor"],
                "grand_tax_minor": ref_v2["grand_tax_minor"],
                "reject_counts": ref_v2["reject_counts"],
                "receipt_fp31": batch_v2[3],
                "member_fp31": batch_v2[9],
                "source_fp31": batch_v2[10],
                "pdf_sha256": v2_pdf_sha,
                "receipt_sha256": v2_receipt_sha,
            },
            "negative_checks": {
                "identical_sum_row_substitution_rc": sub_rc,
                "source_identity_tamper_rc": src_rc,
                "frame_bad_currency_rc": batch_bad_curr[1],
                "frame_bad_magic_rc": bad_hdr[1],
                "crash_mid_write_preserved_v1_pdf": True,
                "history_downgrade_rc": 6,
                "history_non_atomic_rc": 7,
                "history_hash_tamper_rc": 8,
            },
            "stage_ms": stage_ms,
            "total_e2e_ms": round((time.perf_counter() - t_total_start) * 1000, 2),
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main() -> None:
    fn_count, max_args, cross_dups = check_static_contract()
    res_mor = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input="integration/e2e-contracts/office_2048_contract.gs\nscripts/test-office-2048-e2e.py\n",
        capture_output=True, text=True, timeout=15,
    )
    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\n{res_mor.stderr}")

    run1 = run_single_e2e(1)
    run2 = run_single_e2e(2)
    identical = (
        run1["gs_scalar_elf_sha256"] == run2["gs_scalar_elf_sha256"]
        and run1["gs_batch_elf_sha256"] == run2["gs_batch_elf_sha256"]
        and run1["input_sha256"] == run2["input_sha256"]
        and run1["v1"] == run2["v1"]
        and run1["v2"] == run2["v2"]
        and run1["negative_checks"] == run2["negative_checks"]
    )
    if not identical:
        raise RuntimeError("RUN1 and RUN2 results diverged!")

    print(json.dumps({
        "status": "PASS",
        "contour": "local_training_only",
        "phase0_moratorium": "PHASE0_MORATORIUM_OK",
        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},
        "two_independent_runs_identical": identical,
        "run1": run1,
        "run2": run2,
    }, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
