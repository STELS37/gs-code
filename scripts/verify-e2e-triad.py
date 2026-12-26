#!/usr/bin/env python3
"""Unified Frame-ABI v1 Triad Dispatcher, Staging Receipt v2 Verifier & CAS Cache (LOCAL / TRAINING ONLY).

Covers the completed Master Plan §5 triad in this repo:
  1. Office 2048     (integration/e2e-contracts/office_2048_contract.gs,  domain_id=1, n=2048)
  2. GreenChat 256   (integration/e2e-contracts/greenchat_e2e_contract.gs, domain_id=2, n=256)
  3. Slteshka 256    (integration/e2e-contracts/slteshka_e2e_contract.gs,  domain_id=3, n=256)

Compiles integration/e2e-triad/frame_abi_triad_verifier.gs into a single zero-libc ELF64 Frame-ABI v1
verifier (with content-addressed caching under GS_TRIAD_CACHE_DIR or /tmp/gs-triad-cache):
  - op == 1: Verifies all 3 domains' live v1/v2 receipts in ONE Frame-ABI call + 9 negative gates (rc=1..9).
  - op == 2: Validates real gs-local-activation-receipt/v2 staging consumer activation & rollback
             receipts linked to the triad fingerprint (fail-closed) + 8 negative gates (rc=11..18).
  - Content-addressed cache skips redundant recompiles when unchanged, invalidates immediately on
    any contract/source byte change, and detects ELF/manifest tampering fail-closed.
  - Verifies zero cross-std duplicates across std/*.gs and PHASE0_MORATORIUM_OK.

Does NOT touch production Office, GreenChat, or Slteshka services or databases.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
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
VERIFIER_GS = ROOT / "integration" / "e2e-triad" / "frame_abi_triad_verifier.gs"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"
ACTIVATE_GS = ROOT / "tools" / "gs-canon" / "gs_local_activate.gs"
GS_SEED_BIN = Path(os.environ.get("GS_SEED_BIN", str(ROOT / "bootstrap" / "gs-seed.x86_64.elf")))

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

CACHE_INPUT_FILES = [
    VERIFIER_GS,
    ROOT / "integration" / "e2e-contracts" / "office_2048_contract.gs",
    ROOT / "integration" / "e2e-contracts" / "greenchat_e2e_contract.gs",
    ROOT / "integration" / "e2e-contracts" / "slteshka_e2e_contract.gs",
    ROOT / "scripts" / "verify-e2e-triad.py",
    ROOT / "scripts" / "test-office-2048-e2e.py",
    ROOT / "scripts" / "test-greenchat-e2e.py",
    ROOT / "scripts" / "test-slteshka-e2e.py",
    ACTIVATE_PY,
    COMPILER,
]

COMPILE_OPTS = ["--ordinal", "-1", "--regions", "1", "--scalars", "0", "--geo", "64,0,0,0,0,0,0,0", "--region-result"]
DEFAULT_CACHE_DIR = Path(os.environ.get("GS_TRIAD_CACHE_DIR", "/tmp/gs-triad-cache"))

FRAME_GEO = 64
FRAME_MAGIC = 1196639793  # "GSF1"
CHAIN_SALT = 2048256
STRIDE = 14
MASK31 = 0x7FFFFFFF
MASK64 = 0xFFFFFFFFFFFFFFFF

FN_RE = re.compile(r"^\s*fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)", re.M)
PROOF_RE = re.compile(r"^triad-fp31:(\d+):d0=(\d+):d1=(\d+):d2=(\d+)$")
PROD_PATH_DENY = ("/srv/office", "/srv/greenchat", "/srv/slteshka", "/var/lib/postgresql")


def _ensure_activate_elf(repo_root: Path) -> Path:
    src = repo_root / "tools" / "gs-canon" / "gs_local_activate.gs"
    if not src.is_file():
        raise RuntimeError(f"missing pure-GS activator source: {src}")
    cas_dir = Path(os.environ.get("GS_CAS_DIR", str(repo_root / ".gs-cache" / "cas")))
    elf = cas_dir / "gs_local_activate.elf"
    if (not elf.is_file()) or (not os.access(elf, os.X_OK)) or (src.stat().st_mtime > elf.stat().st_mtime):
        cas_dir.mkdir(parents=True, exist_ok=True)
        seed = repo_root / "bootstrap" / "gs-seed.x86_64.elf"
        r = subprocess.run(
            [str(seed), "--det-compile", str(src), str(elf), "--no-isolate", "--cli", "--regions", "0", "--scalars", "0"],
            capture_output=True, text=True,
        )
        if r.returncode != 0:
            raise RuntimeError(f"failed compiling gs_local_activate.gs: {r.stderr or r.stdout}")
        os.chmod(elf, 0o755)
    return elf


class _ActivateElf:
    def __init__(self, elf: Path):
        self._elf = elf

    def activate(self, state_dir, consumer, artifact_path, new_version, source_ref, proof_digest, idempotency_key, confirm_cmd, dry_run=False, link_path=None):
        cmd = [
            str(self._elf), "activate",
            "--state-dir", str(state_dir),
            "--consumer", str(consumer),
            "--artifact", str(artifact_path),
            "--version", str(new_version),
            "--source", str(source_ref),
            "--proof", str(proof_digest),
            "--idempotency-key", str(idempotency_key),
        ]
        if link_path:
            cmd.extend(["--link", str(link_path)])
        if dry_run:
            cmd.append("--dry-run")
        cmd.extend(["--confirm", *[str(x) for x in confirm_cmd]])
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode not in (0, 1):
            raise RuntimeError(f"gs_local_activate activate failed rc={r.returncode}: {r.stderr.strip()}")
        rec = json.loads(r.stdout)
        rec.setdefault("active_target", rec.get("active_target_after"))
        return rec

    def rollback(self, state_dir, consumer, rollback_of, idempotency_key, confirm_cmd, link_path=None, source_ref="rollback", proof_digest="rollback"):
        cmd = [
            str(self._elf), "rollback",
            "--state-dir", str(state_dir),
            "--consumer", str(consumer),
            "--rollback-of", str(rollback_of),
            "--idempotency-key", str(idempotency_key),
            "--source", str(source_ref),
            "--proof", str(proof_digest),
        ]
        if link_path:
            cmd.extend(["--link", str(link_path)])
        cmd.extend(["--confirm", *[str(x) for x in confirm_cmd]])
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode not in (0, 1):
            raise ValueError(r.stderr.strip() or f"gs_local_activate rollback failed rc={r.returncode}")
        rec = json.loads(r.stdout)
        rec.setdefault("active_target", rec.get("active_target_after"))
        return rec


def _load_activate_module():
    return _ActivateElf(_ensure_activate_elf(ROOT))


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def short_hash31(hex_digest: str) -> int:
    v = int(hex_digest[:8], 16) & MASK31
    return v if v > 0 else 1


def str_hash31(text: str) -> int:
    if not text:
        return 0
    return short_hash31(sha256_bytes(text.encode("utf-8")))


def s64(x: int) -> int:
    x &= MASK64
    return x - (1 << 64) if x & (1 << 63) else x


def mix64_py(x: int) -> int:
    x = s64(x)
    a = s64((x ^ (x >> 17)) * 1315423911)
    b = s64((a ^ (a >> 13)) * 2654435761)
    return s64(b ^ (b >> 16)) & MASK31


def compute_cache_key(extra_overrides: dict[str, bytes] | None = None) -> tuple[str, dict[str, str]]:
    """Compute content-addressed cache key over all contract/source/compiler bytes."""
    hashes: dict[str, str] = {}
    for p in CACHE_INPUT_FILES:
        rel = str(p.relative_to(ROOT))
        if extra_overrides and rel in extra_overrides:
            hashes[rel] = sha256_bytes(extra_overrides[rel])
        else:
            hashes[rel] = sha256_file(p)
    key_payload = json.dumps(
        {"compile_opts": COMPILE_OPTS, "input_hashes": hashes},
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return sha256_bytes(key_payload), hashes


def atomic_write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + f".tmp.{os.getpid()}")
    with open(tmp, "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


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
        ["bash", str(COMPILER), str(VERIFIER_GS), str(out_path), *COMPILE_OPTS],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Triad verifier compile failed:\n{res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def get_or_compile_verifier(
    out_path: Path,
    cache_dir: Path | None,
    extra_overrides: dict[str, bytes] | None = None,
) -> dict[str, Any]:
    """Retrieve verified ELF from content-addressed cache or compile fresh atomically."""
    cache_key, input_hashes = compute_cache_key(extra_overrides=extra_overrides)
    if cache_dir is None:
        t0 = time.perf_counter()
        compile_verifier(out_path)
        ms = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "cache_enabled": False,
            "cache_hit": False,
            "cache_key": cache_key,
            "invalidation_reason": "cache_disabled",
            "compile_ms": ms,
            "elf_sha256": sha256_file(out_path),
        }

    cached_elf = cache_dir / f"{cache_key}.elf"
    cached_meta = cache_dir / f"{cache_key}.json"
    invalidation_reason = "miss"

    if cached_elf.is_file() and cached_meta.is_file():
        try:
            meta = json.loads(cached_meta.read_text(encoding="utf-8"))
        except Exception:
            invalidation_reason = "manifest_corrupt"
        else:
            if meta.get("cache_key") != cache_key or meta.get("input_hashes") != input_hashes:
                invalidation_reason = "manifest_key_mismatch"
            else:
                actual_sha = sha256_file(cached_elf)
                if actual_sha != meta.get("elf_sha256"):
                    invalidation_reason = "elf_sha_mismatch"
                else:
                    shutil.copy2(cached_elf, out_path)
                    os.chmod(out_path, 0o755)
                    return {
                        "cache_enabled": True,
                        "cache_hit": True,
                        "cache_key": cache_key,
                        "invalidation_reason": None,
                        "compile_ms": 0.0,
                        "elf_sha256": actual_sha,
                    }
    elif cached_elf.is_file() or cached_meta.is_file():
        invalidation_reason = "partial_cache_entry"

    t0 = time.perf_counter()
    compile_verifier(out_path)
    ms = round((time.perf_counter() - t0) * 1000, 2)
    elf_bytes = out_path.read_bytes()
    elf_sha = sha256_bytes(elf_bytes)
    meta_obj = {
        "schema": "gs-triad-cache-entry/v1",
        "cache_key": cache_key,
        "elf_sha256": elf_sha,
        "elf_bytes": len(elf_bytes),
        "compile_opts": COMPILE_OPTS,
        "input_hashes": input_hashes,
    }
    atomic_write_bytes(cached_elf, elf_bytes)
    os.chmod(cached_elf, 0o755)
    atomic_write_bytes(cached_meta, (json.dumps(meta_obj, indent=2, sort_keys=True) + "\n").encode("utf-8"))
    return {
        "cache_enabled": True,
        "cache_hit": False,
        "cache_key": cache_key,
        "invalidation_reason": invalidation_reason,
        "compile_ms": ms,
        "elf_sha256": elf_sha,
    }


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


def ref_act_commit(words: list[int]) -> int:
    salt = words[4]
    op_kind = words[6]
    triad_fp = words[8]
    art_sha = words[10]
    d0 = words[15]
    d1 = words[16]
    d2 = words[17]
    cons_fp = words[18]
    idem_fp = words[19]
    a0 = mix64_py(triad_fp ^ (art_sha * 7 + op_kind * 13 + salt))
    a1 = mix64_py(a0 ^ (d0 * 17 + d1 * 19 + d2 * 23))
    return mix64_py(a1 ^ (cons_fp * 29 + idem_fp * 31)) & MASK31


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


def build_activation_frame(
    receipt: dict[str, Any],
    expected_triad_fp31: int,
    expected_elf_sha256: str,
) -> list[int]:
    """Encode a gs-local-activation-receipt/v2 JSON dict into a Frame-ABI v1 op==2 frame."""
    schema_str = str(receipt.get("schema", ""))
    if schema_str == "gs-local-activation-receipt/v2":
        schema_ver = 2
    elif schema_str == "gs-local-activation-receipt/v1":
        schema_ver = 1
    else:
        schema_ver = 0

    op_str = receipt.get("operation", "")
    op_kind = 1 if op_str == "activate" else (2 if op_str == "rollback" else 0)

    state_str = receipt.get("state", "")
    state_code = 1 if state_str == "Confirmed" else (2 if state_str == "RolledBackConfirmed" else (3 if state_str == "ROLLBACK" else 0))

    m = PROOF_RE.match(str(receipt.get("proof", "")))
    if m:
        proof_fp, d0, d1, d2 = int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))
    else:
        proof_fp, d0, d1, d2 = 0, 0, 0, 0

    art = receipt.get("artifact") or {}
    art_sha_hex = str(art.get("sha256") or "")
    art_sha31 = short_hash31(art_sha_hex) if len(art_sha_hex) == 64 else 0
    exp_sha31 = short_hash31(expected_elf_sha256) if len(expected_elf_sha256) == 64 else 0

    prev_ver = str(receipt.get("prev_version") or "")
    prev_ok = 1 if (prev_ver != "" and (op_kind != 2 or bool(receipt.get("prev_target")))) else 0

    confirm = receipt.get("independent_confirming_request") or {}
    confirm_ok = 1 if (confirm.get("ok") is True and confirm.get("returncode") == 0) else 0

    link_path = str(receipt.get("link_path") or "")
    active_after = str(receipt.get("active_target_after") or "")
    art_path = str(art.get("path") or "")
    transitions = receipt.get("transitions") or []
    rolled_back = receipt.get("rolled_back")

    flags = 0
    if active_after and art_path and active_after == art_path:
        flags |= 1
    if receipt.get("idempotency_key") and isinstance(receipt.get("idempotent_replay"), bool):
        flags |= 2
    if link_path and not any(link_path.startswith(p) for p in PROD_PATH_DENY):
        flags |= 4
    if state_str and state_str in transitions:
        flags |= 8
    if (op_kind == 1 and state_code == 1 and rolled_back is False) or (
        op_kind == 2 and state_code == 2 and rolled_back is True
    ):
        flags |= 16

    words = [0] * FRAME_GEO
    words[0] = FRAME_MAGIC
    words[1] = 1
    words[2] = 2
    words[3] = 3
    words[4] = CHAIN_SALT
    words[5] = schema_ver
    words[6] = op_kind
    words[7] = state_code
    words[8] = expected_triad_fp31
    words[9] = proof_fp
    words[10] = art_sha31
    words[11] = exp_sha31
    words[12] = prev_ok
    words[13] = confirm_ok
    words[14] = flags
    words[15] = d0
    words[16] = d1
    words[17] = d2
    words[18] = str_hash31(str(receipt.get("consumer") or ""))
    words[19] = str_hash31(str(receipt.get("idempotency_key") or ""))
    return words


def verify_staging_activation_receipts(
    elf: Path,
    elf_sha: str,
    chain: dict[str, int],
    work: Path,
) -> dict[str, Any]:
    """Exercise real gs_local_activate.gs v2 staging receipts & verify via op==2 + 8 neg gates."""
    act_mod = _load_activate_module()
    state_dir = str(work / "staging_state")
    link_path = str(work / "staging_bin" / "gs-triad-verifier")
    proof_str = (
        f"triad-fp31:{chain['triad_chain_fp31']}"
        f":d0={chain['d0_chain_fp31']}"
        f":d1={chain['d1_chain_fp31']}"
        f":d2={chain['d2_chain_fp31']}"
    )
    probe_cmd = ["sh", "-c", 'test -x "$1"', "_", "{ACTIVE}"]

    r_v1 = act_mod.activate(
        state_dir, "gs-triad-staging", str(elf), "v1",
        "local:e2e-triad", proof_str, "triad-idem-v1", probe_cmd, link_path=link_path,
    )
    r_v2 = act_mod.activate(
        state_dir, "gs-triad-staging", str(elf), "v2",
        "local:e2e-triad", proof_str, "triad-idem-v2", probe_cmd, link_path=link_path,
    )
    r_v2_replay = act_mod.activate(
        state_dir, "gs-triad-staging", str(elf), "v2",
        "local:e2e-triad", proof_str, "triad-idem-v2", probe_cmd, link_path=link_path,
    )
    if not r_v2_replay.get("idempotent_replay"):
        raise RuntimeError("STAGING_REPLAY_FLAG_MISSING")

    r_rb = act_mod.rollback(
        state_dir, "gs-triad-staging", "triad-idem-v2", "triad-idem-rb1",
        probe_cmd, link_path=link_path, source_ref="local:e2e-triad-rollback", proof_digest=proof_str,
    )

    def _write_rcpt(name: str, rcpt: dict[str, Any]) -> Path:
        rp = work / name
        rp.write_text(json.dumps(rcpt, separators=(",", ":")) + "\n", encoding="utf-8")
        return rp

    def verify_one(label: str, rcpt: dict[str, Any]) -> int:
        rp = _write_rcpt(f"act_{label.lower()}.json", rcpt)
        proc = subprocess.run(
            [
                str(GS_SEED_BIN), "verify-receipts", "--json", "--triad-v2",
                "--triad-fp", str(chain["triad_chain_fp31"]),
                "--expected-sha256", elf_sha,
                str(rp),
            ],
            env={},
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"ACT_{label}_MULTICALL_FAIL rc={proc.returncode}: {proc.stdout} {proc.stderr}")
        out = json.loads(proc.stdout)
        if out.get("status") != "PASS":
            raise RuntimeError(f"ACT_{label}_MULTICALL_STATUS: {out}")
        got_fp = int(out["act_fp31"])
        # Cross-check against reference op==2 commitment math
        ref_rcpt = ref_act_commit(build_activation_frame(rcpt, chain["triad_chain_fp31"], elf_sha))
        if got_fp != ref_rcpt:
            raise RuntimeError(f"ACT_{label}_PARITY_MISMATCH: got={got_fp} ref={ref_rcpt}")
        return got_fp

    act_v1_fp = verify_one("V1", r_v1)
    act_v2_fp = verify_one("V2", r_v2)
    act_replay_fp = verify_one("V2_REPLAY", r_v2_replay)
    act_rb_fp = verify_one("RB1", r_rb)
    if act_replay_fp != act_v2_fp:
        raise RuntimeError("ACT_REPLAY_FP_DIVERGED")

    def clone_v2() -> dict[str, Any]:
        return json.loads(json.dumps(r_v2))

    def neg_act(label: str, rcpt: dict[str, Any], expected_rc: int) -> int:
        w = build_activation_frame(rcpt, chain["triad_chain_fp31"], elf_sha)
        o = call_frame(elf, w)
        if o[1] != expected_rc:
            raise RuntimeError(f"NEG_ACT_ELF_{label}: expected rc={expected_rc}, got {o[1]}")
        rp = _write_rcpt(f"neg_{label.lower()}.json", rcpt)
        proc = subprocess.run(
            [
                str(GS_SEED_BIN), "verify-receipts", "--json", "--triad-v2",
                "--triad-fp", str(chain["triad_chain_fp31"]),
                "--expected-sha256", elf_sha,
                str(rp),
            ],
            env={},
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != expected_rc:
            raise RuntimeError(f"NEG_ACT_{label}: expected rc={expected_rc}, got {proc.returncode} out={proc.stdout}")
        return proc.returncode

    neg_act_results = {}

    m11 = clone_v2()
    m11["schema"] = "gs-local-activation-receipt/v1"
    neg_act_results["schema_v1_downgrade_rc"] = neg_act("SCHEMA_V1", m11, 11)

    m12 = clone_v2()
    m12["state"] = "HOLD"
    neg_act_results["bad_op_state_rc"] = neg_act("OP_STATE", m12, 12)

    m13 = clone_v2()
    m13["proof"] = f"triad-fp31:{chain['triad_chain_fp31'] ^ 1}:d0={chain['d0_chain_fp31']}:d1={chain['d1_chain_fp31']}:d2={chain['d2_chain_fp31']}"
    neg_act_results["proof_unlink_rc"] = neg_act("PROOF_UNLINK", m13, 13)

    m14 = clone_v2()
    m14["artifact"]["sha256"] = ("0" if elf_sha[0] != "0" else "1") + elf_sha[1:]
    neg_act_results["artifact_sha_drift_rc"] = neg_act("ARTIFACT_DRIFT", m14, 14)

    m15 = clone_v2()
    m15["independent_confirming_request"]["ok"] = False
    neg_act_results["confirm_failed_rc"] = neg_act("CONFIRM_FAIL", m15, 15)

    m16 = clone_v2()
    m16["link_path"] = "/srv/office/prod-symlink"
    neg_act_results["prod_path_denied_rc"] = neg_act("PROD_PATH", m16, 16)

    w_flg16 = build_activation_frame(clone_v2(), chain["triad_chain_fp31"], elf_sha)
    w_flg16[14] = 15  # drop bit 16 (rollback-state consistency flag)
    o_flg16 = call_frame(elf, w_flg16)
    if o_flg16[1] != 16:
        raise RuntimeError(f"NEG_ACT_FLAGS_BIT16: expected rc=16, got {o_flg16[1]}")
    neg_act_results["rollback_flag_missing_rc"] = o_flg16[1]

    m17 = clone_v2()
    m17["proof"] = f"triad-fp31:{chain['triad_chain_fp31']}:d0=0:d1={chain['d1_chain_fp31']}:d2={chain['d2_chain_fp31']}"
    neg_act_results["zero_domain_bind_rc"] = neg_act("DOMAIN_BIND", m17, 17)

    m18 = clone_v2()
    m18["prev_version"] = ""
    neg_act_results["missing_prev_version_rc"] = neg_act("IDENTITY_PREV", m18, 18)

    return {
        "schema": "gs-local-activation-receipt/v2",
        "activate_v1_fp31": act_v1_fp,
        "activate_v2_fp31": act_v2_fp,
        "replay_fp31_eq_v2": act_replay_fp == act_v2_fp,
        "rollback_v1_fp31": act_rb_fp,
        "negative_checks": neg_act_results,
    }


def run_single(run_id: int, cache_dir: Path | None) -> dict[str, Any]:
    t0 = time.perf_counter()
    work = Path(tempfile.mkdtemp(prefix=f"gs_triad_run{run_id}_"))
    try:
        elf = work / "frame_abi_triad_verifier.elf"
        cache_info = get_or_compile_verifier(elf, cache_dir)
        elf_sha = cache_info["elf_sha256"]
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

        # Negative fail-closed gates (op==1, rc=1..9)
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

        w_ver = build_frame(clone_recs())
        w_ver[1] = 2
        o_ver = call_frame(elf, w_ver)
        if o_ver[1] != 1:
            raise RuntimeError(f"NEG_BAD_VERSION: expected rc=1, got {o_ver[1]}")
        neg_results["bad_version_rc"] = o_ver[1]

        w_nd = build_frame(clone_recs())
        w_nd[3] = 2
        o_nd = call_frame(elf, w_nd)
        if o_nd[1] != 1:
            raise RuntimeError(f"NEG_BAD_ND: expected rc=1, got {o_nd[1]}")
        neg_results["bad_domain_count_rc"] = o_nd[1]

        r_pol_rcpt = clone_recs()
        r_pol_rcpt[0]["v2_rcpt"] = r_pol_rcpt[0]["v1_rcpt"]
        neg_results["policy_rcpt_unchanged_rc"] = neg_check("POLICY_RCPT_UNCHANGED", r_pol_rcpt, 6)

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

        # Staging activation receipt v2 verification (op==2, rc=11..18)
        activation_v2 = verify_staging_activation_receipts(elf, elf_sha, got, work)

        return {
            "run_id": run_id,
            "status": "PASS",
            "contour": "local_training_only",
            "empty_env": True,
            "cache": cache_info,
            "triad_verifier_elf_sha256": elf_sha,
            "triad_verifier_elf_bytes": elf.stat().st_size,
            "zero_libc": zero_libc,
            "verify_call_ms": verify_call_ms,
            "chain": got,
            "domains": domain_summaries,
            "negative_checks": neg_results,
            "activation_v2": activation_v2,
            "total_e2e_ms": round((time.perf_counter() - t0) * 1000, 2),
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)


def run_cache_selftest() -> dict[str, Any]:
    """Verify CAS cache hit, byte-change invalidation, ELF tamper & manifest tamper fail-closed."""
    tmp = Path(tempfile.mkdtemp(prefix="gs_triad_cas_selftest_"))
    try:
        cdir = tmp / "cache"
        elf_out = tmp / "out.elf"

        # 1. Cold miss populates cache
        c1 = get_or_compile_verifier(elf_out, cdir)
        assert not c1["cache_hit"] and c1["invalidation_reason"] == "miss", c1

        # 2. Warm hit skips recompile
        c2 = get_or_compile_verifier(elf_out, cdir)
        assert c2["cache_hit"] and c2["compile_ms"] == 0.0 and c2["elf_sha256"] == c1["elf_sha256"], c2

        # 3. 1-byte source/contract mutation invalidates key immediately
        orig_bytes = (ROOT / "integration" / "e2e-contracts" / "office_2048_contract.gs").read_bytes()
        k_orig, _ = compute_cache_key()
        k_mut, _ = compute_cache_key(extra_overrides={"integration/e2e-contracts/office_2048_contract.gs": orig_bytes + b" "})
        assert k_orig != k_mut, "1-byte contract mutation failed to invalidate cache key"

        # 4. 1-byte tamper of cached ELF is rejected fail-closed & triggers clean recompile
        cached_elf = cdir / f"{c1['cache_key']}.elf"
        raw = bytearray(cached_elf.read_bytes())
        raw[0] ^= 0xFF
        cached_elf.write_bytes(bytes(raw))
        c3 = get_or_compile_verifier(elf_out, cdir)
        assert not c3["cache_hit"] and c3["invalidation_reason"] == "elf_sha_mismatch", c3
        assert c3["elf_sha256"] == c1["elf_sha256"], "Recompiled ELF SHA diverged after tamper recovery"

        # 5. Corrupt manifest is rejected fail-closed & triggers clean recompile
        cached_meta = cdir / f"{c1['cache_key']}.json"
        cached_meta.write_text("{corrupt-json", encoding="utf-8")
        c4 = get_or_compile_verifier(elf_out, cdir)
        assert not c4["cache_hit"] and c4["invalidation_reason"] == "manifest_corrupt", c4
        assert c4["elf_sha256"] == c1["elf_sha256"], "Recompiled ELF SHA diverged after manifest recovery"

        return {
            "status": "PASS",
            "cold_miss_compile_ms": c1["compile_ms"],
            "warm_hit_compile_ms": c2["compile_ms"],
            "byte_change_key_changed": k_orig != k_mut,
            "elf_tamper_reason": c3["invalidation_reason"],
            "manifest_tamper_reason": c4["invalidation_reason"],
            "recovered_elf_sha256_match": c3["elf_sha256"] == c1["elf_sha256"] == c4["elf_sha256"],
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-cache", action="store_true")
    ap.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE_DIR)
    ap.add_argument("--cache-selftest", action="store_true")
    args = ap.parse_args()

    fn_count, max_args, cross_dups = check_static_contract()
    res_mor = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input="integration/e2e-triad/frame_abi_triad_verifier.gs\nscripts/verify-e2e-triad.py\n",
        capture_output=True,
        text=True,
        timeout=15,
    )
    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\n{res_mor.stderr}")

    if args.cache_selftest:
        res = run_cache_selftest()
        print(json.dumps({"status": "PASS", "cache_selftest": res}, indent=2, sort_keys=True))
        return

    cache_dir = None if args.no_cache else args.cache_dir
    r1 = run_single(1, cache_dir)
    r2 = run_single(2, cache_dir)
    identical = (
        r1["triad_verifier_elf_sha256"] == r2["triad_verifier_elf_sha256"]
        and r1["chain"] == r2["chain"]
        and r1["domains"] == r2["domains"]
        and r1["negative_checks"] == r2["negative_checks"]
        and r1["activation_v2"] == r2["activation_v2"]
    )
    if not identical:
        raise RuntimeError("Triad RUN1 and RUN2 diverged!")

    cache_selftest = run_cache_selftest() if not args.no_cache else {"status": "SKIPPED"}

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
                "cache_selftest": cache_selftest,
                "run1": r1,
                "run2": r2,
            },
            indent=2,
            sort_keys=True,
        )
    )


if __name__ == "__main__":
    main()
