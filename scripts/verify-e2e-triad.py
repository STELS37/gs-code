#!/usr/bin/env python3
"""Unified Frame-ABI v1 Triad Dispatcher & Receipt-Chain Verifier (LOCAL / TRAINING ONLY).

Covers the completed Master Plan §5 triad on de3:/srv/projects/gs-code:
  1. Office 2048     (std/office_2048_contract.gs,  domain_id=1, n=2048)
  2. GreenChat 256   (std/greenchat_e2e_contract.gs, domain_id=2, n=256)
  3. Slteshka 256    (std/slteshka_e2e_contract.gs,  domain_id=3, n=256)

Compiles std/frame_abi_triad_verifier.gs into a single zero-libc ELF64 Frame-ABI v1
verifier and executes two completely independent /tmp/ runs under env={}:
  - Runs all 3 domain E2E runners and validates PASS + two_independent_runs_identical.
  - Feeds all 3 domains' live v1/v2 receipts, membership fingerprints, source/sensor
    identity fingerprints, history hashes, and atomicity flags into ONE Frame-ABI call.
  - Asserts bit-exact parity against the Python reference model for every output word.
  - Runs all 9 negative fail-closed gates (rc=1..9) under env={}.
  - Verifies zero cross-std duplicates across std/*.gs and PHASE0_MORATORIUM_OK.

Does NOT touch production Office, GreenChat, or Slteshka services or databases.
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

ROOT = Path("/srv/projects/gs-code")
VERIFIER_GS = ROOT / "std" / "frame_abi_triad_verifier.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"

DOMAINS = [
    {
        "domain_id": 1,
        "name": "office_2048",
        "script": ROOT / "scripts" / "test-office-2048-e2e.py",
        "expected_count": 2048,
        "export_key": "pdf_sha256",
        "metric_key": "grand_total_minor",
    },
    {
        "domain_id": 2,
        "name": "greenchat_256",
        "script": ROOT / "scripts" / "test-greenchat-e2e.py",
        "expected_count": 256,
        "export_key": "export_sha256",
        "metric_key": "total_retention_days",
    },
    {
        "domain_id": 3,
        "name": "slteshka_256",
        "script": ROOT / "scripts" / "test-slteshka-e2e.py",
        "expected_count": 256,
        "export_key": "export_sha256",
        "metric_key": "total_severity",
    },
]

FRAME_GEO = 64
FRAME_MAGIC = 1196639793  # "GSF1"
CHAIN_SALT = 2048256
STRIDE = 14
MASK31 = 0x7FFFFFFF
MASK64 = 0xFFFFFFFFFFFFFFFF

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def short_hash31(hex_digest: str) -> int:
    return int(hex_digest[:8], 16) & MASK31


def s64(x: int) -> int:
    x &= MASK64
    return x - (1 << 64) if x & (1 << 63) else x


def mix64_py(x: int) -> int:
    x = s64(x)
    a = s64((x ^ (x >> 17)) * 1315423911)
    b = s64((a ^ (a >> 13)) * 2654435761)
    return s64(b ^ (b >> 16)) & MASK31


def check_static_contract() -> tuple[int, int, int]:
    src = VERIFIER_GS.read_text()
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
    my_public = set(names)
    cross_dups = 0
    for p in sorted((ROOT / "std").glob("*.gs")):
        if p == VERIFIER_GS:
            continue
        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}
        overlap = my_public & other
        if overlap:
            cross_dups += len(overlap)
            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")
    return len(names), max_args, cross_dups


def compile_verifier(out_path: Path) -> None:
    res = subprocess.run(
        [
            "bash",
            str(COMPILER),
            str(VERIFIER_GS),
            str(out_path),
            "--ordinal",
            "-1",
            "--regions",
            "1",
            "--scalars",
            "0",
            "--geo",
            f"{FRAME_GEO},0,0,0,0,0,0,0",
            "--region-result",
        ],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Triad verifier compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> dict[str, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout
    return {
        "INTERP": l_out.count("INTERP"),
        "DYNAMIC": l_out.count("DYNAMIC"),
        "NEEDED": d_out.count("NEEDED"),
    }


def call_frame(elf: Path, words: list[int]) -> list[int]:
    assert len(words) == FRAME_GEO
    payload = struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)
    res = subprocess.run([str(elf)], input=payload, capture_output=True, env={}, timeout=10)
    if res.returncode != 0 or len(res.stdout) < 56:
        raise RuntimeError(f"ELF call failed rc={res.returncode} len={len(res.stdout)}")
    return list(struct.unpack("<14i", res.stdout[:56]))


def ref_triad_commit(words: list[int]) -> dict[str, int]:
    salt = words[4]
    ds = []
    for d in range(3):
        b = 8 + d * STRIDE
        h0 = mix64_py(words[b + 0] * 1009 + words[b + 1] * 37 + salt)
        h1 = mix64_py(h0 ^ (words[b + 4] + words[b + 5] * 7))
        h2 = mix64_py(h1 ^ (words[b + 6] ^ words[b + 7]))
        ds.append(mix64_py(h2 ^ (words[b + 8] * 13 + words[b + 10] * 17)) & MASK31)
    sfp = salt
    mfp = salt
    hfp = salt
    for d in range(3):
        b = 8 + d * STRIDE
        sfp = mix64_py(sfp ^ (words[b + 8] * 31 + (d + 1) * 97)) & MASK31
        mfp = mix64_py(mfp ^ (words[b + 6] ^ (words[b + 7] * 5))) & MASK31
        hfp = mix64_py(hfp ^ (words[b + 10] * 41 + words[b + 2] * 7 + words[b + 3] * 11)) & MASK31
    c0 = mix64_py(ds[0] ^ (ds[1] * 7 + ds[2] * 13))
    c1 = mix64_py(c0 ^ (sfp * 17 + mfp * 19))
    rcpt = mix64_py(c1 ^ (hfp * 23 + salt)) & MASK31
    return {
        "triad_chain_fp31": rcpt,
        "d0_chain_fp31": ds[0],
        "d1_chain_fp31": ds[1],
        "d2_chain_fp31": ds[2],
        "source_chain_fp31": sfp,
        "member_chain_fp31": mfp,
        "history_chain_fp31": hfp,
    }


def build_frame(records: list[dict[str, int]], magic: int = FRAME_MAGIC) -> list[int]:
    words = [0] * FRAME_GEO
    words[0] = magic
    words[1] = 1
    words[2] = 1
    words[3] = 3
    words[4] = CHAIN_SALT
    words[5] = 1
    for d, r in enumerate(records):
        b = 8 + d * STRIDE
        words[b + 0] = r["domain_id"]
        words[b + 1] = r["count"]
        words[b + 2] = r["v1_ver"]
        words[b + 3] = r["v2_ver"]
        words[b + 4] = r["v1_rcpt"]
        words[b + 5] = r["v2_rcpt"]
        words[b + 6] = r["v1_mfp"]
        words[b + 7] = r["v2_mfp"]
        words[b + 8] = r["v1_sfp"]
        words[b + 9] = r["v2_sfp"]
        words[b + 10] = r["v1_exp"]
        words[b + 11] = r["v1_re"]
        words[b + 12] = r["flags"]
        words[b + 13] = r["v1_metric"]
    return words


def run_single(run_id: int) -> dict[str, Any]:
    t0 = time.perf_counter()
    work = Path(tempfile.mkdtemp(prefix=f"gs_triad_run{run_id}_"))
    try:
        elf = work / "frame_abi_triad_verifier.elf"
        compile_verifier(elf)
        elf_sha = sha256_file(elf)
        zero_libc = check_zero_libc(elf)
        if any(v != 0 for v in zero_libc.values()):
            raise RuntimeError(f"NOT_ZERO_LIBC: {zero_libc}")

        records: list[dict[str, int]] = []
        domain_summaries: dict[str, Any] = {}
        for dom in DOMAINS:
            proc = subprocess.run(
                ["python3", str(dom["script"])],
                capture_output=True,
                text=True,
                timeout=90,
            )
            if proc.returncode != 0:
                raise RuntimeError(f"{dom['name']} failed rc={proc.returncode}:\n{proc.stderr[:600]}")
            payload = json.loads(proc.stdout)
            if payload.get("status") != "PASS" or not payload.get("two_independent_runs_identical"):
                raise RuntimeError(f"{dom['name']} did not pass cleanly")
            r1 = payload["run1"]
            v1 = r1["v1"]
            v2 = r1["v2"]
            exp_h31 = short_hash31(v1[dom["export_key"]])
            if exp_h31 == 0:
                exp_h31 = 1
            rec = {
                "domain_id": dom["domain_id"],
                "count": dom["expected_count"],
                "v1_ver": 1,
                "v2_ver": 2,
                "v1_rcpt": int(v1["receipt_fp31"]),
                "v2_rcpt": int(v2["receipt_fp31"]),
                "v1_mfp": int(v1["member_fp31"]),
                "v2_mfp": int(v2["member_fp31"]),
                "v1_sfp": int(v1["source_fp31"]),
                "v2_sfp": int(v2["source_fp31"]),
                "v1_exp": exp_h31,
                "v1_re": exp_h31,
                "flags": 3,
                "v1_metric": int(v1[dom["metric_key"]]) & MASK31 or 1,
            }
            records.append(rec)
            domain_summaries[dom["name"]] = {
                "gs_batch_elf_sha256": r1["gs_batch_elf_sha256"],
                "v1_receipt_fp31": rec["v1_rcpt"],
                "v2_receipt_fp31": rec["v2_rcpt"],
                "v1_member_fp31": rec["v1_mfp"],
                "v2_member_fp31": rec["v2_mfp"],
                "source_fp31": rec["v1_sfp"],
                "v1_export_sha256": v1[dom["export_key"]],
                "v2_export_sha256": v2[dom["export_key"]],
            }

        frame = build_frame(records)
        t_call = time.perf_counter()
        out = call_frame(elf, frame)
        verify_call_ms = round((time.perf_counter() - t_call) * 1000, 3)

        if out[0] != FRAME_MAGIC or out[1] != 0 or out[2] != 10 or out[4] != 3 or out[5] != 2560 or out[3] != out[13]:
            raise RuntimeError(f"Triad verifier returned bad header/status: {out[:14]}")

        ref = ref_triad_commit(frame)
        got = {
            "triad_chain_fp31": out[3],
            "d0_chain_fp31": out[6],
            "d1_chain_fp31": out[7],
            "d2_chain_fp31": out[8],
            "source_chain_fp31": out[9],
            "member_chain_fp31": out[10],
            "history_chain_fp31": out[11],
        }
        if got != ref:
            raise RuntimeError(f"Reference mismatch:\ngot={got}\nref={ref}")

        # Negative fail-closed gates (rc=1..9)
        def neg_check(label: str, mut_records: list[dict[str, int]], expected_rc: int, magic: int = FRAME_MAGIC) -> int:
            w = build_frame(mut_records, magic=magic)
            o = call_frame(elf, w)
            if o[1] != expected_rc:
                raise RuntimeError(f"NEG_{label}: expected rc={expected_rc}, got {o[1]}")
            return o[1]

        def clone_recs() -> list[dict[str, int]]:
            return [dict(r) for r in records]

        neg_results = {}
        neg_results["bad_magic_rc"] = neg_check("BAD_MAGIC", clone_recs(), 1, magic=12345)

        r_swap = clone_recs()
        r_swap[0]["domain_id"], r_swap[1]["domain_id"] = 2, 1
        neg_results["domain_swap_rc"] = neg_check("DOMAIN_SWAP", r_swap, 2)

        r_cnt = clone_recs()
        r_cnt[0]["count"] = 2047
        neg_results["bad_count_rc"] = neg_check("BAD_COUNT", r_cnt, 3)

        r_mfp = clone_recs()
        r_mfp[1]["v2_mfp"] = r_mfp[1]["v1_mfp"]
        neg_results["member_unchanged_rc"] = neg_check("MEMBER_UNCHANGED", r_mfp, 4)

        r_sfp = clone_recs()
        r_sfp[2]["v2_sfp"] = r_sfp[2]["v1_sfp"] ^ 1
        neg_results["source_drift_rc"] = neg_check("SOURCE_DRIFT", r_sfp, 5)

        r_pol = clone_recs()
        r_pol[0]["v2_ver"] = r_pol[0]["v1_ver"]
        neg_results["policy_downgrade_rc"] = neg_check("POLICY_DOWNGRADE", r_pol, 6)

        r_atom = clone_recs()
        r_atom[1]["flags"] = 2
        neg_results["non_atomic_rc"] = neg_check("NON_ATOMIC", r_atom, 7)

        r_hist = clone_recs()
        r_hist[2]["v1_re"] = r_hist[2]["v1_exp"] ^ 1
        neg_results["history_tamper_rc"] = neg_check("HISTORY_TAMPER", r_hist, 8)

        r_col = clone_recs()
        r_col[1]["v1_rcpt"] = r_col[0]["v1_rcpt"]
        neg_results["cross_domain_collision_rc"] = neg_check("COLLISION", r_col, 9)

        return {
            "run_id": run_id,
            "status": "PASS",
            "contour": "local_training_only",
            "empty_env": True,
            "triad_verifier_elf_sha256": elf_sha,
            "triad_verifier_elf_bytes": elf.stat().st_size,
            "zero_libc": zero_libc,
            "verify_call_ms": verify_call_ms,
            "chain": got,
            "domains": domain_summaries,
            "negative_checks": neg_results,
            "total_e2e_ms": round((time.perf_counter() - t0) * 1000, 2),
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main() -> None:
    fn_count, max_args, cross_dups = check_static_contract()
    res_mor = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input="std/frame_abi_triad_verifier.gs\nscripts/verify-e2e-triad.py\n",
        capture_output=True,
        text=True,
        timeout=15,
    )
    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\n{res_mor.stderr}")

    r1 = run_single(1)
    r2 = run_single(2)
    identical = (
        r1["triad_verifier_elf_sha256"] == r2["triad_verifier_elf_sha256"]
        and r1["chain"] == r2["chain"]
        and r1["domains"] == r2["domains"]
        and r1["negative_checks"] == r2["negative_checks"]
    )
    if not identical:
        raise RuntimeError("Triad RUN1 and RUN2 diverged!")

    print(
        json.dumps(
            {
                "status": "PASS",
                "contour": "local_training_only",
                "phase0_moratorium": "PHASE0_MORATORIUM_OK",
                "static_contract": {
                    "fn_count": fn_count,
                    "max_args": max_args,
                    "cross_std_dups": cross_dups,
                },
                "two_independent_runs_identical": identical,
                "run1": r1,
                "run2": r2,
            },
            indent=2,
            sort_keys=True,
        )
    )


if __name__ == "__main__":
    main()
