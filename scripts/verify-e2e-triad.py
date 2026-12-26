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


# --- merged scripts/test-slteshka-e2e.py (--selftest-slteshka-e2e) ---
if '--selftest-slteshka-e2e' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-slteshka-e2e']
    _ns = {'__name__': '__main__', '__file__': 'scripts/verify-e2e-triad.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Slteshka E2E Slice on Shared GS Typed Contract & Frame-ABI v1 (LOCAL / TRAINING ONLY).\n\nCompletes Master Plan §5 triad (Office 2048 -> GreenChat -> Slteshka).\nDoes NOT touch production Slteshka or slteshka-ms-mail-postgres-1 / slteshka-save-preview-postgres.\n\nExecutes the connected pipeline twice in isolated /tmp/ directories under env={}:\n  input events (256 security/audit events) -> single-call Frame-ABI pure-GS policy/calc\n  -> decision -> export (deterministic JSON + receipt)\n  -> unexpected policy change (v1 -> v2) -> new active version -> old v1 history intact byte-for-byte\n\nVerifies:\n  1. Event membership & source/sensor identity fingerprints (not just counts/totals).\n  2. Identical-count/identical-total-severity event substitution caught and rejected (rc=4).\n  3. Source/sensor identity tamper caught and rejected (rc=5).\n  4. Invalid source type (rc=2), invalid event payload (rc=3), and bad magic/header (rc=1) fail closed.\n  5. Mid-write crash atomicity preserves v1 export byte-for-byte.\n  6. History preservation gates (6=downgrade, 7=non-atomic, 8=tamper).\n  7. Two independent /tmp/ runs under env={} produce identical hashes with clean teardown.\n"""\nfrom __future__ import annotations\n\nimport hashlib\nimport json\nimport os\nimport re\nimport shutil\nimport struct\nimport subprocess\nimport tempfile\nimport time\nfrom pathlib import Path\nfrom typing import Any\n\nROOT = Path(__file__).resolve().parent.parent\nCONTRACT_GS = ROOT / "integration" / "e2e-contracts" / "slteshka_e2e_contract.gs"\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\nMORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"\n\nNUM_EVENTS = 256\nFRAME_GEO = 1296\nFRAME_MAGIC = 1196639793  # "GSF1"\nSCALAR_ORDINAL = 9\nSALT = 919\n\nSOURCE_TYPES = {1: "mail_gateway", 2: "auth_edge", 3: "endpoint_agent", 4: "db_audit"}\nSENSORS = {1: "dkim_scanner", 2: "siem_collector", 3: "edr_hook", 4: "wal_observer"}\nDECISIONS = {0: "BLOCK_ISOLATE", 1: "ESCALATE_SOC", 2: "QUARANTINE_HOLD", 3: "ALLOW_LOG"}\n\nPOLICIES = {\n    1: {"version": 1, "name": "slt-policy-v1-baseline", "escalate_thr": 680, "base_retention_days": 30},\n    2: {"version": 2, "name": "slt-policy-v2-hardened", "escalate_thr": 480, "base_retention_days": 45},\n}\n\nFN_RE = re.compile(r"^\\s*fn\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)", re.M)\n\n\ndef sha256_bytes(data: bytes) -> str:\n    return hashlib.sha256(data).hexdigest()\n\n\ndef sha256_file(path: Path) -> str:\n    return sha256_bytes(path.read_bytes())\n\n\ndef short_hash31(hex_digest: str) -> int:\n    return int(hex_digest[:8], 16) & 0x7FFFFFFF\n\n\ndef check_static_contract() -> tuple[int, int, int]:\n    src = CONTRACT_GS.read_text()\n    fns = FN_RE.findall(src)\n    names = [n for n, _ in fns]\n    if len(names) != len(set(names)):\n        raise RuntimeError("DUPLICATE_LOCAL_FNS")\n    max_args = 0\n    for name, params in fns:\n        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])\n        if argc > 6:\n            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc}")\n        max_args = max(max_args, argc)\n    my_public = set(names)\n    cross_dups = 0\n    for p in sorted((ROOT / "std").glob("*.gs")):\n        if p == CONTRACT_GS:\n            continue\n        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}\n        overlap = my_public & other\n        if overlap:\n            cross_dups += len(overlap)\n            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")\n    return len(names), max_args, cross_dups\n\n\ndef compile_scalar_gs(out_path: Path) -> None:\n    res = subprocess.run(\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\n         "--ordinal", str(SCALAR_ORDINAL), "--regions", "0", "--scalars", "6"],\n        capture_output=True, text=True, timeout=60,\n    )\n    if res.returncode != 0:\n        raise RuntimeError(f"Slteshka scalar compile failed:\\n{res.stdout}\\n{res.stderr}")\n    os.chmod(out_path, 0o755)\n\n\ndef compile_batch_gs(out_path: Path) -> None:\n    res = subprocess.run(\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\n         "--ordinal", "-1", "--regions", "1", "--scalars", "0",\n         "--geo", f"{FRAME_GEO},0,0,0,0,0,0,0", "--region-result"],\n        capture_output=True, text=True, timeout=60,\n    )\n    if res.returncode != 0:\n        raise RuntimeError(f"Slteshka batch Frame-ABI compile failed:\\n{res.stdout}\\n{res.stderr}")\n    os.chmod(out_path, 0o755)\n\n\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\n\n\ndef call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:\n    res = subprocess.run(\n        [str(elf)], input=struct.pack("<6q", op, a, b, c, d, e),\n        capture_output=True, env={}, timeout=10,\n    )\n    if res.returncode != 0 or len(res.stdout) < 8:\n        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode}")\n    return struct.unpack("<q", res.stdout[:8])[0]\n\n\ndef call_batch_frame(elf: Path, events: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> list[int]:\n    words = [0] * FRAME_GEO\n    words[0] = magic\n    words[1] = 1\n    words[2] = 1\n    words[3] = len(events)\n    words[4] = policy["version"]\n    words[5] = policy["escalate_thr"]\n    words[6] = policy["base_retention_days"]\n    words[7] = SALT\n    for i, ev in enumerate(events):\n        base = 8 + i * 5\n        words[base + 0] = ev["event_id"]\n        words[base + 1] = ev["severity_score"]\n        words[base + 2] = ev["source_type"]\n        words[base + 3] = (ev["cred_flag"] & 1) | ((ev["anom_flag"] & 1) << 1)\n        words[base + 4] = ev["sensor_id"]\n    payload = struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)\n    res = subprocess.run([str(elf)], input=payload, capture_output=True, env={}, timeout=30)\n    if res.returncode != 0 or len(res.stdout) < 72:\n        raise RuntimeError(f"Slteshka batch ELF failed rc={res.returncode} stdout_len={len(res.stdout)}")\n    return list(struct.unpack("<18i", res.stdout[:72]))\n\n\ndef generate_events() -> list[dict[str, Any]]:\n    events = []\n    for i in range(1, NUM_EVENTS + 1):\n        stype = ((i * 3 + 2) % 4) + 1\n        sensor = ((i * 5 + 1) % 4) + 1\n        sev = (i * 79 + 23) % 1001\n        cred = 1 if (i % 17 == 0) else 0\n        anom = 1 if (i % 13 == 0) else 0\n        events.append({\n            "event_id": i, "severity_score": sev, "source_type": stype, "source_type_name": SOURCE_TYPES[stype],\n            "sensor_id": sensor, "sensor": SENSORS[sensor], "cred_flag": cred, "anom_flag": anom,\n        })\n    return events\n\n\ndef ref_mix64(x: int) -> int:\n    a = (x ^ (x >> 17)) * 1315423911\n    b = (a ^ (a >> 13)) * 2654435761\n    return (b ^ (b >> 16)) & 0x7FFFFFFF\n\n\ndef ref_eval(events: list[dict[str, Any]], policy: dict[str, Any]) -> dict[str, Any]:\n    esc_thr = policy["escalate_thr"]\n    quar_thr = esc_thr - 200 if esc_thr > 200 else 0\n    blk_thr = 1000 if esc_thr + 150 > 1000 else esc_thr + 150\n    base_days = policy["base_retention_days"]\n    tot_sev = 0\n    tot_ret = 0\n    mfp = 0\n    sfp = 0\n    cats = [0, 0, 0, 0]\n    mh = hashlib.sha256()\n    sh = hashlib.sha256()\n    for ev in events:\n        s = ev["severity_score"]\n        stype = ev["source_type"]\n        cred = ev["cred_flag"]\n        anom = ev["anom_flag"]\n        sensor = ev["sensor_id"]\n        if (anom == 1 and s >= blk_thr) or (cred == 1 and stype == 1):\n            dec = 0\n        elif cred == 1 or s >= esc_thr:\n            dec = 1\n        elif anom == 1 or s >= quar_thr:\n            dec = 2\n        else:\n            dec = 3\n        ret = base_days * 4 if dec == 1 else (base_days * 2 if dec == 2 else (max(14, base_days) if dec == 0 else base_days))\n        tot_sev += s\n        tot_ret += ret\n        cats[dec] += 1\n        h1 = ref_mix64(ev["event_id"] * 1031 + stype * 47 + sensor * 13 + SALT)\n        h2 = ref_mix64(h1 ^ (s * 269 + dec * 107)) & 0x7FFFFFFF\n        mfp = (mfp ^ h2) & 0x7FFFFFFF\n        sfp = (sfp ^ ref_mix64(ev["event_id"] * 149 + stype * 37 + sensor * 997)) & 0x7FFFFFFF\n        mh.update(f"{ev[\'event_id\']}:{s}:{stype}:{dec}:{sensor}\\n".encode())\n        sh.update(f"{ev[\'event_id\']}:{SOURCE_TYPES[stype]}:{SENSORS[sensor]}\\n".encode())\n    r0 = ref_mix64(policy["version"] * 109 + len(events) * 53 + tot_sev)\n    r1 = ref_mix64(r0 ^ (tot_ret * 83 + mfp))\n    rcpt = ref_mix64(r1 ^ (sfp * 29 + cats[0] * 5 + cats[1] * 7 + cats[2] * 11 + cats[3] * 13)) & 0x7FFFFFFF\n    return {\n        "event_count": len(events), "total_severity": tot_sev, "total_retention_days": tot_ret,\n        "member_fp31": mfp, "source_fp31": sfp, "cat_counts": cats,\n        "decision_counts": {DECISIONS[i]: cats[i] for i in range(4)},\n        "receipt_fp31": rcpt,\n        "membership_sha256": mh.hexdigest(),\n        "source_identity_sha256": sh.hexdigest(),\n    }\n\n\ndef verify_out(out: list[int], ref: dict[str, Any], policy: dict[str, Any], label: str) -> None:\n    assert out[0] == FRAME_MAGIC and out[1] == 0 and out[2] == 14, f"{label}: bad hdr {out[:4]}"\n    assert out[3] == ref["receipt_fp31"], f"{label}: rcpt {out[3]} != {ref[\'receipt_fp31\']}"\n    assert out[4] == ref["event_count"] and out[5] == ref["total_severity"] and out[6] == ref["total_retention_days"]\n    assert out[7] == ref["member_fp31"] and out[8] == ref["source_fp31"]\n    assert out[9:13] == ref["cat_counts"], f"{label}: cats {out[9:13]} != {ref[\'cat_counts\']}"\n    assert out[13] == policy["version"] and out[14] == policy["escalate_thr"] and out[15] == policy["base_retention_days"]\n    assert out[16] == SALT and out[17] == ref["receipt_fp31"]\n\n\ndef atomic_write_bytes(target: Path, data: bytes, simulate_crash: bool = False) -> None:\n    target.parent.mkdir(parents=True, exist_ok=True)\n    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")\n    with open(tmp, "wb") as f:\n        if simulate_crash:\n            f.write(data[: max(1, len(data) // 3)])\n            f.flush()\n            os.fsync(f.fileno())\n            raise IOError("SIMULATED_MID_WRITE_CRASH")\n        f.write(data)\n        f.flush()\n        os.fsync(f.fileno())\n    os.replace(tmp, target)\n    dir_fd = os.open(str(target.parent), os.O_RDONLY)\n    try:\n        os.fsync(dir_fd)\n    finally:\n        os.close(dir_fd)\n\n\ndef run_single(run_id: int) -> dict[str, Any]:\n    work = Path(tempfile.mkdtemp(prefix=f"slteshka_e2e_run{run_id}_"))\n    t0 = time.perf_counter()\n    try:\n        elf_s1, elf_s2 = work / "slt_s1.elf", work / "slt_s2.elf"\n        elf_b1, elf_b2 = work / "slt_b1.elf", work / "slt_b2.elf"\n        compile_scalar_gs(elf_s1)\n        compile_scalar_gs(elf_s2)\n        compile_batch_gs(elf_b1)\n        compile_batch_gs(elf_b2)\n        hs1, hb1 = sha256_file(elf_s1), sha256_file(elf_b1)\n        assert hs1 == sha256_file(elf_s2) and hb1 == sha256_file(elf_b2)\n        assert check_zero_libc(elf_s1) == (0, 0, 0) and check_zero_libc(elf_b1) == (0, 0, 0)\n\n        events = generate_events()\n        input_sha = sha256_bytes(json.dumps(events, sort_keys=True, separators=(",", ":")).encode())\n        assert call_elf(elf_s1, 0) == 1\n        assert call_elf(elf_s1, 1) == NUM_EVENTS\n        assert call_elf(elf_s1, 2, 5) == 0 and call_elf(elf_s1, 3, 5) == 0\n        assert call_elf(elf_s1, 4, 0, 5) == 14\n        assert call_elf(elf_s1, 5, 830, 2, 680, 0, 1) == 0\n        assert call_elf(elf_s1, 10, 2, 2, 100, 100, 1) == 6\n\n        # Policy v1 single-call Frame-ABI batch (under env={})\n        ref_v1 = ref_eval(events, POLICIES[1])\n        t_batch = time.perf_counter()\n        b1 = call_batch_frame(elf_b1, events, POLICIES[1])\n        batch_ms = round((time.perf_counter() - t_batch) * 1000, 2)\n        verify_out(b1, ref_v1, POLICIES[1], "slt_v1")\n        assert call_elf(elf_s1, 8, 1, b1[7], ref_v1["member_fp31"], b1[8], ref_v1["source_fp31"]) == 0\n\n        # Negative: identical-count & identical-total-severity event substitution\n        mut = [dict(ev) for ev in events]\n        mut[0]["severity_score"] += 1\n        mut[1]["severity_score"] -= 1\n        b_mut = call_batch_frame(elf_b1, mut, POLICIES[1])\n        assert b_mut[4] == b1[4] and b_mut[5] == b1[5]\n        assert b_mut[7] != b1[7], "Slteshka Frame-ABI missed identical-severity event swap!"\n        sub_rc = call_elf(elf_s1, 8, 1, b_mut[7], b1[7], b_mut[8], b1[8])\n        assert sub_rc == 4\n\n        # Negative: source/sensor identity tamper\n        src_mut = [dict(ev) for ev in events]\n        src_mut[7]["sensor_id"] = (src_mut[7]["sensor_id"] % 4) + 1\n        b_src = call_batch_frame(elf_b1, src_mut, POLICIES[1])\n        assert b_src[8] != b1[8]\n        src_rc = call_elf(elf_s1, 8, 1, b1[7], b1[7], b_src[8], b1[8])\n        assert src_rc == 5\n\n        # Negative: invalid source type, invalid event payload, & bad magic\n        bad_stype = [dict(ev) for ev in events]\n        bad_stype[3]["source_type"] = 99\n        b_st = call_batch_frame(elf_b1, bad_stype, POLICIES[1])\n        assert b_st[1] == 2\n\n        bad_ev = [dict(ev) for ev in events]\n        bad_ev[5]["severity_score"] = 9999\n        b_ev = call_batch_frame(elf_b1, bad_ev, POLICIES[1])\n        assert b_ev[1] == 3\n\n        b_hdr = call_batch_frame(elf_b1, events, POLICIES[1], magic=0x12345678)\n        assert b_hdr[1] == 1\n\n        # Atomic export v1 + mid-write crash test\n        v1_export_path = work / "exports" / "v1" / "slteshka_export_v1.json"\n        v1_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[1], "summary": ref_v1, "receipt_fp31": b1[3]}, sort_keys=True, indent=2).encode()\n        atomic_write_bytes(v1_export_path, v1_bytes)\n        v1_sha = sha256_file(v1_export_path)\n        crash_caught = False\n        try:\n            atomic_write_bytes(v1_export_path, b"CORRUPT", simulate_crash=True)\n        except IOError:\n            crash_caught = True\n            stale = v1_export_path.with_name(f".{v1_export_path.name}.tmp.{os.getpid()}")\n            if stale.exists():\n                stale.unlink()\n        assert crash_caught and sha256_file(v1_export_path) == v1_sha\n\n        # Unexpected policy change v1 -> v2\n        ref_v2 = ref_eval(events, POLICIES[2])\n        b2 = call_batch_frame(elf_b1, events, POLICIES[2])\n        verify_out(b2, ref_v2, POLICIES[2], "slt_v2")\n        assert b2[3] != b1[3] and b2[7] != b1[7] and b2[8] == b1[8]\n        assert b2[6] > b1[6], "Expected higher total retention under hardened v2 policy"\n\n        v2_export_path = work / "exports" / "v2" / "slteshka_export_v2.json"\n        v2_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[2], "prev_export_sha256": v1_sha, "summary": ref_v2, "receipt_fp31": b2[3]}, sort_keys=True, indent=2).encode()\n        atomic_write_bytes(v2_export_path, v2_bytes)\n        v2_sha = sha256_file(v2_export_path)\n\n        # Old v1 history preserved byte-for-byte\n        v1_reread = sha256_file(v1_export_path)\n        assert v1_reread == v1_sha\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 0\n        assert call_elf(elf_s1, 11, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 7\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v2_sha), 1) == 8\n        assert call_elf(elf_s1, 10, 2, 1, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 6\n\n        return {\n            "run_id": run_id, "status": "PASS", "contour": "local_training_only",\n            "empty_env": True,\n            "gs_scalar_elf_sha256": hs1, "gs_scalar_elf_bytes": elf_s1.stat().st_size,\n            "gs_batch_elf_sha256": hb1, "gs_batch_elf_bytes": elf_b1.stat().st_size,\n            "batch_v1_ms": batch_ms,\n            "input_sha256": input_sha,\n            "v1": {"receipt_fp31": b1[3], "member_fp31": b1[7], "source_fp31": b1[8], "total_severity": b1[5], "total_retention_days": b1[6], "decision_counts": ref_v1["decision_counts"], "export_sha256": v1_sha},\n            "v2": {"receipt_fp31": b2[3], "member_fp31": b2[7], "source_fp31": b2[8], "total_severity": b2[5], "total_retention_days": b2[6], "decision_counts": ref_v2["decision_counts"], "export_sha256": v2_sha},\n            "negative_checks": {"event_swap_rc": sub_rc, "source_tamper_rc": src_rc, "bad_source_type_rc": b_st[1], "bad_event_rc": b_ev[1], "bad_magic_rc": b_hdr[1], "crash_safe": True, "history_gates": [6, 7, 8]},\n            "total_e2e_ms": round((time.perf_counter() - t0) * 1000, 2),\n        }\n    finally:\n        shutil.rmtree(work, ignore_errors=True)\n\n\ndef main() -> None:\n    fn_count, max_args, cross_dups = check_static_contract()\n    res_mor = subprocess.run(\n        ["sh", str(MORATORIUM), "--check-list"],\n        input="integration/e2e-contracts/slteshka_e2e_contract.gs\\nscripts/test-slteshka-e2e.py\\n",\n        capture_output=True, text=True, timeout=15,\n    )\n    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:\n        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\\n{res_mor.stderr}")\n    r1 = run_single(1)\n    r2 = run_single(2)\n    identical = (r1["gs_scalar_elf_sha256"] == r2["gs_scalar_elf_sha256"] and r1["gs_batch_elf_sha256"] == r2["gs_batch_elf_sha256"] and r1["v1"] == r2["v1"] and r1["v2"] == r2["v2"])\n    if not identical:\n        raise RuntimeError("Slteshka RUN1 and RUN2 diverged!")\n    print(json.dumps({\n        "status": "PASS", "contour": "local_training_only",\n        "phase0_moratorium": "PHASE0_MORATORIUM_OK",\n        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},\n        "two_independent_runs_identical": identical,\n        "run1": r1, "run2": r2,\n    }, indent=2, sort_keys=True))\n\n\n# --- merged scripts/test-slteshka-sec-guard.py (--selftest-sec-guard) ---\nif \'--selftest-sec-guard\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-sec-guard\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-slteshka-e2e.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Regression guard for slteshka_security_engine_v102.gs exponential fanout.\\n\\nVerifies:\\n  1. Every slt_v86_post..slt_v102_post function binds `let prev = slt_v{N-1}_post(...) in`\\n     and calls `slt_v{N-1}_post(` EXACTLY ONCE (preventing 2^17 eager-ternary fanout).\\n  2. Early guard `r != 3000051 ? r :` avoids unnecessary nested checks on non-base results.\\n  3. Negative input sentinel guards v22_word, v24_word, v26_word -> 99000.\\n  4. Enforce bit distinguishes 5160100 vs 5160101 in slt_v102_post.\\n  5. Entry point calls slt_v102_strip_v22(v22_word).\\n"""\\nfrom __future__ import annotations\\n\\nimport re\\nimport sys\\nfrom pathlib import Path\\n\\nROOT = Path(__file__).resolve().parent.parent\\nSRC = ROOT / "integration" / "slteshka" / "slteshka_security_engine_v102.gs"\\n\\n\\ndef _fn_body(text: str, name: str) -> str:\\n    m = re.search(rf"fn {re.escape(name)}\\\\([^)]*\\\\)\\\\s*->\\\\s*int\\\\s*=\\\\s*(.*?);\\\\s*(?:\\\\n|$)", text, re.S)\\n    assert m, f"FAIL missing function: {name}"\\n    return m.group(1)\\n\\n\\ndef main() -> int:\\n    assert SRC.is_file(), f"FAIL missing source: {SRC}"\\n    src = SRC.read_text(encoding="utf-8")\\n\\n    # 1. No exponential eager-ternary fanout in slt_v86_post..slt_v102_post\\n    for ver in range(86, 103):\\n        fn_name = f"slt_v{ver}_post"\\n        prev_fn = f"slt_v{ver - 1}_post"\\n        body = _fn_body(src, fn_name)\\n        assert f"let prev = {prev_fn}(" in body, f"FAIL {fn_name}: missing `let prev = {prev_fn}(` binding"\\n        call_count = body.count(f"{prev_fn}(")\\n        assert call_count == 1, f"FAIL {fn_name}: {prev_fn}( called {call_count} times (expected 1; exponential fanout risk)"\\n\\n    # 2. Early guard in slt_v102_post must return `r`, not `prev`\\n    v102_post = _fn_body(src, "slt_v102_post")\\n    assert "r != 3000051 ? r :" in v102_post, "FAIL slt_v102_post: early guard must return r"\\n\\n    # 3. Enforce bit distinction in slt_v102_post\\n    assert "(b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101))" in v102_post, (\\n        "FAIL slt_v102_post: enforce bit mapping mutated"\\n    )\\n\\n    # 4. Negative input sentinel & strip_v22 in entry point\\n    entry = _fn_body(src, "slteshka_security_engine_v102")\\n    assert "(v22_word < 0 || v24_word < 0 || v26_word < 0) ? 99000 :" in entry, (\\n        "FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000"\\n    )\\n    assert "slt_v102_strip_v22(v22_word)," in entry, "FAIL slt_v102_strip_v22: entry must strip v22_word"\\n\\n    print("SLTESHA_SEC_GUARD_PASS versions=v86..v102 fanout=1x")\\n    return 0\\n\\n\\nif __name__ == "__main__":\\n    raise SystemExit(main())\\n\', \'scripts/test-slteshka-sec-guard.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\n# --- merged scripts/test-greenchat-e2e.py (--selftest-greenchat-e2e) ---\nif \'--selftest-greenchat-e2e\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-greenchat-e2e\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-slteshka-e2e.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""GreenChat E2E Slice on Shared GS Typed Contract & Frame-ABI v1 (LOCAL / TRAINING ONLY).\\n\\nExecutes the connected 8-stage pipeline twice in isolated /tmp/ directories:\\n  input messages (256 msgs) -> single-call Frame-ABI pure-GS policy/calc\\n  -> decision -> export (deterministic JSON + receipt)\\n  -> unexpected policy change (v1 -> v2) -> new active version -> old v1 history intact\\n\\nVerifies:\\n  1. Message membership & sender/source identity fingerprints (not just counts/scores).\\n  2. Identical-count/identical-total-risk message swap caught and rejected (rc=4).\\n  3. Sender/source identity tamper caught and rejected (rc=5).\\n  4. Invalid channel (rc=2) and bad magic/header (rc=1) fail closed in Frame-ABI.\\n  5. Mid-write crash atomicity preserves v1 export byte-for-byte.\\n  6. History preservation gates (6=downgrade, 7=non-atomic, 8=tamper).\\n  7. Two independent /tmp/ runs produce identical hashes with clean teardown.\\n"""\\nfrom __future__ import annotations\\n\\nimport hashlib\\nimport json\\nimport os\\nimport re\\nimport shutil\\nimport struct\\nimport subprocess\\nimport tempfile\\nimport time\\nfrom pathlib import Path\\nfrom typing import Any\\n\\nROOT = Path(__file__).resolve().parent.parent\\nCONTRACT_GS = ROOT / "integration" / "e2e-contracts" / "greenchat_e2e_contract.gs"\\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\\nMORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"\\n\\nNUM_MSGS = 256\\nFRAME_GEO = 1296\\nFRAME_MAGIC = 1196639793  # "GSF1"\\nSCALAR_ORDINAL = 8\\nSALT = 777\\n\\nCHANNELS = {1: "general", 2: "support", 3: "finance", 4: "security"}\\nSOURCES = {1: "user", 2: "bot", 3: "webhook", 4: "admin"}\\nDECISIONS = {0: "BLOCK_SPAM_PII", 1: "ESCALATE_SECURITY", 2: "QUARANTINE_REVIEW", 3: "ALLOW_DELIVER"}\\n\\nPOLICIES = {\\n    1: {"version": 1, "name": "gc-policy-v1-baseline", "escalate_thr": 700, "base_retention_days": 30},\\n    2: {"version": 2, "name": "gc-policy-v2-strict", "escalate_thr": 500, "base_retention_days": 45},\\n}\\n\\nFN_RE = re.compile(r"^\\\\s*fn\\\\s+([A-Za-z_][A-Za-z0-9_]*)\\\\s*\\\\(([^)]*)\\\\)", re.M)\\n\\n\\ndef sha256_bytes(data: bytes) -> str:\\n    return hashlib.sha256(data).hexdigest()\\n\\n\\ndef sha256_file(path: Path) -> str:\\n    return sha256_bytes(path.read_bytes())\\n\\n\\ndef short_hash31(hex_digest: str) -> int:\\n    return int(hex_digest[:8], 16) & 0x7FFFFFFF\\n\\n\\ndef check_static_contract() -> tuple[int, int, int]:\\n    src = CONTRACT_GS.read_text()\\n    fns = FN_RE.findall(src)\\n    names = [n for n, _ in fns]\\n    if len(names) != len(set(names)):\\n        raise RuntimeError("DUPLICATE_LOCAL_FNS")\\n    max_args = 0\\n    for name, params in fns:\\n        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])\\n        if argc > 6:\\n            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc}")\\n        max_args = max(max_args, argc)\\n    my_public = set(names)\\n    cross_dups = 0\\n    for p in sorted((ROOT / "std").glob("*.gs")):\\n        if p == CONTRACT_GS:\\n            continue\\n        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}\\n        overlap = my_public & other\\n        if overlap:\\n            cross_dups += len(overlap)\\n            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")\\n    return len(names), max_args, cross_dups\\n\\n\\ndef compile_scalar_gs(out_path: Path) -> None:\\n    res = subprocess.run(\\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\\n         "--ordinal", str(SCALAR_ORDINAL), "--regions", "0", "--scalars", "6"],\\n        capture_output=True, text=True, timeout=60,\\n    )\\n    if res.returncode != 0:\\n        raise RuntimeError(f"GreenChat scalar compile failed:\\\\n{res.stdout}\\\\n{res.stderr}")\\n    os.chmod(out_path, 0o755)\\n\\n\\ndef compile_batch_gs(out_path: Path) -> None:\\n    res = subprocess.run(\\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\\n         "--ordinal", "-1", "--regions", "1", "--scalars", "0",\\n         "--geo", f"{FRAME_GEO},0,0,0,0,0,0,0", "--region-result"],\\n        capture_output=True, text=True, timeout=60,\\n    )\\n    if res.returncode != 0:\\n        raise RuntimeError(f"GreenChat batch Frame-ABI compile failed:\\\\n{res.stdout}\\\\n{res.stderr}")\\n    os.chmod(out_path, 0o755)\\n\\n\\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout\\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout\\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\\n\\n\\ndef call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:\\n    res = subprocess.run(\\n        [str(elf)], input=struct.pack("<6q", op, a, b, c, d, e),\\n        capture_output=True, env={"PATH": ""}, timeout=10,\\n    )\\n    if res.returncode != 0 or len(res.stdout) < 8:\\n        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode}")\\n    return struct.unpack("<q", res.stdout[:8])[0]\\n\\n\\ndef call_batch_frame(elf: Path, msgs: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> list[int]:\\n    words = [0] * FRAME_GEO\\n    words[0] = magic\\n    words[1] = 1\\n    words[2] = 1\\n    words[3] = len(msgs)\\n    words[4] = policy["version"]\\n    words[5] = policy["escalate_thr"]\\n    words[6] = policy["base_retention_days"]\\n    words[7] = SALT\\n    for i, m in enumerate(msgs):\\n        base = 8 + i * 5\\n        words[base + 0] = m["msg_id"]\\n        words[base + 1] = m["risk_score"]\\n        words[base + 2] = m["channel_id"]\\n        words[base + 3] = (m["pii_flag"] & 1) | ((m["spam_flag"] & 1) << 1)\\n        words[base + 4] = m["source_id"]\\n    payload = struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)\\n    res = subprocess.run([str(elf)], input=payload, capture_output=True, env={"PATH": ""}, timeout=30)\\n    if res.returncode != 0 or len(res.stdout) < 72:\\n        raise RuntimeError(f"GreenChat batch ELF failed rc={res.returncode} stdout_len={len(res.stdout)}")\\n    return list(struct.unpack("<18i", res.stdout[:72]))\\n\\n\\ndef generate_messages() -> list[dict[str, Any]]:\\n    msgs = []\\n    for i in range(1, NUM_MSGS + 1):\\n        ch = ((i * 3 + 1) % 4) + 1\\n        src = ((i * 5 + 2) % 4) + 1\\n        risk = (i * 73 + 19) % 1001\\n        pii = 1 if (i % 19 == 0) else 0\\n        spam = 1 if (i % 11 == 0) else 0\\n        msgs.append({\\n            "msg_id": i, "risk_score": risk, "channel_id": ch, "channel": CHANNELS[ch],\\n            "source_id": src, "source": SOURCES[src], "pii_flag": pii, "spam_flag": spam,\\n        })\\n    return msgs\\n\\n\\ndef ref_mix64(x: int) -> int:\\n    a = (x ^ (x >> 17)) * 1315423911\\n    b = (a ^ (a >> 13)) * 2654435761\\n    return (b ^ (b >> 16)) & 0x7FFFFFFF\\n\\n\\ndef ref_eval(msgs: list[dict[str, Any]], policy: dict[str, Any]) -> dict[str, Any]:\\n    esc_thr = policy["escalate_thr"]\\n    quar_thr = esc_thr - 200 if esc_thr > 200 else 0\\n    blk_thr = 1000 if esc_thr + 150 > 1000 else esc_thr + 150\\n    base_days = policy["base_retention_days"]\\n    tot_risk = 0\\n    tot_ret = 0\\n    mfp = 0\\n    sfp = 0\\n    cats = [0, 0, 0, 0]\\n    mh = hashlib.sha256()\\n    sh = hashlib.sha256()\\n    for m in msgs:\\n        r = m["risk_score"]\\n        ch = m["channel_id"]\\n        pii = m["pii_flag"]\\n        spam = m["spam_flag"]\\n        src = m["source_id"]\\n        if (spam == 1 and r >= blk_thr) or (pii == 1 and ch == 1):\\n            dec = 0\\n        elif pii == 1 or r >= esc_thr:\\n            dec = 1\\n        elif spam == 1 or r >= quar_thr:\\n            dec = 2\\n        else:\\n            dec = 3\\n        ret = base_days * 4 if dec == 1 else (base_days * 2 if dec == 2 else (max(7, base_days) if dec == 0 else base_days))\\n        tot_risk += r\\n        tot_ret += ret\\n        cats[dec] += 1\\n        h1 = ref_mix64(m["msg_id"] * 1013 + ch * 41 + src * 11 + SALT)\\n        h2 = ref_mix64(h1 ^ (r * 263 + dec * 101)) & 0x7FFFFFFF\\n        mfp = (mfp ^ h2) & 0x7FFFFFFF\\n        sfp = (sfp ^ ref_mix64(m["msg_id"] * 137 + src * 983)) & 0x7FFFFFFF\\n        mh.update(f"{m[\\\'msg_id\\\']}:{r}:{ch}:{dec}:{src}\\\\n".encode())\\n        sh.update(f"{m[\\\'msg_id\\\']}:{SOURCES[src]}\\\\n".encode())\\n    r0 = ref_mix64(policy["version"] * 103 + len(msgs) * 43 + tot_risk)\\n    r1 = ref_mix64(r0 ^ (tot_ret * 79 + mfp))\\n    rcpt = ref_mix64(r1 ^ (sfp * 23 + cats[0] * 5 + cats[1] * 7 + cats[2] * 11 + cats[3] * 13)) & 0x7FFFFFFF\\n    return {\\n        "msg_count": len(msgs), "total_risk": tot_risk, "total_retention_days": tot_ret,\\n        "member_fp31": mfp, "source_fp31": sfp, "cat_counts": cats,\\n        "decision_counts": {DECISIONS[i]: cats[i] for i in range(4)},\\n        "receipt_fp31": rcpt,\\n        "membership_sha256": mh.hexdigest(),\\n        "source_identity_sha256": sh.hexdigest(),\\n    }\\n\\n\\ndef verify_out(out: list[int], ref: dict[str, Any], policy: dict[str, Any], label: str) -> None:\\n    assert out[0] == FRAME_MAGIC and out[1] == 0 and out[2] == 14, f"{label}: bad hdr {out[:4]}"\\n    assert out[3] == ref["receipt_fp31"], f"{label}: rcpt {out[3]} != {ref[\\\'receipt_fp31\\\']}"\\n    assert out[4] == ref["msg_count"] and out[5] == ref["total_risk"] and out[6] == ref["total_retention_days"]\\n    assert out[7] == ref["member_fp31"] and out[8] == ref["source_fp31"]\\n    assert out[9:13] == ref["cat_counts"], f"{label}: cats {out[9:13]} != {ref[\\\'cat_counts\\\']}"\\n    assert out[13] == policy["version"] and out[14] == policy["escalate_thr"] and out[15] == policy["base_retention_days"]\\n    assert out[16] == SALT and out[17] == ref["receipt_fp31"]\\n\\n\\ndef atomic_write_bytes(target: Path, data: bytes, simulate_crash: bool = False) -> None:\\n    target.parent.mkdir(parents=True, exist_ok=True)\\n    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")\\n    with open(tmp, "wb") as f:\\n        if simulate_crash:\\n            f.write(data[: max(1, len(data) // 3)])\\n            f.flush()\\n            os.fsync(f.fileno())\\n            raise IOError("SIMULATED_MID_WRITE_CRASH")\\n        f.write(data)\\n        f.flush()\\n        os.fsync(f.fileno())\\n    os.replace(tmp, target)\\n    dir_fd = os.open(str(target.parent), os.O_RDONLY)\\n    try:\\n        os.fsync(dir_fd)\\n    finally:\\n        os.close(dir_fd)\\n\\n\\ndef run_single(run_id: int) -> dict[str, Any]:\\n    work = Path(tempfile.mkdtemp(prefix=f"greenchat_e2e_run{run_id}_"))\\n    t0 = time.perf_counter()\\n    try:\\n        elf_s1, elf_s2 = work / "gc_s1.elf", work / "gc_s2.elf"\\n        elf_b1, elf_b2 = work / "gc_b1.elf", work / "gc_b2.elf"\\n        compile_scalar_gs(elf_s1); compile_scalar_gs(elf_s2)\\n        compile_batch_gs(elf_b1); compile_batch_gs(elf_b2)\\n        hs1, hb1 = sha256_file(elf_s1), sha256_file(elf_b1)\\n        assert hs1 == sha256_file(elf_s2) and hb1 == sha256_file(elf_b2)\\n        assert check_zero_libc(elf_s1) == (0, 0, 0) and check_zero_libc(elf_b1) == (0, 0, 0)\\n\\n        msgs = generate_messages()\\n        input_sha = sha256_bytes(json.dumps(msgs, sort_keys=True, separators=(",", ":")).encode())\\n        assert call_elf(elf_s1, 0) == 1\\n        assert call_elf(elf_s1, 1) == NUM_MSGS\\n        assert call_elf(elf_s1, 2, 5) == 0 and call_elf(elf_s1, 3, 5) == 0\\n        assert call_elf(elf_s1, 4, 0, 3) == 7\\n        assert call_elf(elf_s1, 5, 850, 2, 700, 0, 1) == 0\\n        assert call_elf(elf_s1, 10, 2, 2, 100, 100, 1) == 6\\n\\n        # Policy v1 single-call Frame-ABI batch\\n        ref_v1 = ref_eval(msgs, POLICIES[1])\\n        b1 = call_batch_frame(elf_b1, msgs, POLICIES[1])\\n        verify_out(b1, ref_v1, POLICIES[1], "gc_v1")\\n        assert call_elf(elf_s1, 8, 1, b1[7], ref_v1["member_fp31"], b1[8], ref_v1["source_fp31"]) == 0\\n\\n        # Negative: identical-count & identical-total-risk message substitution\\n        mut = [dict(m) for m in msgs]\\n        mut[0]["risk_score"] += 1\\n        mut[1]["risk_score"] -= 1\\n        b_mut = call_batch_frame(elf_b1, mut, POLICIES[1])\\n        assert b_mut[4] == b1[4] and b_mut[5] == b1[5]\\n        assert b_mut[7] != b1[7], "GreenChat Frame-ABI missed identical-risk message swap!"\\n        sub_rc = call_elf(elf_s1, 8, 1, b_mut[7], b1[7], b_mut[8], b1[8])\\n        assert sub_rc == 4\\n\\n        # Negative: sender/source identity tamper\\n        src_mut = [dict(m) for m in msgs]\\n        src_mut[7]["source_id"] = (src_mut[7]["source_id"] % 4) + 1\\n        b_src = call_batch_frame(elf_b1, src_mut, POLICIES[1])\\n        assert b_src[8] != b1[8]\\n        src_rc = call_elf(elf_s1, 8, 1, b1[7], b1[7], b_src[8], b1[8])\\n        assert src_rc == 5\\n\\n        # Negative: invalid channel & bad magic\\n        bad_ch = [dict(m) for m in msgs]\\n        bad_ch[3]["channel_id"] = 99\\n        b_ch = call_batch_frame(elf_b1, bad_ch, POLICIES[1])\\n        assert b_ch[1] == 2\\n        b_hdr = call_batch_frame(elf_b1, msgs, POLICIES[1], magic=0x12345678)\\n        assert b_hdr[1] == 1\\n\\n        # Atomic export v1 + crash test\\n        v1_export_path = work / "exports" / "v1" / "greenchat_export_v1.json"\\n        v1_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[1], "summary": ref_v1, "receipt_fp31": b1[3]}, sort_keys=True, indent=2).encode()\\n        atomic_write_bytes(v1_export_path, v1_bytes)\\n        v1_sha = sha256_file(v1_export_path)\\n        crash_caught = False\\n        try:\\n            atomic_write_bytes(v1_export_path, b"CORRUPT", simulate_crash=True)\\n        except IOError:\\n            crash_caught = True\\n            stale = v1_export_path.with_name(f".{v1_export_path.name}.tmp.{os.getpid()}")\\n            if stale.exists():\\n                stale.unlink()\\n        assert crash_caught and sha256_file(v1_export_path) == v1_sha\\n\\n        # Policy change v1 -> v2\\n        ref_v2 = ref_eval(msgs, POLICIES[2])\\n        b2 = call_batch_frame(elf_b1, msgs, POLICIES[2])\\n        verify_out(b2, ref_v2, POLICIES[2], "gc_v2")\\n        assert b2[3] != b1[3] and b2[7] != b1[7] and b2[8] == b1[8]\\n        assert b2[6] > b1[6], "Expected higher total retention under stricter v2 policy"\\n\\n        v2_export_path = work / "exports" / "v2" / "greenchat_export_v2.json"\\n        v2_bytes = json.dumps({"contour": "local_training_only", "policy": POLICIES[2], "prev_export_sha256": v1_sha, "summary": ref_v2, "receipt_fp31": b2[3]}, sort_keys=True, indent=2).encode()\\n        atomic_write_bytes(v2_export_path, v2_bytes)\\n        v2_sha = sha256_file(v2_export_path)\\n\\n        # History preservation check\\n        v1_reread = sha256_file(v1_export_path)\\n        assert v1_reread == v1_sha\\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 0\\n        assert call_elf(elf_s1, 11, 1, 2, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 7\\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_sha), short_hash31(v2_sha), 1) == 8\\n        assert call_elf(elf_s1, 10, 2, 1, short_hash31(v1_sha), short_hash31(v1_reread), 1) == 6\\n\\n        return {\\n            "run_id": run_id, "status": "PASS", "contour": "local_training_only",\\n            "gs_scalar_elf_sha256": hs1, "gs_batch_elf_sha256": hb1,\\n            "gs_batch_elf_bytes": elf_b1.stat().st_size,\\n            "input_sha256": input_sha,\\n            "v1": {"receipt_fp31": b1[3], "member_fp31": b1[7], "source_fp31": b1[8], "total_retention_days": b1[6], "decision_counts": ref_v1["decision_counts"], "export_sha256": v1_sha},\\n            "v2": {"receipt_fp31": b2[3], "member_fp31": b2[7], "source_fp31": b2[8], "total_retention_days": b2[6], "decision_counts": ref_v2["decision_counts"], "export_sha256": v2_sha},\\n            "negative_checks": {"msg_swap_rc": sub_rc, "source_tamper_rc": src_rc, "bad_channel_rc": b_ch[1], "bad_magic_rc": b_hdr[1], "crash_safe": True, "history_gates": [6, 7, 8]},\\n            "total_e2e_ms": round((time.perf_counter() - t0) * 1000, 2),\\n        }\\n    finally:\\n        shutil.rmtree(work, ignore_errors=True)\\n\\n\\ndef main() -> None:\\n    fn_count, max_args, cross_dups = check_static_contract()\\n    res_mor = subprocess.run(\\n        ["sh", str(MORATORIUM), "--check-list"],\\n        input="integration/e2e-contracts/greenchat_e2e_contract.gs\\\\nscripts/test-greenchat-e2e.py\\\\n",\\n        capture_output=True, text=True, timeout=15,\\n    )\\n    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:\\n        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\\\\n{res_mor.stderr}")\\n    r1 = run_single(1)\\n    r2 = run_single(2)\\n    identical = (r1["gs_scalar_elf_sha256"] == r2["gs_scalar_elf_sha256"] and r1["gs_batch_elf_sha256"] == r2["gs_batch_elf_sha256"] and r1["v1"] == r2["v1"] and r1["v2"] == r2["v2"])\\n    if not identical:\\n        raise RuntimeError("GreenChat RUN1 and RUN2 diverged!")\\n    print(json.dumps({\\n        "status": "PASS", "contour": "local_training_only",\\n        "phase0_moratorium": "PHASE0_MORATORIUM_OK",\\n        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},\\n        "two_independent_runs_identical": identical,\\n        "run1": r1, "run2": r2,\\n    }, indent=2, sort_keys=True))\\n\\n\\nif __name__ == "__main__":\\n    main()\\n\', \'scripts/test-greenchat-e2e.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\nif __name__ == "__main__":\n    main()\n', 'scripts/test-slteshka-e2e.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

# --- merged scripts/test-office-2048-e2e.py (--selftest-office-2048-e2e) ---
if '--selftest-office-2048-e2e' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-office-2048-e2e']
    _ns = {'__name__': '__main__', '__file__': 'scripts/verify-e2e-triad.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Office 2048 Full Connected E2E Scenario (LOCAL / TRAINING CONTOUR ONLY).\n\nExecutes the connected 8-stage pipeline twice in isolated /tmp/ directories:\n  input data -> single-call Frame-ABI pure-GS batch calculation (all 2,048 rows)\n  -> screen output -> decision -> deterministic PDF/export\n  -> unexpected policy change (v1 -> v2) -> new active version -> preserved old history\n\nVerifies:\n  1. Single Frame-ABI pure-GS batch call (`o2048_batch_frame`, --geo 10256 --region-result)\n     executes ALL 2,048 rows inside zero-libc ELF64 for both v1 and v2, matching an\n     independent live Python reference bit-for-bit on grand total (lo30/hi), grand tax (lo30/hi),\n     reject counts, row membership fingerprint, source identity fingerprint, and receipt_fp31.\n  2. Scalar contract (`main`, ordinal 18) remains backward-compatible and matches byte-for-byte.\n  3. Identical-sum row substitution is caught and rejected (both Frame-ABI & scalar gate).\n  4. Source identity tamper, invalid currency, bad magic/header fail closed in Frame-ABI.\n  5. Atomic writes (simulated mid-write crash leaves prior v1 PDF intact byte-for-byte).\n  6. Two clean independent runs in /tmp/ confirm identical outputs and clean teardown.\n\nZero derived .elf files are committed to Git (Phase 0 Moratorium compliant).\n"""\nfrom __future__ import annotations\n\nimport hashlib\nimport json\nimport os\nimport re\nimport shutil\nimport struct\nimport subprocess\nimport tempfile\nimport time\nfrom pathlib import Path\nfrom typing import Any\n\nROOT = Path(__file__).resolve().parent.parent\nCONTRACT_GS = ROOT / "integration" / "e2e-contracts" / "office_2048_contract.gs"\nCOMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"\nMORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"\n\nNUM_ROWS = 2048\nFRAME_GEO = 10256\nFRAME_MAGIC = 1196639793  # "GSF1"\nSCALAR_ORDINAL = 8\nSALT = 2048\n\nCURRENCIES = [643, 840, 978, 156]\nCURRENCY_NAME = {643: "RUB", 840: "USD", 978: "EUR", 156: "CNY"}\nSOURCE_NAME = {1: "SRC-ERP-01", 2: "SRC-CRM-02", 3: "SRC-BANK-03", 4: "SRC-EDI-04"}\nREJECT_NAME = {0: "REJECT_SANCTIONS", 1: "REJECT_KYC", 2: "REJECT_LIMIT", 3: "APPROVE_STANDARD"}\n\nPOLICIES = {\n    1: {"version": 1, "name": "policy-v1-baseline", "limit_minor": 50_000_000, "vat_bps": 2000},\n    2: {"version": 2, "name": "policy-v2-tight-vat22", "limit_minor": 35_000_000, "vat_bps": 2200},\n}\n\nFN_RE = re.compile(r"^\\s*fn\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)", re.M)\n\n\ndef sha256_bytes(data: bytes) -> str:\n    return hashlib.sha256(data).hexdigest()\n\n\ndef sha256_file(path: Path) -> str:\n    return sha256_bytes(path.read_bytes())\n\n\ndef short_hash31(hex_digest: str) -> int:\n    return int(hex_digest[:8], 16) & 0x7FFFFFFF\n\n\ndef check_static_contract() -> tuple[int, int, int]:\n    src = CONTRACT_GS.read_text()\n    fns = FN_RE.findall(src)\n    names = [n for n, _ in fns]\n    if len(names) != len(set(names)):\n        raise RuntimeError("DUPLICATE_LOCAL_FNS")\n    max_args = 0\n    for name, params in fns:\n        argc = 0 if not params.strip() else len([p for p in params.split(",") if p.strip()])\n        if argc > 6:\n            raise RuntimeError(f"TOO_MANY_ARGS: {name} has {argc}")\n        max_args = max(max_args, argc)\n    my_public = {n for n in names if n != "main"}\n    cross_dups = 0\n    for p in sorted((ROOT / "std").glob("*.gs")):\n        if p == CONTRACT_GS:\n            continue\n        other = {n for n, _ in FN_RE.findall(p.read_text(errors="ignore"))}\n        overlap = my_public & other\n        if overlap:\n            cross_dups += len(overlap)\n            raise RuntimeError(f"CROSS_STD_DUP with {p.name}: {sorted(overlap)}")\n    return len(names), max_args, cross_dups\n\n\ndef compile_scalar_gs(out_path: Path) -> None:\n    res = subprocess.run(\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\n         "--ordinal", str(SCALAR_ORDINAL), "--regions", "0", "--scalars", "6"],\n        capture_output=True, text=True, timeout=60,\n    )\n    if res.returncode != 0:\n        raise RuntimeError(f"GS scalar compile failed:\\n{res.stdout}\\n{res.stderr}")\n    os.chmod(out_path, 0o755)\n\n\ndef compile_batch_gs(out_path: Path) -> None:\n    res = subprocess.run(\n        ["bash", str(COMPILER), str(CONTRACT_GS), str(out_path),\n         "--ordinal", "-1", "--regions", "1", "--scalars", "0",\n         "--geo", f"{FRAME_GEO},0,0,0,0,0,0,0", "--region-result"],\n        capture_output=True, text=True, timeout=60,\n    )\n    if res.returncode != 0:\n        raise RuntimeError(f"GS batch Frame-ABI compile failed:\\n{res.stdout}\\n{res.stderr}")\n    os.chmod(out_path, 0o755)\n\n\ndef check_zero_libc(elf: Path) -> tuple[int, int, int]:\n    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True).stdout\n    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True).stdout\n    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")\n\n\ndef call_elf(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:\n    res = subprocess.run(\n        [str(elf)],\n        input=struct.pack("<6q", op, a, b, c, d, e),\n        capture_output=True, env={"PATH": ""}, timeout=10,\n    )\n    if res.returncode != 0 or len(res.stdout) < 8:\n        raise RuntimeError(f"ELF call failed op={op} rc={res.returncode} stdout_len={len(res.stdout)}")\n    return struct.unpack("<q", res.stdout[:8])[0]\n\n\ndef pack_batch_frame(rows: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> bytes:\n    words = [0] * FRAME_GEO\n    words[0] = magic\n    words[1] = 1\n    words[2] = 1\n    words[3] = len(rows)\n    words[4] = policy["version"]\n    words[5] = policy["limit_minor"]\n    words[6] = policy["vat_bps"]\n    words[7] = SALT\n    for i, r in enumerate(rows):\n        base = 8 + i * 5\n        words[base + 0] = r["row_id"]\n        words[base + 1] = r["amount_minor"]\n        words[base + 2] = r["currency_code"]\n        words[base + 3] = (r["kyc_ok"] & 1) | ((r["sanctions_clear"] & 1) << 1)\n        words[base + 4] = r["source_id"]\n    return struct.pack("<Q", FRAME_GEO) + struct.pack("<" + "i" * FRAME_GEO, *words)\n\n\ndef call_batch_frame(elf: Path, rows: list[dict[str, Any]], policy: dict[str, Any], magic: int = FRAME_MAGIC) -> list[int]:\n    payload = pack_batch_frame(rows, policy, magic=magic)\n    res = subprocess.run(\n        [str(elf)], input=payload, capture_output=True, env={"PATH": ""}, timeout=30,\n    )\n    if res.returncode != 0 or len(res.stdout) < 80:\n        raise RuntimeError(f"Batch ELF failed rc={res.returncode} stdout_len={len(res.stdout)}")\n    return list(struct.unpack("<20i", res.stdout[:80]))\n\n\ndef generate_input_rows() -> list[dict[str, Any]]:\n    rows = []\n    for i in range(1, NUM_ROWS + 1):\n        curr = CURRENCIES[(i * 7 + 3) % len(CURRENCIES)]\n        src_id = ((i * 5 + 1) % 4) + 1\n        amount_minor = 100_000 + ((i * 28_339) % 58_000_000)\n        kyc_ok = 0 if (i % 41 == 0) else 1\n        sanctions_clear = 0 if (i % 97 == 0) else 1\n        rows.append({\n            "row_id": i,\n            "amount_minor": amount_minor,\n            "currency_code": curr,\n            "currency": CURRENCY_NAME[curr],\n            "source_id": src_id,\n            "source_name": SOURCE_NAME[src_id],\n            "kyc_ok": kyc_ok,\n            "sanctions_clear": sanctions_clear,\n        })\n    return rows\n\n\ndef ref_mix64(x: int) -> int:\n    a = (x ^ (x >> 17)) * 1315423911\n    b = (a ^ (a >> 13)) * 2654435761\n    return (b ^ (b >> 16)) & 0x7FFFFFFF\n\n\ndef ref_row_digest(row_id: int, amount_minor: int, curr_code: int, reject_cat: int, src_id: int) -> int:\n    h1 = ref_mix64(row_id * 1009 + curr_code * 31 + src_id * 7 + SALT)\n    h2 = ref_mix64(h1 ^ (amount_minor * 257 + reject_cat * 97))\n    return h2 & 0x7FFFFFFF\n\n\ndef ref_eval_batch(rows: list[dict[str, Any]], policy: dict[str, Any]) -> dict[str, Any]:\n    sums_by_curr = {c: 0 for c in CURRENCIES}\n    tax_by_curr = {c: 0 for c in CURRENCIES}\n    counts_by_cat = {k: 0 for k in REJECT_NAME}\n    grand_total = 0\n    grand_tax = 0\n    member_acc = 0\n    src_acc = 0\n    member_h = hashlib.sha256()\n    src_h = hashlib.sha256()\n\n    for r in rows:\n        curr = r["currency_code"]\n        amt = r["amount_minor"]\n        src_id = r["source_id"]\n        if r["sanctions_clear"] == 0:\n            cat = 0\n        elif r["kyc_ok"] == 0:\n            cat = 1\n        elif amt > policy["limit_minor"]:\n            cat = 2\n        else:\n            cat = 3\n        tax = (amt * policy["vat_bps"]) // 10000\n        dig = ref_row_digest(r["row_id"], amt, curr, cat, src_id)\n        member_acc = (member_acc ^ dig) & 0x7FFFFFFF\n        src_acc = (src_acc ^ ref_mix64(r["row_id"] * 131 + src_id * 977)) & 0x7FFFFFFF\n        sums_by_curr[curr] += amt\n        tax_by_curr[curr] += tax\n        counts_by_cat[cat] += 1\n        grand_total += amt\n        grand_tax += tax\n        member_h.update(f"{r[\'row_id\']}:{amt}:{curr}:{cat}:{src_id}\\n".encode())\n        src_h.update(f"{r[\'row_id\']}:{SOURCE_NAME[src_id]}\\n".encode())\n\n    tot_lo = grand_total & 0x3FFFFFFF\n    tot_hi = grand_total >> 30\n    tax_lo = grand_tax & 0x3FFFFFFF\n    tax_hi = grand_tax >> 30\n    r0 = ref_mix64(policy["version"] * 101 + len(rows) * 37 + tot_lo)\n    r1 = ref_mix64(r0 ^ (tot_hi * 73 + tax_lo))\n    rcpt = ref_mix64(r1 ^ ((tax_hi * 19 + member_acc) ^ src_acc)) & 0x7FFFFFFF\n\n    return {\n        "row_count": len(rows),\n        "grand_total_minor": grand_total,\n        "grand_tax_minor": grand_tax,\n        "tot_lo30": tot_lo,\n        "tot_hi": tot_hi,\n        "tax_lo30": tax_lo,\n        "tax_hi": tax_hi,\n        "sums_by_currency": {CURRENCY_NAME[c]: sums_by_curr[c] for c in CURRENCIES},\n        "tax_by_currency": {CURRENCY_NAME[c]: tax_by_curr[c] for c in CURRENCIES},\n        "reject_counts": {REJECT_NAME[k]: counts_by_cat[k] for k in REJECT_NAME},\n        "cat_counts_list": [counts_by_cat[0], counts_by_cat[1], counts_by_cat[2], counts_by_cat[3]],\n        "member_fp31": member_acc,\n        "source_fp31": src_acc,\n        "receipt_fp31": rcpt,\n        "membership_sha256": member_h.hexdigest(),\n        "source_identity_sha256": src_h.hexdigest(),\n    }\n\n\ndef verify_batch_output(out: list[int], ref: dict[str, Any], policy: dict[str, Any], label: str) -> None:\n    assert out[0] == FRAME_MAGIC, f"{label}: bad magic {out[0]}"\n    assert out[1] == 0, f"{label}: expected status 0, got {out[1]}"\n    assert out[2] == 16, f"{label}: bad out_len {out[2]}"\n    assert out[3] == ref["receipt_fp31"], f"{label}: receipt mismatch {out[3]} != {ref[\'receipt_fp31\']}"\n    assert out[4] == ref["row_count"], f"{label}: row_count mismatch {out[4]}"\n    assert (out[6] << 30) | out[5] == ref["grand_total_minor"], f"{label}: total mismatch"\n    assert (out[8] << 30) | out[7] == ref["grand_tax_minor"], f"{label}: tax mismatch"\n    assert out[9] == ref["member_fp31"], f"{label}: member_fp31 mismatch {out[9]} != {ref[\'member_fp31\']}"\n    assert out[10] == ref["source_fp31"], f"{label}: source_fp31 mismatch {out[10]} != {ref[\'source_fp31\']}"\n    assert out[11:15] == ref["cat_counts_list"], f"{label}: reject counts mismatch {out[11:15]} != {ref[\'cat_counts_list\']}"\n    assert out[15] == policy["version"], f"{label}: policy_ver mismatch"\n    assert out[16] == SALT, f"{label}: salt mismatch"\n    assert out[17] == policy["vat_bps"], f"{label}: vat_bps mismatch"\n    assert out[18] == policy["limit_minor"], f"{label}: limit_minor mismatch"\n    assert out[19] == ref["receipt_fp31"], f"{label}: mirrored receipt mismatch"\n\n\ndef render_deterministic_pdf(title: str, lines: list[str]) -> bytes:\n    safe_lines = [line.replace("\\\\", "\\\\\\\\").replace("(", "\\\\(").replace(")", "\\\\)") for line in lines]\n    content_parts = ["BT", "/F1 10 Tf", "40 760 Td", "14 TL", f"({title}) Tj", "T*"]\n    for ln in safe_lines:\n        content_parts.append(f"({ln}) Tj")\n        content_parts.append("T*")\n    content_parts.append("ET")\n    stream_bytes = "\\n".join(content_parts).encode("latin-1", errors="replace")\n    objs = [\n        b"1 0 obj\\n<< /Type /Catalog /Pages 2 0 R >>\\nendobj\\n",\n        b"2 0 obj\\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\\nendobj\\n",\n        b"3 0 obj\\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\\nendobj\\n",\n        f"4 0 obj\\n<< /Length {len(stream_bytes)} >>\\nstream\\n".encode() + stream_bytes + b"\\nendstream\\nendobj\\n",\n        b"5 0 obj\\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\\nendobj\\n",\n    ]\n    out = bytearray(b"%PDF-1.4\\n")\n    offsets = [0]\n    for obj in objs:\n        offsets.append(len(out))\n        out.extend(obj)\n    xref_pos = len(out)\n    out.extend(f"xref\\n0 {len(objs) + 1}\\n".encode())\n    out.extend(b"0000000000 65535 f \\n")\n    for off in offsets[1:]:\n        out.extend(f"{off:010d} 00000 n \\n".encode())\n    out.extend(f"trailer\\n<< /Size {len(objs) + 1} /Root 1 0 R >>\\nstartxref\\n{xref_pos}\\n%%EOF\\n".encode())\n    return bytes(out)\n\n\ndef atomic_write_bytes(target: Path, data: bytes, simulate_crash: bool = False) -> None:\n    target.parent.mkdir(parents=True, exist_ok=True)\n    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")\n    with open(tmp, "wb") as f:\n        if simulate_crash:\n            f.write(data[: max(1, len(data) // 3)])\n            f.flush()\n            os.fsync(f.fileno())\n            raise IOError("SIMULATED_MID_WRITE_CRASH")\n        f.write(data)\n        f.flush()\n        os.fsync(f.fileno())\n    os.replace(tmp, target)\n    dir_fd = os.open(str(target.parent), os.O_RDONLY)\n    try:\n        os.fsync(dir_fd)\n    finally:\n        os.close(dir_fd)\n\n\ndef run_single_e2e(run_id: int) -> dict[str, Any]:\n    work = Path(tempfile.mkdtemp(prefix=f"office_2048_e2e_run{run_id}_"))\n    stage_ms: dict[str, float] = {}\n    t_total_start = time.perf_counter()\n    try:\n        elf_s1 = work / "office_scalar_1.elf"\n        elf_s2 = work / "office_scalar_2.elf"\n        elf_b1 = work / "office_batch_1.elf"\n        elf_b2 = work / "office_batch_2.elf"\n        compile_scalar_gs(elf_s1)\n        compile_scalar_gs(elf_s2)\n        compile_batch_gs(elf_b1)\n        compile_batch_gs(elf_b2)\n        hs1, hs2 = sha256_file(elf_s1), sha256_file(elf_s2)\n        hb1, hb2 = sha256_file(elf_b1), sha256_file(elf_b2)\n        if hs1 != hs2:\n            raise RuntimeError(f"NON_DET_SCALAR_COMPILE: {hs1} != {hs2}")\n        if hb1 != hb2:\n            raise RuntimeError(f"NON_DET_BATCH_COMPILE: {hb1} != {hb2}")\n        s_zl = check_zero_libc(elf_s1)\n        b_zl = check_zero_libc(elf_b1)\n        if s_zl != (0, 0, 0) or b_zl != (0, 0, 0):\n            raise RuntimeError(f"NOT_ZERO_LIBC: scalar={s_zl} batch={b_zl}")\n\n        # Stage 1: Input data & source identity\n        t0 = time.perf_counter()\n        rows = generate_input_rows()\n        input_bytes = json.dumps(rows, sort_keys=True, separators=(",", ":")).encode()\n        input_sha = sha256_bytes(input_bytes)\n        atomic_write_bytes(work / "input_2048.json", input_bytes)\n        assert call_elf(elf_s1, 1) == NUM_ROWS\n        stage_ms["stage1_input"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 2: Single Frame-ABI pure-GS batch call for ALL 2,048 rows (Policy v1)\n        t0 = time.perf_counter()\n        ref_v1 = ref_eval_batch(rows, POLICIES[1])\n        tb = time.perf_counter()\n        batch_v1 = call_batch_frame(elf_b1, rows, POLICIES[1])\n        batch_v1_ms = round((time.perf_counter() - tb) * 1000, 2)\n        verify_batch_output(batch_v1, ref_v1, POLICIES[1], "v1")\n        assert call_elf(elf_s1, 8, 1, batch_v1[9], ref_v1["member_fp31"], batch_v1[10], ref_v1["source_fp31"]) == 0\n        stage_ms["stage2_calc_v1_batch"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 3: Screen output\n        t0 = time.perf_counter()\n        screen_lines_v1 = [\n            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",\n            f"POLICY: v1 (limit={POLICIES[1][\'limit_minor\']}, vat_bps={POLICIES[1][\'vat_bps\']})",\n            f"ROWS: {ref_v1[\'row_count\']} | GRAND_TOTAL_MINOR: {ref_v1[\'grand_total_minor\']} | TAX_MINOR: {ref_v1[\'grand_tax_minor\']}",\n            f"GS_BATCH_RECEIPT_FP31: {batch_v1[3]} | MEMBER_FP31: {batch_v1[9]} | SOURCE_FP31: {batch_v1[10]}",\n            f"REJ:  {json.dumps(ref_v1[\'reject_counts\'], sort_keys=True)}",\n            f"MEMBER_SHA256: {ref_v1[\'membership_sha256\']}",\n            f"SOURCE_SHA256: {ref_v1[\'source_identity_sha256\']}",\n            f"GS_BATCH_ELF_SHA256: {hb1}",\n        ]\n        screen_v1_bytes = ("\\n".join(screen_lines_v1) + "\\n").encode()\n        atomic_write_bytes(work / "reports" / "v1" / "screen.txt", screen_v1_bytes)\n        stage_ms["stage3_screen_v1"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 4: Negative tests on BOTH Frame-ABI batch ELF and scalar gate\n        t0 = time.perf_counter()\n        mutated_rows = [dict(r) for r in rows]\n        c0 = mutated_rows[0]["currency_code"]\n        partner = next(i for i in range(1, NUM_ROWS) if mutated_rows[i]["currency_code"] == c0)\n        mutated_rows[0]["amount_minor"] -= 1000\n        mutated_rows[partner]["amount_minor"] += 1000\n        batch_mut = call_batch_frame(elf_b1, mutated_rows, POLICIES[1])\n        assert (batch_mut[6] << 30) | batch_mut[5] == ref_v1["grand_total_minor"]\n        assert batch_mut[9] != batch_v1[9], "Frame-ABI missed identical-sum row substitution!"\n        assert batch_mut[3] != batch_v1[3], "Frame-ABI receipt did not change on row substitution!"\n        sub_rc = call_elf(elf_s1, 8, 1, batch_mut[9], batch_v1[9], batch_mut[10], batch_v1[10])\n        assert sub_rc == 4\n\n        src_mut_rows = [dict(r) for r in rows]\n        src_mut_rows[5]["source_id"] = (src_mut_rows[5]["source_id"] % 4) + 1\n        batch_src_mut = call_batch_frame(elf_b1, src_mut_rows, POLICIES[1])\n        assert batch_src_mut[10] != batch_v1[10], "Frame-ABI missed source tamper!"\n        src_rc = call_elf(elf_s1, 8, 1, batch_v1[9], batch_v1[9], batch_src_mut[10], batch_v1[10])\n        assert src_rc == 5\n\n        bad_curr_rows = [dict(r) for r in rows]\n        bad_curr_rows[10]["currency_code"] = 999\n        batch_bad_curr = call_batch_frame(elf_b1, bad_curr_rows, POLICIES[1])\n        assert batch_bad_curr[1] == 2, f"Expected Frame-ABI err=2 for bad currency, got {batch_bad_curr[1]}"\n\n        bad_hdr = call_batch_frame(elf_b1, rows, POLICIES[1], magic=0x12345678)\n        assert bad_hdr[1] == 1, f"Expected Frame-ABI err=1 for bad magic, got {bad_hdr[1]}"\n        stage_ms["stage4_decision_neg"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 5: Atomic PDF/export write + simulated mid-write crash safety\n        t0 = time.perf_counter()\n        v1_pdf_path = work / "reports" / "v1" / "export_v1.pdf"\n        v1_pdf_bytes = render_deterministic_pdf("Office 2048 Frame-ABI Batch Export - Policy v1", screen_lines_v1)\n        atomic_write_bytes(v1_pdf_path, v1_pdf_bytes)\n        v1_pdf_sha = sha256_file(v1_pdf_path)\n\n        crash_caught = False\n        try:\n            atomic_write_bytes(v1_pdf_path, b"CORRUPT_PARTIAL_PAYLOAD", simulate_crash=True)\n        except IOError:\n            crash_caught = True\n            stale_tmp = v1_pdf_path.with_name(f".{v1_pdf_path.name}.tmp.{os.getpid()}")\n            if stale_tmp.exists():\n                stale_tmp.unlink()\n        assert crash_caught and sha256_file(v1_pdf_path) == v1_pdf_sha\n\n        v1_receipt = {\n            "schema_version": 1, "contour": "local_training_only", "policy_version": 1,\n            "prev_receipt_sha256": "0" * 64, "input_sha256": input_sha,\n            "gs_batch_elf_sha256": hb1, "gs_batch_receipt_fp31": batch_v1[3],\n            "output_pdf_sha256": v1_pdf_sha,\n            "membership_sha256": ref_v1["membership_sha256"],\n            "source_identity_sha256": ref_v1["source_identity_sha256"],\n            "grand_total_minor": ref_v1["grand_total_minor"],\n            "grand_tax_minor": ref_v1["grand_tax_minor"],\n        }\n        v1_receipt_bytes = json.dumps(v1_receipt, sort_keys=True, indent=2).encode()\n        atomic_write_bytes(work / "reports" / "v1" / "receipt_v1.json", v1_receipt_bytes)\n        v1_receipt_sha = sha256_bytes(v1_receipt_bytes)\n        atomic_write_bytes(work / "active_version.json", json.dumps({"active_version": 1, "receipt_sha256": v1_receipt_sha}).encode())\n        stage_ms["stage5_pdf_atomic"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 6: Policy change (v1 -> v2) — single Frame-ABI call for ALL 2,048 rows\n        t0 = time.perf_counter()\n        ref_v2 = ref_eval_batch(rows, POLICIES[2])\n        tb2 = time.perf_counter()\n        batch_v2 = call_batch_frame(elf_b1, rows, POLICIES[2])\n        batch_v2_ms = round((time.perf_counter() - tb2) * 1000, 2)\n        verify_batch_output(batch_v2, ref_v2, POLICIES[2], "v2")\n        assert batch_v2[3] != batch_v1[3] and batch_v2[9] != batch_v1[9]\n        assert batch_v2[10] == batch_v1[10], "Source identity changed unexpectedly across policy v1->v2!"\n        screen_lines_v2 = [\n            "CONTOUR: LOCAL/TRAINING ONLY (NOT OFFICIAL PRODUCTION OFFICE)",\n            f"POLICY: v2 (limit={POLICIES[2][\'limit_minor\']}, vat_bps={POLICIES[2][\'vat_bps\']})",\n            f"ROWS: {ref_v2[\'row_count\']} | GRAND_TOTAL_MINOR: {ref_v2[\'grand_total_minor\']} | TAX_MINOR: {ref_v2[\'grand_tax_minor\']}",\n            f"GS_BATCH_RECEIPT_FP31: {batch_v2[3]} | MEMBER_FP31: {batch_v2[9]} | SOURCE_FP31: {batch_v2[10]}",\n            f"REJ:  {json.dumps(ref_v2[\'reject_counts\'], sort_keys=True)}",\n            f"MEMBER_SHA256: {ref_v2[\'membership_sha256\']}",\n            f"SOURCE_SHA256: {ref_v2[\'source_identity_sha256\']}",\n            f"GS_BATCH_ELF_SHA256: {hb1}",\n        ]\n        v2_pdf_path = work / "reports" / "v2" / "export_v2.pdf"\n        v2_pdf_bytes = render_deterministic_pdf("Office 2048 Frame-ABI Batch Export - Policy v2", screen_lines_v2)\n        atomic_write_bytes(v2_pdf_path, v2_pdf_bytes)\n        v2_pdf_sha = sha256_file(v2_pdf_path)\n        stage_ms["stage6_policy_v2_batch"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 7: Activate v2 with linked receipt chain\n        t0 = time.perf_counter()\n        v2_receipt = {\n            "schema_version": 1, "contour": "local_training_only", "policy_version": 2,\n            "prev_receipt_sha256": v1_receipt_sha, "input_sha256": input_sha,\n            "gs_batch_elf_sha256": hb1, "gs_batch_receipt_fp31": batch_v2[3],\n            "output_pdf_sha256": v2_pdf_sha,\n            "membership_sha256": ref_v2["membership_sha256"],\n            "source_identity_sha256": ref_v2["source_identity_sha256"],\n            "grand_total_minor": ref_v2["grand_total_minor"],\n            "grand_tax_minor": ref_v2["grand_tax_minor"],\n        }\n        v2_receipt_bytes = json.dumps(v2_receipt, sort_keys=True, indent=2).encode()\n        atomic_write_bytes(work / "reports" / "v2" / "receipt_v2.json", v2_receipt_bytes)\n        v2_receipt_sha = sha256_bytes(v2_receipt_bytes)\n        atomic_write_bytes(work / "active_version.json", json.dumps({"active_version": 2, "receipt_sha256": v2_receipt_sha}).encode())\n        stage_ms["stage7_activate_v2"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        # Stage 8: Preserved v1 history byte-for-byte + negative history gates\n        t0 = time.perf_counter()\n        v1_pdf_reread = sha256_file(v1_pdf_path)\n        assert v1_pdf_reread == v1_pdf_sha\n        assert sha256_file(work / "reports" / "v1" / "receipt_v1.json") == v1_receipt_sha\n        assert sha256_file(work / "reports" / "v1" / "screen.txt") == sha256_bytes(screen_v1_bytes)\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 0\n        assert call_elf(elf_s1, 11, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 7\n        assert call_elf(elf_s1, 10, 1, 2, short_hash31(v1_pdf_sha), short_hash31(v2_pdf_sha), 1) == 8\n        assert call_elf(elf_s1, 10, 2, 1, short_hash31(v1_pdf_sha), short_hash31(v1_pdf_reread), 1) == 6\n        # Boundary / off-by-one regression guards (closed via P4 mutation testing)\n        assert call_elf(elf_s1, 3, 4) == 1\n        assert call_elf(elf_s1, 3, 5) == 0\n        assert call_elf(elf_s1, 4, 10000, 10000) == 10000\n        assert call_elf(elf_s1, 4, 10000, 10001) == -1\n        assert call_elf(elf_s1, 5, 50_000_000, 643, 50_000_000, 1, 1) == 3\n        assert call_elf(elf_s1, 5, 50_000_001, 643, 50_000_000, 1, 1) == 2\n        assert call_elf(elf_s1, 9, 1, batch_v1[9], batch_v1[9], batch_v1[10], batch_v1[10]) == 2\n        stage_ms["stage8_history_check"] = round((time.perf_counter() - t0) * 1000, 2)\n\n        return {\n            "run_id": run_id,\n            "status": "PASS",\n            "contour": "local_training_only",\n            "gs_scalar_elf_sha256": hs1,\n            "gs_scalar_elf_bytes": elf_s1.stat().st_size,\n            "gs_batch_elf_sha256": hb1,\n            "gs_batch_elf_bytes": elf_b1.stat().st_size,\n            "zero_libc": {"INTERP": 0, "DYN_SEC": 0, "NEEDED": 0},\n            "batch_rows_single_call": NUM_ROWS,\n            "batch_v1_call_ms": batch_v1_ms,\n            "batch_v2_call_ms": batch_v2_ms,\n            "input_sha256": input_sha,\n            "v1": {\n                "grand_total_minor": ref_v1["grand_total_minor"],\n                "grand_tax_minor": ref_v1["grand_tax_minor"],\n                "reject_counts": ref_v1["reject_counts"],\n                "receipt_fp31": batch_v1[3],\n                "member_fp31": batch_v1[9],\n                "source_fp31": batch_v1[10],\n                "pdf_sha256": v1_pdf_sha,\n                "receipt_sha256": v1_receipt_sha,\n            },\n            "v2": {\n                "grand_total_minor": ref_v2["grand_total_minor"],\n                "grand_tax_minor": ref_v2["grand_tax_minor"],\n                "reject_counts": ref_v2["reject_counts"],\n                "receipt_fp31": batch_v2[3],\n                "member_fp31": batch_v2[9],\n                "source_fp31": batch_v2[10],\n                "pdf_sha256": v2_pdf_sha,\n                "receipt_sha256": v2_receipt_sha,\n            },\n            "negative_checks": {\n                "identical_sum_row_substitution_rc": sub_rc,\n                "source_identity_tamper_rc": src_rc,\n                "frame_bad_currency_rc": batch_bad_curr[1],\n                "frame_bad_magic_rc": bad_hdr[1],\n                "crash_mid_write_preserved_v1_pdf": True,\n                "history_downgrade_rc": 6,\n                "history_non_atomic_rc": 7,\n                "history_hash_tamper_rc": 8,\n            },\n            "stage_ms": stage_ms,\n            "total_e2e_ms": round((time.perf_counter() - t_total_start) * 1000, 2),\n        }\n    finally:\n        shutil.rmtree(work, ignore_errors=True)\n\n\ndef main() -> None:\n    fn_count, max_args, cross_dups = check_static_contract()\n    res_mor = subprocess.run(\n        ["sh", str(MORATORIUM), "--check-list"],\n        input="integration/e2e-contracts/office_2048_contract.gs\\nscripts/test-office-2048-e2e.py\\n",\n        capture_output=True, text=True, timeout=15,\n    )\n    if res_mor.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res_mor.stdout:\n        raise RuntimeError(f"MORATORIUM_FAIL: {res_mor.stdout}\\n{res_mor.stderr}")\n\n    run1 = run_single_e2e(1)\n    run2 = run_single_e2e(2)\n    identical = (\n        run1["gs_scalar_elf_sha256"] == run2["gs_scalar_elf_sha256"]\n        and run1["gs_batch_elf_sha256"] == run2["gs_batch_elf_sha256"]\n        and run1["input_sha256"] == run2["input_sha256"]\n        and run1["v1"] == run2["v1"]\n        and run1["v2"] == run2["v2"]\n        and run1["negative_checks"] == run2["negative_checks"]\n    )\n    if not identical:\n        raise RuntimeError("RUN1 and RUN2 results diverged!")\n\n    print(json.dumps({\n        "status": "PASS",\n        "contour": "local_training_only",\n        "phase0_moratorium": "PHASE0_MORATORIUM_OK",\n        "static_contract": {"fn_count": fn_count, "max_args": max_args, "cross_std_dups": cross_dups},\n        "two_independent_runs_identical": identical,\n        "run1": run1,\n        "run2": run2,\n    }, indent=2, sort_keys=True))\n\n\nif __name__ == "__main__":\n    main()\n', 'scripts/test-office-2048-e2e.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)


if '--selftest-session-loop-all-contexts' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = list(_sys.argv)
    _sys.argv = ['scripts/verify-session-loop-all-contexts.py'] + [a for a in _old_argv[1:] if a != '--selftest-session-loop-all-contexts']
    _ns = {'__name__': '__main__', '__file__': str((__import__('pathlib').Path(__file__).resolve().parent.parent / 'scripts/verify-session-loop-all-contexts.py'))}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Unified multi-context verifier & comparative benchmark for std/session_loop.gs.\n\nTask: GS-SESSION-LOOP-3RD-CTX-AND-MULTI-GATE\nRuns all THREE independent contexts built on UNCHANGED std/session_loop.gs:\n  1. games            (examples/universal-game-exam/ via verify-universal-game-session.py)\n  2. servers_and_db   (examples/servers-session-worker/ via verify-servers-session-worker.py)\n  3. interactive_apps (examples/interactive-session-ui/ built & verified inline here)\n\nIntentionally NOT named scripts/test-*.py so ci/mandatory-checks.json stays untouched.\nZero compiler hacks, zero new .c, zero .bak*, pure zero-libc ELF64 (INTERP=0 DYN_SEC=0 NEEDED=0).\n"""\nfrom __future__ import annotations\n\nimport hashlib\nimport json\nimport math\nimport os\nimport struct\nimport subprocess\nimport sys\nimport tempfile\nimport time\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nDRIVER = ROOT / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"\nSESSION_LIB = ROOT / "std" / "session_loop.gs"\nMANIFEST_TSV = ROOT / "std" / "manifest.tsv"\n\nGAMES_VERIFIER = ROOT / "scripts" / "verify-universal-game-session.py"\nSERVERS_VERIFIER = ROOT / "scripts" / "verify-servers-session-worker.py"\n\nUI_DIR = ROOT / "examples" / "interactive-session-ui"\nUI_CORE_GS = UI_DIR / "ui_core.gs"\nUI_CORE_ELF = UI_DIR / "ui_core.elf"\nUI_SESSION_GS = UI_DIR / "ui_session.gs"\nUI_SESSION_ELF = UI_DIR / "ui_session.elf"\nUI_SUMS = UI_DIR / "SHA256SUMS"\n\nSLOT_COUNT = 64\nFRAME_BYTES = 256\nN_UI_REQS = 1000\n\n\ndef pack_frame(slots: list[int], slot_count: int = SLOT_COUNT, flags: int = 0) -> bytes:\n    assert len(slots) <= SLOT_COUNT\n    padded = list(slots) + [0] * (SLOT_COUNT - len(slots))\n    return struct.pack("<II", slot_count, flags) + struct.pack(f"<{SLOT_COUNT}i", *padded)\n\n\ndef unpack_frame(raw: bytes) -> list[int]:\n    if len(raw) != FRAME_BYTES:\n        raise RuntimeError(f"Expected {FRAME_BYTES} B, got {len(raw)} B")\n    return list(struct.unpack(f"<{SLOT_COUNT}i", raw))\n\n\ndef read_exact(stream, n: int) -> bytes:\n    chunks = []\n    got = 0\n    while got < n:\n        c = stream.read(n - got)\n        if not c:\n            break\n        chunks.append(c)\n        got += len(c)\n    return b"".join(chunks)\n\n\ndef pct(sorted_vals: list[float], p: float) -> float:\n    if not sorted_vals:\n        return 0.0\n    idx = min(len(sorted_vals) - 1, max(0, int(math.ceil(p * len(sorted_vals))) - 1))\n    return sorted_vals[idx]\n\n\ndef sha256_file(path: Path) -> str:\n    return hashlib.sha256(path.read_bytes()).hexdigest()\n\n\ndef check_zero_libc(elf: Path) -> dict[str, int]:\n    out = subprocess.check_output(["readelf", "-l", "-d", str(elf)], text=True)\n    interp = 1 if "INTERP" in out else 0\n    dyn_sec = 1 if "DYNAMIC" in out else 0\n    needed = out.count("(NEEDED)")\n    if interp or dyn_sec or needed:\n        raise RuntimeError(f"{elf.name} not zero-libc: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")\n    return {"interp": interp, "dyn_sec": dyn_sec, "needed": needed}\n\n\ndef det_build(src_text: str, out_elf: Path) -> str:\n    with tempfile.TemporaryDirectory(prefix="gs_ui_det_") as td:\n        src = Path(td) / "combined.gs"\n        out1 = Path(td) / "out1.elf"\n        out2 = Path(td) / "out2.elf"\n        src.write_text(src_text, encoding="utf-8")\n        cmd_base = [str(DRIVER), "--det-compile", str(src)]\n        tail = ["--cli", "--no-isolate", "--regions", "0", "--scalars", "0"]\n        subprocess.run(cmd_base + [str(out1)] + tail, env={}, capture_output=True, check=True)\n        subprocess.run(cmd_base + [str(out2)] + tail, env={}, capture_output=True, check=True)\n        b1 = out1.read_bytes()\n        b2 = out2.read_bytes()\n        if b1 != b2:\n            raise RuntimeError(f"Non-deterministic build for {out_elf.name}")\n        out_elf.write_bytes(b1)\n        os.chmod(out_elf, 0o755)\n        return hashlib.sha256(b1).hexdigest()\n\n\ndef run_cold(elf: Path, frame: bytes) -> tuple[int, bytes]:\n    p = subprocess.run([str(elf)], input=frame, capture_output=True, check=False)\n    return p.returncode, p.stdout\n\n\ndef extract_last_json(stdout: str, label: str) -> dict:\n    # Find the last top-level JSON object printed by a verifier script.\n    dec = json.JSONDecoder()\n    last_obj = None\n    i = 0\n    while True:\n        pos = stdout.find("{", i)\n        if pos < 0:\n            break\n        try:\n            obj, end = dec.raw_decode(stdout, pos)\n            if isinstance(obj, dict):\n                last_obj = obj\n                i = end\n                continue\n        except json.JSONDecodeError:\n            pass\n        i = pos + 1\n    if last_obj is None:\n        raise RuntimeError(f"No JSON object found in {label} output:\\n{stdout[-1000:]}")\n    return last_obj\n\n\ndef verify_interactive_apps(sloop_src: str) -> dict:\n    core_src = UI_CORE_GS.read_text(encoding="utf-8")\n    sess_src = UI_SESSION_GS.read_text(encoding="utf-8")\n\n    marker = "effect(read, write, mmap, exit_group)\\nfn main()"\n    if marker not in core_src:\n        raise RuntimeError("Could not locate main() marker in ui_core.gs")\n    ui_logic = core_src.split(marker, 1)[0]\n\n    # 1. 2/2 deterministic zero-libc ELF64 rebuild\n    core_sha = det_build(sloop_src + "\\n" + core_src, UI_CORE_ELF)\n    sess_sha = det_build(sloop_src + "\\n" + ui_logic + "\\n" + sess_src, UI_SESSION_ELF)\n\n    # 2. Zero-libc ELF64 header check\n    core_hdr = check_zero_libc(UI_CORE_ELF)\n    sess_hdr = check_zero_libc(UI_SESSION_ELF)\n\n    # Update SHA256SUMS\n    UI_SUMS.write_text(\n        "\\n".join([\n            f"{sha256_file(UI_CORE_GS)}  ui_core.gs",\n            f"{core_sha}  ui_core.elf",\n            f"{sha256_file(UI_SESSION_GS)}  ui_session.gs",\n            f"{sess_sha}  ui_session.elf",\n        ]) + "\\n",\n        encoding="utf-8",\n    )\n\n    # 3. Protocol framing fail-closed checks\n    proto_cases = [\n        ("clean_eof", b"", 0),\n        ("trunc_hdr_4b", b"\\x40\\x00\\x00\\x00", 2),\n        ("trunc_payload_100b", struct.pack("<II", 64, 0) + b"\\x00" * 100, 2),\n        ("bad_slot_count_63", struct.pack("<II", 63, 0), 3),\n        ("bad_flags_1", struct.pack("<II", 64, 1), 3),\n    ]\n    for name, payload, want_rc in proto_cases:\n        rc, _ = run_cold(UI_SESSION_ELF, payload)\n        if rc != want_rc:\n            raise RuntimeError(f"UI proto fail-closed \'{name}\': got rc={rc}, want {want_rc}")\n\n    # 4. Stateful interactive_apps session checks across 2 independent processes\n    stateful_ops = [\n        [0],                        # 0: PING\n        [4],                        # 1: SELFTEST -> 6/6\n        [1, 0, 1, 1],               # 2: KEY_NAV Tab (focus 2->3)\n        [1, 0, 1, 2],               # 3: KEY_NAV Shift-Tab (focus 3->2)\n        [1, 0, 2, 1600, 900],       # 4: RESIZE 1600x900 (sidebar_w=240)\n        [1, 0, 2, 100, 100],        # 5: RESIZE invalid -> err=4\n        [1, 0, 3, 250],             # 6: SCROLL +250 -> 250\n        [1, 0, 3, 2000],            # 7: SCROLL +2000 -> clamped 1000\n        [1, 0, 4, 80, 120],         # 8: CLICK sidebar (focus=1, cursor 10,15)\n        [1, 0, 4, 500, 20],         # 9: CLICK toolbar (focus=0)\n        [1, 0, 4, 500, 890],        # 10: CLICK command_bar (focus=3)\n        [1, 0, 4, 2000, 100],       # 11: CLICK out-of-bounds -> err=5\n        [2, 0, 1],                  # 12: CMD TOGGLE_MODAL (modal=1)\n        [2, 0, 2],                  # 13: CMD CYCLE_PANEL_MODE (panel=1)\n        [2, 0, 2],                  # 14: CMD CYCLE_PANEL_MODE (panel=2 zen -> sidebar_w=0)\n        [3],                        # 15: RENDER_CMD (4 deterministic ops)\n        [2, 0, 5],                  # 16: CMD COMMIT_FRAME (dirty_flags=0)\n        [2, 0, 99],                 # 17: CMD invalid -> err=3\n        [1, 0, 99],                 # 18: EVENT invalid -> err=2\n        [99],                       # 19: mode invalid -> err=1\n        [2, 0, 3],                  # 20: CMD RESET_VIEW (focus=2, scroll=0, modal=0, panel=0, sw=240)\n    ]\n\n    def run_stateful() -> list[list[int]]:\n        p = subprocess.Popen([str(UI_SESSION_ELF)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)\n        assert p.stdin is not None and p.stdout is not None\n        out = []\n        for op in stateful_ops:\n            p.stdin.write(pack_frame(op))\n            p.stdin.flush()\n            out.append(unpack_frame(read_exact(p.stdout, FRAME_BYTES)))\n        p.stdin.close()\n        rc = p.wait(timeout=5)\n        if rc != 0:\n            raise RuntimeError(f"Stateful ui_session exited rc={rc}")\n        return out\n\n    r1 = run_stateful()\n    r2 = run_stateful()\n    assert r1 == r2, "Stateful UI session non-determinism across 2 processes"\n    assert r1[1][1] == 0 and r1[1][2] == 6, f"UI SELFTEST failed: {r1[1][:4]}"\n    assert r1[2][1] == 0 and r1[2][2] == 3, f"Tab focus failed: {r1[2][:4]}"\n    assert r1[3][1] == 0 and r1[3][2] == 2, f"Shift-Tab focus failed: {r1[3][:4]}"\n    assert r1[4][1] == 0 and r1[4][4] == 240, f"RESIZE failed: {r1[4][:6]}"\n    assert r1[5][1] == 4, f"Bad RESIZE not rejected: {r1[5][:3]}"\n    assert r1[6][1] == 0 and r1[6][3] == 250, f"SCROLL failed: {r1[6][:5]}"\n    assert r1[7][1] == 0 and r1[7][3] == 1000, f"SCROLL clamp failed: {r1[7][:5]}"\n    assert r1[8][1] == 0 and r1[8][2] == 1, f"CLICK sidebar failed: {r1[8][:4]}"\n    assert r1[9][1] == 0 and r1[9][2] == 0, f"CLICK toolbar failed: {r1[9][:4]}"\n    assert r1[10][1] == 0 and r1[10][2] == 3, f"CLICK command_bar failed: {r1[10][:4]}"\n    assert r1[11][1] == 5, f"OOB CLICK not rejected: {r1[11][:3]}"\n    assert r1[12][1] == 0 and r1[12][6] == 1, f"TOGGLE_MODAL failed: {r1[12][:8]}"\n    assert r1[14][1] == 0 and r1[14][5] == 2 and r1[14][4] == 0, f"ZEN panel mode failed: {r1[14][:7]}"\n    # RENDER_CMD verification: 4 ops [CLEAR, SIDEBAR, EDITOR, OVERLAY]\n    rcmd = r1[15]\n    assert rcmd[1] == 0 and rcmd[4] == 4, f"RENDER_CMD header failed: {rcmd[:6]}"\n    assert rcmd[5:8] == [1, 1600, 900], f"RENDER_CMD CLEAR mismatch: {rcmd[5:9]}"\n    assert rcmd[9:13] == [2, 0, 0, 860], f"RENDER_CMD SIDEBAR mismatch: {rcmd[9:13]}"\n    assert rcmd[13:17] == [3, 0, 1600, 3], f"RENDER_CMD EDITOR mismatch: {rcmd[13:17]}"\n    assert rcmd[17] == 4 and rcmd[20] == 18, f"RENDER_CMD OVERLAY mismatch: {rcmd[17:21]}"\n    assert r1[16][1] == 0 and r1[16][7] == 0, f"COMMIT_FRAME did not clear dirty_flags: {r1[16][:9]}"\n    assert r1[17][1] == 3, f"Bad CMD not rejected: {r1[17][:3]}"\n    assert r1[18][1] == 2, f"Bad EVENT not rejected: {r1[18][:3]}"\n    assert r1[19][1] == 1, f"Bad MODE not rejected: {r1[19][:3]}"\n    assert r1[20][1] == 0 and r1[20][2] == 2 and r1[20][4] == 240 and r1[20][6] == 0, f"RESET_VIEW failed: {r1[20][:8]}"\n\n    # 5. Paired 1,000-request A/B benchmark & byte-exact parity (STATELESS_EVENT mode=5)\n    widths = [640, 800, 1024, 1280, 1440, 1920]\n    heights = [480, 600, 720, 900, 1080]\n    frames = [\n        pack_frame([5, 0, i % 4, widths[i % len(widths)], heights[i % len(heights)], i % 4, (i % 3) + 1])\n        for i in range(N_UI_REQS)\n    ]\n\n    cold_lat_ms: list[float] = []\n    cold_res: list[bytes] = []\n    t_cold0 = time.perf_counter()\n    for fr in frames:\n        t0 = time.perf_counter()\n        rc, out = run_cold(UI_CORE_ELF, fr)\n        dt = (time.perf_counter() - t0) * 1000.0\n        if rc != 0 or len(out) != FRAME_BYTES:\n            raise RuntimeError(f"ui_core.elf failed rc={rc} len={len(out)}")\n        cold_lat_ms.append(dt)\n        cold_res.append(out)\n    cold_total_ms = (time.perf_counter() - t_cold0) * 1000.0\n\n    rtt_lat_ms: list[float] = []\n    p = subprocess.Popen([str(UI_SESSION_ELF)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)\n    assert p.stdin is not None and p.stdout is not None\n    t_rtt0 = time.perf_counter()\n    for i, fr in enumerate(frames):\n        t0 = time.perf_counter()\n        p.stdin.write(fr)\n        p.stdin.flush()\n        out = read_exact(p.stdout, FRAME_BYTES)\n        dt = (time.perf_counter() - t0) * 1000.0\n        if out != cold_res[i]:\n            raise RuntimeError(f"UI RTT parity mismatch at frame {i}")\n        rtt_lat_ms.append(dt)\n    rtt_total_ms = (time.perf_counter() - t_rtt0) * 1000.0\n    p.stdin.close()\n    assert p.wait(timeout=5) == 0\n\n    all_in = b"".join(frames)\n    t_b0 = time.perf_counter()\n    bp = subprocess.run([str(UI_SESSION_ELF)], input=all_in, capture_output=True, check=False)\n    batch_total_ms = (time.perf_counter() - t_b0) * 1000.0\n    if bp.returncode != 0 or len(bp.stdout) != N_UI_REQS * FRAME_BYTES:\n        raise RuntimeError(f"UI batch failed rc={bp.returncode} len={len(bp.stdout)}")\n    for i in range(N_UI_REQS):\n        if bp.stdout[i * FRAME_BYTES : (i + 1) * FRAME_BYTES] != cold_res[i]:\n            raise RuntimeError(f"UI batch parity mismatch at frame {i}")\n\n    cs = sorted(cold_lat_ms)\n    rs = sorted(rtt_lat_ms)\n    return {\n        "context": "interactive_apps",\n        "n_requests": N_UI_REQS,\n        "ui_core_elf_bytes": UI_CORE_ELF.stat().st_size,\n        "ui_core_sha12": core_sha[:12],\n        "ui_session_elf_bytes": UI_SESSION_ELF.stat().st_size,\n        "ui_session_sha12": sess_sha[:12],\n        "zero_libc": {"ui_core": core_hdr, "ui_session": sess_hdr},\n        "selftest": "6/6 PASS",\n        "proto_fail_closed": "5/5 PASS",\n        "stateful_ui_checks": "21/21 PASS (2-process deterministic)",\n        "parity_frames": f"{N_UI_REQS}/{N_UI_REQS} byte-exact",\n        "cold_fork_exec": {\n            "total_ms": round(cold_total_ms, 2),\n            "throughput_rps": round(N_UI_REQS / (cold_total_ms / 1000.0), 1),\n            "p50_ms": round(pct(cs, 0.50), 4),\n            "p95_ms": round(pct(cs, 0.95), 4),\n            "p99_ms": round(pct(cs, 0.99), 4),\n            "max_ms": round(max(cs), 4),\n        },\n        "persistent_session_rtt": {\n            "total_ms": round(rtt_total_ms, 2),\n            "throughput_rps": round(N_UI_REQS / (rtt_total_ms / 1000.0), 1),\n            "p50_ms": round(pct(rs, 0.50), 4),\n            "p95_ms": round(pct(rs, 0.95), 4),\n            "p99_ms": round(pct(rs, 0.99), 4),\n            "max_ms": round(max(rs), 4),\n            "p50_speedup_x": round(pct(cs, 0.50) / max(pct(rs, 0.50), 1e-9), 2),\n            "total_speedup_x": round(cold_total_ms / max(rtt_total_ms, 1e-9), 2),\n        },\n        "persistent_session_batch": {\n            "total_ms": round(batch_total_ms, 2),\n            "throughput_rps": round(N_UI_REQS / (batch_total_ms / 1000.0), 1),\n            "total_speedup_x": round(cold_total_ms / max(batch_total_ms, 1e-9), 2),\n        },\n    }\n\n\ndef main() -> int:\n    # 0. Confirm std/session_loop.gs is registered in std/manifest.tsv\n    manifest_text = MANIFEST_TSV.read_text(encoding="utf-8")\n    if "std/session_loop.gs" not in manifest_text:\n        raise RuntimeError("std/session_loop.gs missing from std/manifest.tsv")\n    sloop_src = SESSION_LIB.read_text(encoding="utf-8")\n    sloop_sha12 = hashlib.sha256(SESSION_LIB.read_bytes()).hexdigest()[:12]\n\n    # 1. Context 1: games\n    g_proc = subprocess.run([sys.executable, str(GAMES_VERIFIER)], capture_output=True, text=True, check=False)\n    if g_proc.returncode != 0:\n        raise RuntimeError(f"games verifier failed rc={g_proc.returncode}:\\n{g_proc.stderr[-1000:]}\\n{g_proc.stdout[-1000:]}")\n    games_res = extract_last_json(g_proc.stdout, "games")\n\n    # 2. Context 2: servers_and_db\n    s_proc = subprocess.run([sys.executable, str(SERVERS_VERIFIER)], capture_output=True, text=True, check=False)\n    if s_proc.returncode != 0:\n        raise RuntimeError(f"servers_and_db verifier failed rc={s_proc.returncode}:\\n{s_proc.stderr[-1000:]}\\n{s_proc.stdout[-1000:]}")\n    servers_res = extract_last_json(s_proc.stdout, "servers_and_db")\n\n    # 3. Context 3: interactive_apps\n    ui_res = verify_interactive_apps(sloop_src)\n\n    # Compact side-by-side summary table\n    def summarize_games(g: dict) -> dict:\n        cold = g.get("bench_cold_fork_exec", {})\n        rtt = g.get("bench_persistent_session_rtt", {})\n        batch = g.get("bench_persistent_session_batch", {})\n        n = cold.get("total_ticks", 0) or 1200\n        cold_tot = cold.get("total_ms", 0.0)\n        rtt_tot = rtt.get("total_ms", 0.0)\n        batch_tot = batch.get("total_ms", 0.0)\n        return {\n            "n_requests": n,\n            "cold_p50_ms": cold.get("p50_ms"),\n            "cold_p95_ms": cold.get("p95_ms"),\n            "cold_p99_ms": cold.get("p99_ms"),\n            "cold_max_ms": cold.get("max_ms"),\n            "cold_rps": round(n / (cold_tot / 1000.0), 1) if cold_tot else None,\n            "rtt_p50_ms": rtt.get("p50_ms"),\n            "rtt_p95_ms": rtt.get("p95_ms"),\n            "rtt_p99_ms": rtt.get("p99_ms"),\n            "rtt_max_ms": rtt.get("max_ms"),\n            "rtt_rps": round(n / (rtt_tot / 1000.0), 1) if rtt_tot else None,\n            "rtt_p50_speedup_x": round(cold["p50_ms"] / max(rtt["p50_ms"], 1e-9), 2) if cold.get("p50_ms") and rtt.get("p50_ms") else None,\n            "batch_total_ms": batch_tot,\n            "batch_rps": round(n / (batch_tot / 1000.0), 1) if batch_tot else None,\n            "batch_speedup_x": round(cold_tot / max(batch_tot, 1e-9), 2) if cold_tot and batch_tot else None,\n        }\n\n    def summarize_std(d: dict) -> dict:\n        c = d["cold_fork_exec"]\n        r = d["persistent_session_rtt"]\n        b = d["persistent_session_batch"]\n        return {\n            "n_requests": d["n_requests"],\n            "cold_p50_ms": c["p50_ms"],\n            "cold_p95_ms": c["p95_ms"],\n            "cold_p99_ms": c["p99_ms"],\n            "cold_max_ms": c["max_ms"],\n            "cold_rps": c["throughput_rps"],\n            "rtt_p50_ms": r["p50_ms"],\n            "rtt_p95_ms": r["p95_ms"],\n            "rtt_p99_ms": r["p99_ms"],\n            "rtt_max_ms": r["max_ms"],\n            "rtt_rps": r["throughput_rps"],\n            "rtt_p50_speedup_x": r["p50_speedup_x"],\n            "batch_total_ms": b["total_ms"],\n            "batch_rps": b["throughput_rps"],\n            "batch_speedup_x": b["total_speedup_x"],\n        }\n\n    report = {\n        "task": "GS-SESSION-LOOP-3RD-CTX-AND-MULTI-GATE",\n        "std_session_loop_sha12": sloop_sha12,\n        "std_manifest_registered": True,\n        "contexts_passed": 3,\n        "contexts_total": 3,\n        "all_contexts_pass": True,\n        "summary": {\n            "games": summarize_games(games_res),\n            "servers_and_db": summarize_std(servers_res),\n            "interactive_apps": summarize_std(ui_res),\n        },\n        "details": {\n            "games": games_res,\n            "servers_and_db": servers_res,\n            "interactive_apps": ui_res,\n        },\n    }\n    print(json.dumps(report, indent=2))\n    return 0\n\n\nif __name__ == "__main__":\n    sys.exit(main())\n', 'scripts/verify-session-loop-all-contexts.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    main()
