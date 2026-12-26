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
MORATORIUM = ROOT / "scripts" / "pure-gs" / "gs_check_phase0_moratorium.elf"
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
    ACTIVATE_GS,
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
        [str(MORATORIUM), "--check-list"],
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




if '--cross-module-mutations' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = list(_sys.argv)
    _sys.argv = ['scripts/test-cross-module-mutations.py'] + [a for a in _old_argv[1:] if a != '--cross-module-mutations']
    _ns = {'__name__': '__main__', '__file__': str((__import__('pathlib').Path(__file__).resolve().parent.parent / 'scripts/test-cross-module-mutations.py'))}
    try:
        exec(compile('#!/usr/bin/env python3\n"""Cross-module mutation-testing harness for Master Plan P4 (200 mutations).\n\nRuns 200 meaningful semantic mutations in isolated /tmp/ copies sourced from\n`origin/main` (falling back to working tree only if a file is not yet committed),\nnever mutating the repository working tree.\n\nTargets & declarative mandatory catalog checks:\n  - Domain A (M01..M15): integration/e2e-contracts/office_exact_contract.gs -> test-std-office-exact-contract\n  - Domain B (M16..M24): integration/e2e-contracts/office_2048_contract.gs  -> test-office-2048-e2e\n  - Domain C (M25..M30): ci/mandatory-checks.json & tools/gs-canon/gs_ci_catalog.gs\n                         -> verify-mandatory-catalog.py / mandatory-catalog-selftest\n  - Domain H (M101..M120): integration/e2e-triad/frame_abi_triad_verifier.gs -> verify-e2e-triad\n  - Domain I (M121..M140): scripts/gs-symbol-store.py -> gs-symbol-store-selftest\n  - Domain J (M141..M160): integration/pkg-cli-gs/gs_pkg_cli.gs -> test-pkg-cli-contracts\n  - Domain K (M161..M180): scripts/gs-run.sh + integration/slteshka/slteshka_security_engine_v102.gs\n                         -> test-gs-run-tcfp-cache / test-slteshka-sec-guard\n\n  - Domain L (M181..M200): std/session_loop.gs + src/selfhost/record-emitter.gs +\n                         tools/gs-symbol-store/gs_symstore_engine.gs\n                         -> verify-session-loop-mut / verify-rs-hop256-mut / verify-symstore-incr-mut\n\nExits 0 iff baseline checks pass AND all 200/200 mutants are killed by their\ndeclared mandatory check (matching expected failure signatures for catalog checks).\n"""\nfrom __future__ import annotations\n\nimport argparse\nfrom concurrent.futures import ThreadPoolExecutor\nimport json\nimport os\nimport shutil\nimport subprocess\nimport sys\nimport tempfile\nimport time\nfrom dataclasses import dataclass\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nGIT_REF = os.environ.get("GS_MUTATION_REF", "origin/main")\n\n\n@dataclass(frozen=True)\nclass Mutant:\n    mid: str\n    domain: str\n    target_rel: str\n    category: str\n    description: str\n    search: str\n    replace: str\n    check_id: str\n    expected_marker: str = ""\n    use_json_mutator: str = ""\n\n\ndef _build_mutants() -> list[Mutant]:\n    return [\n        # ---- Domain A: integration/e2e-contracts/office_exact_contract.gs (15 mutations) ----\n        Mutant(\n            mid="M01",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="source_identity",\n            description="Drop source_id mixing in oec_row_tag",\n            search="let h1 = oec_mix(h0, source_id) in",\n            replace="let h1 = h0 in",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M02",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="row_membership",\n            description="Replace additive mod31 with XOR in oec_multiset_add (duplicates cancel)",\n            search="(row_tag <= 0) ? 0 : oec_add_mod31(acc_tag, row_tag);",\n            replace="(row_tag <= 0) ? 0 : (acc_tag ^ row_tag);",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M03",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="row_order",\n            description="Make oec_chain_step commutative/order-blind",\n            search=\'let h = (((base * 16777619) & 2147483647) ^ row_tag) & 2147483647 in\',\n            replace=\'let h = (((base * 16777619) & 2147483647) + row_tag) & 2147483647 in\',\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M04",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="sum_check",\n            description="Drop exp_sum != act_sum check in oec_verify_membership",\n            search="(exp_sum != act_sum) ? 101 :",\n            replace="(0 == 1) ? 101 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M05",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="count_check",\n            description="Drop exp_cnt != act_cnt check in oec_verify_membership",\n            search="(exp_cnt != act_cnt) ? 102 :",\n            replace="(0 == 1) ? 102 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M06",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="row_membership",\n            description="Drop exp_tag != act_tag check in oec_verify_membership",\n            search="(exp_tag != act_tag) ? 103 : 0;",\n            replace="(0 == 1) ? 103 : 0;",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M07",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="row_order",\n            description="Drop exp_chain != act_chain check in oec_verify_ordered_report",\n            search="(exp_chain != act_chain) ? 104 : 0;",\n            replace="(0 == 1) ? 104 : 0;",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M08",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="currency",\n            description="Relax mixed-currency check (ccy_a != ccy_b)",\n            search="(ccy_a != ccy_b) ? 202 :",\n            replace="(0 == 1) ? 202 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M09",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="off_by_one",\n            description="Off-by-one overflow ceiling (sum > cap -> sum > cap + 1)",\n            search="sum > cap) ? 203 : 0;",\n            replace="sum > cap + 1) ? 203 : 0;",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M10",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="dependency_order",\n            description="Relax strictly monotonic sequence check (<= -> <)",\n            search="(prev_seq < 0 || next_seq <= prev_seq) ? 302 :",\n            replace="(prev_seq < 0 || next_seq < prev_seq) ? 302 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M11",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="dependency_order",\n            description="Allow skipped lifecycle steps (next_step != prev_step + 1 -> next_step <= prev_step)",\n            search="(next_step != prev_step + 1) ? 303 : 0;",\n            replace="(next_step <= prev_step) ? 303 : 0;",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M12",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="dependency_order",\n            description="Weaken prerequisite bitmask coverage (== required -> != 0)",\n            search="(((done_mask & required_mask) == required_mask) ? 0 : 304);",\n            replace="(((done_mask & required_mask) != 0) ? 0 : 304);",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M13",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="revision_isolation",\n            description="Drop cross-revision context/snapshot leakage check",\n            search="(ctx_rev != req_rev || snap_rev != req_rev) ? 403 :",\n            replace="(0 == 1) ? 403 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M14",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="durability_fsync",\n            description="Bypass fsync durability check in oec_atomic_commit_check",\n            search="(fsync_ok != 1) ? 504 :",\n            replace="(0 == 1) ? 504 :",\n            check_id="test-std-office-exact-contract",\n        ),\n        Mutant(\n            mid="M15",\n            domain="office_exact",\n            target_rel="integration/e2e-contracts/office_exact_contract.gs",\n            category="receipt_check",\n            description="Bypass receipt verification in oec_atomic_commit_check",\n            search="(receipt_ok != 1) ? 506 : 0;",\n            replace="(0 == 1) ? 506 : 0;",\n            check_id="test-std-office-exact-contract",\n        ),\n        # ---- Domain B: integration/e2e-contracts/office_2048_contract.gs (9 mutations) ----\n        Mutant(\n            mid="M16",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="off_by_one",\n            description="Off-by-one upper bound in o2048_source_valid (<= 4 -> <= 5)",\n            search="(src_id >= 1 && src_id <= 4) ? 1 : 0;",\n            replace="(src_id >= 1 && src_id <= 5) ? 1 : 0;",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M17",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="off_by_one",\n            description="Off-by-one tax rate ceiling (> 10000 -> > 10001)",\n            search="rate_bps > 10000) ? -1 :",\n            replace="rate_bps > 10001) ? -1 :",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M18",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="arithmetic",\n            description="Off-by-one divisor in o2048_calc_tax_minor (/ 10000 -> / 10001)",\n            search="((amount_minor * rate_bps) / 10000);",\n            replace="((amount_minor * rate_bps) / 10001);",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M19",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="off_by_one",\n            description="Boundary flip on policy limit (> limit_minor -> >= limit_minor)",\n            search="(amount_minor > limit_minor ? 2 : 3)));",\n            replace="(amount_minor >= limit_minor ? 2 : 3)));",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M20",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="policy_bypass",\n            description="Bypass sanctions_clear rejection in o2048_policy_decide",\n            search="(sanctions_clear == 0 ? 0 :",\n            replace="(0 == 1 ? 0 :",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M21",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="source_identity",\n            description="Drop src_id from o2048_row_digest hash input",\n            search="row_id * 1009 + curr_code * 31 + src_id * 7 + salt",\n            replace="row_id * 1009 + curr_code * 31 + 0 + salt",\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M22",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="currency",\n            description="Bypass currency check in o2048_check_batch_integrity",\n            search=\'curr_ok != 1 ? 2 :\',\n            replace=\'curr_ok != 1 ? 0 :\',\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M23",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="row_membership",\n            description="Bypass membership fingerprint in o2048_check_batch_integrity",\n            search=\'(member_fp != ref_fp ? 4 :\',\n            replace=\'(member_fp != ref_fp ? 0 :\',\n            check_id="test-office-2048-e2e",\n        ),\n        Mutant(\n            mid="M24",\n            domain="office_2048",\n            target_rel="integration/e2e-contracts/office_2048_contract.gs",\n            category="receipt_check",\n            description="Bypass history hash/receipt check in o2048_check_history_preserved",\n            search=\'((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));\',\n            replace=\'((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));\',\n            check_id="test-office-2048-e2e",\n        ),\n        # ---- Domain C: Declarative Catalog & Selfhost Validator (6 mutations) ----\n        Mutant(\n            mid="M25",\n            domain="catalog",\n            target_rel="ci/mandatory-checks.json",\n            category="catalog_duplicate",\n            description="Inject duplicate check ID (test-std-schema) in catalog",\n            search="",\n            replace="",\n            check_id="mandatory-catalog-validate",\n            expected_marker="DUPLICATE_ID: test-std-schema",\n            use_json_mutator="dup_id",\n        ),\n        Mutant(\n            mid="M26",\n            domain="catalog",\n            target_rel="ci/mandatory-checks.json",\n            category="catalog_schema",\n            description="Drop required field real_failures from pkg-cli-test",\n            search="",\n            replace="",\n            check_id="mandatory-catalog-validate",\n            expected_marker="MISSING_FIELD[pkg-cli-test]: real_failures",\n            use_json_mutator="drop_field",\n        ),\n        Mutant(\n            mid="M27",\n            domain="catalog",\n            target_rel="ci/mandatory-checks.json",\n            category="catalog_input",\n            description="Inject missing input path std/nonexistent_mutant.gs in catalog",\n            search="",\n            replace="",\n            check_id="mandatory-catalog-validate",\n            expected_marker="MISSING_INPUT[test-std-office-exact-contract]: std/nonexistent_mutant.gs",\n            use_json_mutator="bad_input",\n        ),\n        Mutant(\n            mid="M28",\n            domain="catalog",\n            target_rel="ci/mandatory-checks.json",\n            category="catalog_discovery",\n            description="Drop test-std-office-exact-contract from catalog (uncatalogued script)",\n            search="",\n            replace="",\n            check_id="mandatory-catalog-validate",\n            expected_marker="UNCATALOGUED_TEST_SCRIPT: scripts/test-std-office-exact-contract.py",\n            use_json_mutator="drop_check",\n        ),\n        Mutant(\n            mid="M29",\n            domain="catalog",\n            target_rel="ci/mandatory-checks.json",\n            category="catalog_tool",\n            description="Point driver-p3 tool to missing executable scripts/missing_tool_mutant.elf",\n            search="",\n            replace="",\n            check_id="mandatory-catalog-validate",\n            expected_marker="MISSING_TOOL[driver-p3]: scripts/missing_tool_mutant.elf",\n            use_json_mutator="bad_tool",\n        ),\n        Mutant(\n            mid="M30",\n            domain="catalog",\n            target_rel="scripts/verify-mandatory-catalog.py",\n            category="validator_logic",\n            description="Disable duplicate-ID detection inside verify-mandatory-catalog.py",\n            search="if cid in seen_ids:",\n            replace="if False and cid in seen_ids:",\n            check_id="mandatory-catalog-selftest",\n            expected_marker="SELFTEST_FAIL[duplicate_id]",\n        ),\n        # ---- Domain D: integration/e2e-contracts/greenchat_e2e_contract.gs (20 mutations: M31..M50) ----\n        Mutant("M31", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "schema_version",\n               "Bump gc_schema_version from 1 to 2",\n               \'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\',\n               \'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 2 :\',\n               "test-greenchat-e2e"),\n        Mutant("M32", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "expected_msgs",\n               "Off-by-one gc_expected_msgs (256 -> 255)",\n               \'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\\n  (op == 1 ? 256 :\',\n               \'fn gc_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\\n  (op == 1 ? 128 :\',\n               "test-greenchat-e2e"),\n        Mutant("M33", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "channel_bounds",\n               "Relax gc_channel_valid upper bound (4 -> 5)",\n               "(channel_id >= 1 && channel_id <= 4) ? 1 : 0;",\n               "(channel_id >= 1 && channel_id <= 5) ? 1 : 0;",\n               "test-greenchat-e2e"),\n        Mutant("M34", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "source_bounds",\n               "Relax gc_source_valid upper bound (4 -> 5)",\n               "(src_id >= 1 && src_id <= 4) ? 1 : 0;",\n               "(src_id >= 1 && src_id <= 5) ? 1 : 0;",\n               "test-greenchat-e2e"),\n        Mutant("M35", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_pii_channel",\n               "Shift PII auto-block channel from 1 to 2",\n               "(pii_flag == 1 && channel_id == 1) ? 0 :",\n               "(pii_flag == 1 && channel_id == 2) ? 0 :",\n               "test-greenchat-e2e"),\n        Mutant("M36", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_spam_block",\n               "Off-by-one spam block threshold (>= -> >)",\n               "(spam_flag == 1 && risk_score >= block_thr)",\n               "(spam_flag == 1 && risk_score > block_thr)",\n               "test-greenchat-e2e"),\n        Mutant("M37", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_escalate_thr",\n               "Off-by-one escalate threshold (>= -> >)",\n               "(pii_flag == 1 || risk_score >= escalate_thr) ? 1 :",\n               "(pii_flag == 1 || risk_score > escalate_thr) ? 1 :",\n               "test-greenchat-e2e"),\n        Mutant("M38", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_quarantine_thr",\n               "Shift quarantine threshold offset (200 -> 150)",\n               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in",\n               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 150 : 0 in",\n               "test-greenchat-e2e"),\n        Mutant("M39", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "policy_block_offset",\n               "Shift block threshold offset (150 -> 200)",\n               "let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in",\n               "let block_thr = escalate_thr + 200 > 1000 ? 1000 : escalate_thr + 200 in",\n               "test-greenchat-e2e"),\n        Mutant("M40", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_escalate",\n               "Shrink escalate retention multiplier (4x -> 3x)",\n               "(dec == 1 ? base_days * 4 :",\n               "(dec == 1 ? base_days * 3 :",\n               "test-greenchat-e2e"),\n        Mutant("M41", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_quarantine",\n               "Shrink quarantine retention multiplier (2x -> 1x)",\n               "(dec == 2 ? base_days * 2 :",\n               "(dec == 2 ? base_days * 1 :",\n               "test-greenchat-e2e"),\n        Mutant("M42", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "retention_block_floor",\n               "Drop block retention minimum floor (7 -> 1)",\n               "(dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)));",\n               "(dec == 0 ? (base_days < 1 ? 1 : base_days) : base_days)));",\n               "test-greenchat-e2e"),\n        Mutant("M43", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "digest_channel_mix",\n               "Drop channel_id mixing from gc_msg_digest",\n               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + src_id * 11 + salt) in",\n               "let h1 = gc_mix64(msg_id * 1013 + src_id * 11 + salt) in",\n               "test-greenchat-e2e"),\n        Mutant("M44", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "digest_src_mix",\n               "Drop src_id mixing from gc_msg_digest",\n               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + src_id * 11 + salt) in",\n               "let h1 = gc_mix64(msg_id * 1013 + channel_id * 41 + salt) in",\n               "test-greenchat-e2e"),\n        Mutant("M45", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "batch_integrity_member",\n               "Disable member_fp check in gc_check_batch_integrity",\n               \'(member_fp != ref_fp ? 4 :\',\n               \'(member_fp != ref_fp ? 0 :\',\n               "test-greenchat-e2e"),\n        Mutant("M46", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "batch_integrity_src",\n               "Disable src_fp check in gc_check_batch_integrity",\n               \'(src_fp != ref_src_fp ? 5 : 0)));\',\n               \'(src_fp != ref_src_fp ? 0 : 0)));\',\n               "test-greenchat-e2e"),\n        Mutant("M47", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_policy_ver",\n               "Allow equal policy version in gc_check_history_preserved",\n               \'(old_ver < 1 || new_ver <= old_ver) ? 6 :\',\n               \'(old_ver < 1 || new_ver < old_ver) ? 6 :\',\n               "test-greenchat-e2e"),\n        Mutant("M48", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_atomic_ok",\n               "Disable atomic_ok check in gc_check_history_preserved",\n               \'(atomic_ok != 1 ? 7 :\',\n               \'(atomic_ok != 1 ? 0 :\',\n               "test-greenchat-e2e"),\n        Mutant("M49", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "history_tamper_hash",\n               "Disable old_hash != reread_hash check in gc_check_history_preserved",\n               \'((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));\',\n               \'((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));\',\n               "test-greenchat-e2e"),\n        Mutant("M50", "greenchat_e2e", "integration/e2e-contracts/greenchat_e2e_contract.gs", "frame_magic_check",\n               "Drop Frame-ABI magic check in gc_batch_frame",\n               \'magic != 1196639793 || ver != 1 || op != 1 || nmsgs < 1 || nmsgs > 256 ? gc_f_err(frame, 1) :\',\n               \'ver != 1 || op != 1 || nmsgs < 1 || nmsgs > 256 ? gc_f_err(frame, 1) :\',\n               "test-greenchat-e2e"),\n        # ---- Domain E: integration/e2e-contracts/slteshka_e2e_contract.gs (20 mutations: M51..M70) ----\n        Mutant("M51", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "schema_version",\n               "Bump slt_schema_version from 1 to 2",\n               \'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\',\n               \'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 2 :\',\n               "test-slteshka-e2e"),\n        Mutant("M52", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "expected_events",\n               "Off-by-one slt_expected_events (256 -> 255)",\n               \'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\\n  (op == 1 ? 256 :\',\n               \'fn slt_scalar_main(op:int, a:int, b:int, c:int, d:int, e:int) -> int =\\n  op == 0 ? 1 :\\n  (op == 1 ? 128 :\',\n               "test-slteshka-e2e"),\n        Mutant("M53", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "source_type_bounds",\n               "Relax slt_source_type_valid upper bound (4 -> 5)",\n               "(src_type >= 1 && src_type <= 4) ? 1 : 0;",\n               "(src_type >= 1 && src_type <= 5) ? 1 : 0;",\n               "test-slteshka-e2e"),\n        Mutant("M54", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "sensor_bounds",\n               "Relax slt_sensor_valid upper bound (4 -> 5)",\n               "(sensor_id >= 1 && sensor_id <= 4) ? 1 : 0;",\n               "(sensor_id >= 1 && sensor_id <= 5) ? 1 : 0;",\n               "test-slteshka-e2e"),\n        Mutant("M55", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_cred_stype",\n               "Shift credential auto-block src_type from 1 to 2",\n               "(cred_flag == 1 && src_type == 1) ? 0 :",\n               "(cred_flag == 1 && src_type == 2) ? 0 :",\n               "test-slteshka-e2e"),\n        Mutant("M56", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_anom_block",\n               "Off-by-one anomaly block threshold (>= -> >)",\n               "(anom_flag == 1 && severity >= block_thr)",\n               "(anom_flag == 1 && severity > block_thr)",\n               "test-slteshka-e2e"),\n        Mutant("M57", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_escalate_thr",\n               "Off-by-one escalate threshold (>= -> >)",\n               "(cred_flag == 1 || severity >= escalate_thr) ? 1 :",\n               "(cred_flag == 1 || severity > escalate_thr) ? 1 :",\n               "test-slteshka-e2e"),\n        Mutant("M58", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_quarantine_thr",\n               "Shift quarantine threshold offset (200 -> 150)",\n               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 200 : 0 in",\n               "let quarantine_thr = escalate_thr > 200 ? escalate_thr - 150 : 0 in",\n               "test-slteshka-e2e"),\n        Mutant("M59", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "policy_block_offset",\n               "Shift block threshold offset (150 -> 200)",\n               "let block_thr = escalate_thr + 150 > 1000 ? 1000 : escalate_thr + 150 in",\n               "let block_thr = escalate_thr + 200 > 1000 ? 1000 : escalate_thr + 200 in",\n               "test-slteshka-e2e"),\n        Mutant("M60", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_escalate",\n               "Shrink escalate retention multiplier (4x -> 3x)",\n               "(dec == 1 ? base_days * 4 :",\n               "(dec == 1 ? base_days * 3 :",\n               "test-slteshka-e2e"),\n        Mutant("M61", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_quarantine",\n               "Shrink quarantine retention multiplier (2x -> 1x)",\n               "(dec == 2 ? base_days * 2 :",\n               "(dec == 2 ? base_days * 1 :",\n               "test-slteshka-e2e"),\n        Mutant("M62", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "retention_block_floor",\n               "Drop block retention minimum floor (14 -> 7)",\n               "(dec == 0 ? (base_days < 14 ? 14 : base_days) : base_days)));",\n               "(dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)));",\n               "test-slteshka-e2e"),\n        Mutant("M63", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "digest_stype_mix",\n               "Drop src_type mixing from slt_event_digest",\n               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + sensor_id * 13 + salt) in",\n               "let h1 = slt_mix64(event_id * 1031 + sensor_id * 13 + salt) in",\n               "test-slteshka-e2e"),\n        Mutant("M64", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "digest_sensor_mix",\n               "Drop sensor_id mixing from slt_event_digest",\n               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + sensor_id * 13 + salt) in",\n               "let h1 = slt_mix64(event_id * 1031 + src_type * 47 + salt) in",\n               "test-slteshka-e2e"),\n        Mutant("M65", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "batch_integrity_member",\n               "Disable member_fp check in slt_check_batch_integrity",\n               \'(member_fp != ref_fp ? 4 :\',\n               \'(member_fp != ref_fp ? 0 :\',\n               "test-slteshka-e2e"),\n        Mutant("M66", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "batch_integrity_src",\n               "Disable src_fp check in slt_check_batch_integrity",\n               \'(src_fp != ref_src_fp ? 5 : 0)));\',\n               \'(src_fp != ref_src_fp ? 0 : 0)));\',\n               "test-slteshka-e2e"),\n        Mutant("M67", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_policy_ver",\n               "Allow equal policy version in slt_check_history_preserved",\n               \'(old_ver < 1 || new_ver <= old_ver) ? 6 :\',\n               \'(old_ver < 1 || new_ver < old_ver) ? 6 :\',\n               "test-slteshka-e2e"),\n        Mutant("M68", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_atomic_ok",\n               "Disable atomic_ok check in slt_check_history_preserved",\n               \'(atomic_ok != 1 ? 7 :\',\n               \'(atomic_ok != 1 ? 0 :\',\n               "test-slteshka-e2e"),\n        Mutant("M69", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "history_tamper_hash",\n               "Disable old_hash != reread_hash check in slt_check_history_preserved",\n               \'((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));\',\n               \'((old_hash != reread_hash || receipt_linked != 1) ? 0 : 0));\',\n               "test-slteshka-e2e"),\n        Mutant("M70", "slteshka_e2e", "integration/e2e-contracts/slteshka_e2e_contract.gs", "frame_magic_check",\n               "Drop Frame-ABI magic check in slt_batch_frame",\n               \'magic != 1196639793 || ver != 1 || op != 1 || nevs < 1 || nevs > 256 ? slt_f_err(frame, 1) :\',\n               \'ver != 1 || op != 1 || nevs < 1 || nevs > 256 ? slt_f_err(frame, 1) :\',\n               "test-slteshka-e2e"),\n        # ---- Domain F: std/proof_receipt.gs (15 mutations: M71..M85) ----\n        Mutant("M71", "proof_receipt", "std/proof_receipt.gs", "magic_const",\n               "Corrupt PRC1 magic constant",\n               "fn prc_magic() -> int = 1347568433;",\n               "fn prc_magic() -> int = 1347568434;",\n               "test-phase4-prc1-replay"),\n        Mutant("M72", "proof_receipt", "std/proof_receipt.gs", "version_const",\n               "Bump PRC1 version constant (1 -> 2)",\n               "fn prc_version() -> int = 1;",\n               "fn prc_version() -> int = 2;",\n               "test-phase4-prc1-replay"),\n        Mutant("M73", "proof_receipt", "std/proof_receipt.gs", "min_mutations",\n               "Bump prc_min_mutations (100 -> 101)",\n               "fn prc_min_mutations() -> int = 100;",\n               "fn prc_min_mutations() -> int = 101;",\n               "test-phase4-prc1-replay"),\n        Mutant("M74", "proof_receipt", "std/proof_receipt.gs", "catch_floor",\n               "Bump prc_min_catch_pct_floor (95 -> 100)",\n               "fn prc_min_catch_pct_floor() -> int = 95;",\n               "fn prc_min_catch_pct_floor() -> int = 100;",\n               "test-phase4-prc1-replay"),\n        Mutant("M75", "proof_receipt", "std/proof_receipt.gs", "law_code_bounds",\n               "Allow law_code == 0 in prc_law_code_valid",\n               "fn prc_law_code_valid(code:int) -> int =\\n  (code >= 1 && code <= 999) ? 1 : 0;",\n               "fn prc_law_code_valid(code:int) -> int =\\n  (code >= 0 && code <= 999) ? 1 : 0;",\n               "test-phase4-prc1-replay"),\n        Mutant("M76", "proof_receipt", "std/proof_receipt.gs", "machine_code_bounds",\n               "Allow machine_code == 0 in prc_machine_code_valid",\n               \'fn prc_machine_code_valid(code:int) -> int = prc_law_code_valid(code);\',\n               \'fn prc_machine_code_valid(code:int) -> int = 1;\',\n               "test-phase4-prc1-replay"),\n        Mutant("M77", "proof_receipt", "std/proof_receipt.gs", "effect_mask_check",\n               "Disable effect mask subset check",\n               "((used_mask & allowed_mask) == used_mask)",\n               "((used_mask | allowed_mask) >= 0)",\n               "test-phase4-prc1-replay"),\n        Mutant("M78", "proof_receipt", "std/proof_receipt.gs", "mutation_strict_gt",\n               "Relax strict >95% mutation threshold to >=",\n               "(caught * 100 > total * prc_min_catch_pct_floor())",\n               "(caught * 100 >= total * prc_min_catch_pct_floor())",\n               "test-phase4-prc1-replay"),\n        Mutant("M79", "proof_receipt", "std/proof_receipt.gs", "mix_step_prime",\n               "Change FNV prime in prc_mix_step",\n               "((acc ^ val) * 16777619) & 2147483647;",\n               "((acc ^ val) * 16777621) & 2147483647;",\n               "test-phase4-prc1-replay"),\n        Mutant("M80", "proof_receipt", "std/proof_receipt.gs", "compute_tag_total",\n               "Drop total mixing from prc_compute_tag",\n               "let h4 = prc_mix_step(h3, total) in",\n               "let h4 = h3 in",\n               "test-phase4-prc1-replay"),\n        Mutant("M81", "proof_receipt", "std/proof_receipt.gs", "witness_valid_eq",\n               "Drop equality check in prc_witness_valid",\n               "(expected_tag != 0 && expected_tag == actual_tag)",\n               "(expected_tag != 0 && actual_tag != 0)",\n               "test-phase4-prc1-replay"),\n        Mutant("M82", "proof_receipt", "std/proof_receipt.gs", "sig_valid_eq",\n               "Drop equality check in prc_sig_valid",\n               \'fn prc_sig_valid(sig_tag:int, expected_sig:int) -> int = prc_witness_valid(sig_tag, expected_sig);\',\n               \'fn prc_sig_valid(sig_tag:int, expected_sig:int) -> int = 1;\',\n               "test-phase4-prc1-replay"),\n        Mutant("M83", "proof_receipt", "std/proof_receipt.gs", "verify_header_magic",\n               "Disable magic check in prc_verify_header",\n               "magic != prc_magic() ? prc_err_bad_magic() :",\n               "0 == 1 ? prc_err_bad_magic() :",\n               "test-phase4-prc1-replay"),\n        Mutant("M84", "proof_receipt", "std/proof_receipt.gs", "verify_proof_wit",\n               "Disable wit_ok check in prc_verify_proof",\n               "wit_ok != 1 ? prc_err_witness_tag() :",\n               "0 == 1 ? prc_err_witness_tag() :",\n               "test-phase4-prc1-replay"),\n        Mutant("M85", "proof_receipt", "std/proof_receipt.gs", "verify_proof_sig",\n               "Disable sig_ok check in prc_verify_proof",\n               "sig_ok != 1 ? prc_err_sig_tag() :",\n               "0 == 1 ? prc_err_sig_tag() :",\n               "test-phase4-prc1-replay"),\n        # ---- Domain G: scripts/gs-local-activate.py (15 mutations: M86..M100) ----\n        Mutant("M86", "local_activate", "scripts/gs-local-activate.py", "idempotency_replay_flag",\n               "Set idempotent_replay=False on activate replay",\n               \'existing["idempotent_replay"] = True\\n        return existing\\n\\n    if not os.path.isfile(artifact_path):\',\n               \'existing["idempotent_replay"] = False\\n        return existing\\n\\n    if not os.path.isfile(artifact_path):\',\n               "local-activation-selftest"),\n        Mutant("M87", "local_activate", "scripts/gs-local-activate.py", "idempotency_skip_check",\n               "Skip existing receipt check in activate()",\n               \'receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")\\n    if os.path.isfile(receipt_path):\\n        with open(receipt_path, "r", encoding="utf-8") as f:\\n            existing = json.load(f)\\n        existing["idempotent_replay"] = True\\n        return existing\\n\\n    if not os.path.isfile(artifact_path):\',\n               \'receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")\\n    if False and os.path.isfile(receipt_path):\\n        with open(receipt_path, "r", encoding="utf-8") as f:\\n            existing = json.load(f)\\n        existing["idempotent_replay"] = True\\n        return existing\\n\\n    if not os.path.isfile(artifact_path):\',\n               "local-activation-selftest"),\n        Mutant("M88", "local_activate", "scripts/gs-local-activate.py", "confirm_ok_invert",\n               "Invert confirm[ok] branch in activate()",\n               \'if confirm["ok"]:\\n        final_state = "Confirmed"\',\n               \'if not confirm["ok"]:\\n        final_state = "Confirmed"\',\n               "local-activation-selftest"),\n        Mutant("M89", "local_activate", "scripts/gs-local-activate.py", "auto_rollback_disable",\n               "Disable atomic rollback symlink switch on failed confirm",\n               \'if prev_target is not None:\\n            atomic_symlink_switch(active_link, prev_target)\\n            rolled_back = True\',\n               \'if prev_target is not None:\\n            rolled_back = False\',\n               "local-activation-selftest"),\n        Mutant("M90", "local_activate", "scripts/gs-local-activate.py", "auto_rollback_flag",\n               "Set rolled_back=False after auto-rollback switch",\n               \'atomic_symlink_switch(active_link, prev_target)\\n            rolled_back = True\',\n               \'atomic_symlink_switch(active_link, prev_target)\\n            rolled_back = False\',\n               "local-activation-selftest"),\n        Mutant("M91", "local_activate", "scripts/gs-local-activate.py", "schema_version_activate",\n               "Downgrade activate receipt schema from v2 to v1",\n               \'"schema": "gs-local-activation-receipt/v2",\\n        "operation": "activate",\',\n               \'"schema": "gs-local-activation-receipt/v1",\\n        "operation": "activate",\',\n               "local-activation-selftest"),\n        Mutant("M92", "local_activate", "scripts/gs-local-activate.py", "schema_version_rollback",\n               "Downgrade rollback receipt schema from v2 to v1",\n               \'"schema": "gs-local-activation-receipt/v2",\\n        "operation": "rollback",\',\n               \'"schema": "gs-local-activation-receipt/v1",\\n        "operation": "rollback",\',\n               "local-activation-selftest"),\n        Mutant("M93", "local_activate", "scripts/gs-local-activate.py", "rollback_replay_flag",\n               "Set idempotent_replay=False on rollback replay",\n               \'existing["idempotent_replay"] = True\\n        return existing\\n\\n    src_receipt_path =\',\n               \'existing["idempotent_replay"] = False\\n        return existing\\n\\n    src_receipt_path =\',\n               "local-activation-selftest"),\n        Mutant("M94", "local_activate", "scripts/gs-local-activate.py", "rollback_confirm_state",\n               "Invert rollback confirmation final state",\n               \'final_state = "RolledBackConfirmed" if confirm["ok"] else "RollbackConfirmFailed"\',\n               \'final_state = "RollbackConfirmFailed" if confirm["ok"] else "RolledBackConfirmed"\',\n               "local-activation-selftest"),\n        Mutant("M95", "local_activate", "scripts/gs-local-activate.py", "rollback_prev_target_guard",\n               "Disable missing prev_target guard in rollback()",\n               \'if not restore_target:\\n        raise ValueError\',\n               \'if False and not restore_target:\\n        raise ValueError\',\n               "local-activation-selftest"),\n        Mutant("M96", "local_activate", "scripts/gs-local-activate.py", "rollback_restore_version",\n               "Hardcode wrong restore_version in rollback()",\n               \'restore_version = src_receipt.get("prev_version", _infer_version_from_target(restore_target))\',\n               \'restore_version = "wrong"\',\n               "local-activation-selftest"),\n        Mutant("M97", "local_activate", "scripts/gs-local-activate.py", "rollback_skip_switch",\n               "Skip atomic_symlink_switch in rollback()",\n               \'atomic_symlink_switch(active_link, restore_target)\\n    confirm = _run_confirm(confirm_cmd, active_link, restore_version)\',\n               \'confirm = _run_confirm(confirm_cmd, active_link, restore_version)\',\n               "local-activation-selftest"),\n        Mutant("M98", "local_activate", "scripts/gs-local-activate.py", "prev_version_infer",\n               "Return wrong sentinel for missing prev_target version",\n               \'if not target:\\n        return "none"\',\n               \'if not target:\\n        return "unknown"\',\n               "local-activation-selftest"),\n        Mutant("M99", "local_activate", "scripts/gs-local-activate.py", "confirm_rc_check",\n               "Invert returncode == 0 check in _run_confirm",\n               \'"ok": proc.returncode == 0,\',\n               \'"ok": proc.returncode != 0,\',\n               "local-activation-selftest"),\n        Mutant("M100", "local_activate", "scripts/gs-local-activate.py", "activate_final_state",\n               "Return HOLD instead of Confirmed on successful activate",\n               \'final_state = "Confirmed"\\n        transitions.append("Confirmed")\',\n               \'final_state = "HOLD"\\n        transitions.append("Confirmed")\',\n               "local-activation-selftest"),\n        # ---- Domain H: integration/e2e-triad/frame_abi_triad_verifier.gs (20 mutations: op=1 rc=1..9 & op=2 rc=11..18) ----\n        Mutant("M101", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_magic",\n              "Drop magic != triad_magic() check in triad_verify_frame (rc=1)",\n              \'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :\',\n              \'ver != 1 || nd != 3 ? triad_f_err(frame, 1) :\',\n              "verify-e2e-triad"),\n        Mutant("M102", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_version",\n              "Drop ver != 1 check in triad_verify_frame (rc=1)",\n              \'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :\',\n              \'magic != 1196639793 || nd != 3 ? triad_f_err(frame, 1) :\',\n              "verify-e2e-triad"),\n        Mutant("M103", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_header_nd",\n              "Drop nd != 3 check in triad_verify_frame (rc=1)",\n              \'magic != 1196639793 || ver != 1 || nd != 3 ? triad_f_err(frame, 1) :\',\n              \'magic != 1196639793 || ver != 1 ? triad_f_err(frame, 1) :\',\n              "verify-e2e-triad"),\n        Mutant("M104", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_domain_order",\n              "Drop did != (d + 1) order check in triad_validate_domain_step (rc=2)",\n              \'did != (d + 1) ? 2 :\',\n              \'did < 0 ? 2 :\',\n              "verify-e2e-triad"),\n        Mutant("M105", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_item_count",\n              "Drop cnt != triad_expected_count(d) check (rc=3)",\n              \'(cnt != triad_expected_count(d) || met <= 0 ? 3 :\',\n              \'(met <= 0 ? 3 :\',\n              "verify-e2e-triad"),\n        Mutant("M106", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_policy_evo_ver",\n              "Relax v2ver <= v1ver to v2ver < v1ver (rc=6)",\n              \'(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :\',\n              \'(v1ver < 1 || v2ver < v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :\',\n              "verify-e2e-triad"),\n        Mutant("M107", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_policy_evo_rcpt",\n              "Drop v1rcpt == v2rcpt equality check (rc=6)",\n              \'(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 || v1rcpt == v2rcpt ? 6 :\',\n              \'(v1ver < 1 || v2ver <= v1ver || v1rcpt <= 0 || v2rcpt <= 0 ? 6 :\',\n              "verify-e2e-triad"),\n        Mutant("M108", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_membership_evo",\n              "Drop v1mfp == v2mfp unchanged membership check (rc=4)",\n              \'(v1mfp <= 0 || v2mfp <= 0 || v1mfp == v2mfp ? 4 :\',\n              \'(v1mfp <= 0 || v2mfp <= 0 ? 4 :\',\n              "verify-e2e-triad"),\n        Mutant("M109", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_source_drift",\n              "Drop v2sfp != v1sfp source identity check (rc=5)",\n              \'(v1sfp <= 0 || v2sfp != v1sfp ? 5 :\',\n              \'(v1sfp <= 0 ? 5 :\',\n              "verify-e2e-triad"),\n        Mutant("M110", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_atomic_flag",\n              "Drop (flg & 1) != 1 atomic export check (rc=7)",\n              \'((flg & 1) != 1 ? 7 :\',\n              \'((flg & 1) < 0 ? 7 :\',\n              "verify-e2e-triad"),\n        Mutant("M111", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_history_hash",\n              "Drop v1exp != v1re history hash check (rc=8)",\n              \'((v1exp <= 0 || v1exp != v1re || (flg & 2) != 2) ? 8 : 0))))));\',\n              \'((v1exp <= 0 || (flg & 2) != 2) ? 8 : 0))))));\',\n              "verify-e2e-triad"),\n        Mutant("M112", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op1_cross_collision",\n              "Drop r0_1 == r1_1 cross-domain receipt collision check (rc=9)",\n              \'r0_1 == r1_1 || r0_1 == r2_1 || r1_1 == r2_1 ||\',\n              \'r0_1 == r2_1 || r1_1 == r2_1 ||\',\n              "verify-e2e-triad"),\n        Mutant("M113", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_schema_v2",\n              "Allow v1 downgrade (rcpt_ver != 2 -> rcpt_ver < 1, rc=11)",\n              \'rcpt_ver != 2 ? triad_f_err(frame, triad_act_err_schema()) :\',\n              \'rcpt_ver < 1 ? triad_f_err(frame, triad_act_err_schema()) :\',\n              "verify-e2e-triad"),\n        Mutant("M114", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_op_state",\n              "Drop state_code == 1 check for op_kind == 1 (rc=12)",\n              \'(op_kind == 1 && state_code == 1) || (op_kind == 2 && state_code == 2)\',\n              \'(op_kind == 1) || (op_kind == 2 && state_code == 2)\',\n              "verify-e2e-triad"),\n        Mutant("M115", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_proof_link",\n              "Drop proof_fp != triad_fp linkage check (rc=13)",\n              \'(triad_fp <= 0 || proof_fp != triad_fp) ? triad_f_err(frame, triad_act_err_proof_link()) :\',\n              \'(triad_fp <= 0) ? triad_f_err(frame, triad_act_err_proof_link()) :\',\n              "verify-e2e-triad"),\n        Mutant("M116", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_artifact_sha",\n              "Drop exp_sha != art_sha check (rc=14)",\n              \'((art_sha <= 0 || exp_sha != art_sha) ? triad_f_err(frame, 14) :\',\n              \'((art_sha <= 0) ? triad_f_err(frame, 14) :\',\n              "verify-e2e-triad"),\n        Mutant("M117", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_confirm_ok",\n              "Drop confirm_ok != 1 check (rc=15)",\n              \'confirm_ok != 1 ? triad_f_err(frame, triad_act_err_confirm()) :\',\n              \'0 == 1 ? triad_f_err(frame, triad_act_err_confirm()) :\',\n              "verify-e2e-triad"),\n        Mutant("M118", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_flags_mask",\n              "Relax flags & 31 to flags & 15 (drops rollback bit, rc=16)",\n              \'((flags & 31) != 31 ? triad_f_err(frame, 16) :\',\n              \'((flags & 15) != 15 ? triad_f_err(frame, 16) :\',\n              "verify-e2e-triad"),\n        Mutant("M119", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_domain_bind",\n              "Drop d0 <= 0 domain binding check (rc=17)",\n              \'(d0 <= 0 || d1 <= 0 || d2 <= 0) ? triad_f_err(frame, triad_act_err_domain_bind()) :\',\n              \'(d1 <= 0 || d2 <= 0) ? triad_f_err(frame, triad_act_err_domain_bind()) :\',\n              "verify-e2e-triad"),\n        Mutant("M120", "triad_verifier", "integration/e2e-triad/frame_abi_triad_verifier.gs", "op2_identity_prev",\n              "Drop prev_ok != 1 check (rc=18)",\n              \'(cons_fp <= 0 || idem_fp <= 0 || prev_ok != 1) ? triad_f_err(frame, triad_act_err_identity()) :\',\n              \'(cons_fp <= 0 || idem_fp <= 0) ? triad_f_err(frame, triad_act_err_identity()) :\',\n              "verify-e2e-triad"),\n        # ---- Domain I: scripts/gs-symbol-store.py (20 mutations: locks, conflicts, snapshot, replay) ----\n        Mutant("M121", "symstore", "scripts/gs-symbol-store.py", "lock_order_strict",\n              "Relax strict ascending lock order (<= -> <)",\n              \'if sid <= prev:\\n            raise StoreError(ERR_BAD_LOCK_ORDER\',\n              \'if sid < prev:\\n            raise StoreError(ERR_BAD_LOCK_ORDER\',\n              "gs-symbol-store-selftest"),\n        Mutant("M122", "symstore", "scripts/gs-symbol-store.py", "shard_id_bound",\n              "Off-by-one upper bound on shard_id (>= SHARD_COUNT -> > SHARD_COUNT)",\n              \'shard_id < 0 or shard_id >= SHARD_COUNT:\',\n              \'shard_id < 0 or shard_id > SHARD_COUNT:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M123", "symstore", "scripts/gs-symbol-store.py", "acquire_shard_locks_order",\n              "Drop validate_lock_order call in acquire_shard_locks",\n              \'"""Acquire per-shard exclusive locks in strict ascending order without global cas.lock."""\\n    validate_lock_order(shard_ids)\',\n              \'"""Acquire per-shard exclusive locks in strict ascending order without global cas.lock."""\\n    pass\',\n              "gs-symbol-store-selftest"),\n        Mutant("M124", "symstore", "scripts/gs-symbol-store.py", "shard_head_mode_guard",\n              "Allow expected_root in commit_mode=shard_head",\n              \'if expected_root is not None or len(lock_list) != 1 or lock_list[0] != sid:\',\n              \'if len(lock_list) != 1 or lock_list[0] != sid:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M125", "symstore", "scripts/gs-symbol-store.py", "auto_shard_head_select",\n              "Disable auto shard_head fast commit path",\n              \'use_shard_head = (expected_root is None and len(lock_list) == 1 and lock_list[0] == sid)\',\n              \'use_shard_head = False\',\n              "gs-symbol-store-selftest"),\n        Mutant("M126", "symstore", "scripts/gs-symbol-store.py", "stale_shard_root_cas",\n              "Bypass expected_shard_root CAS check",\n              \'if expected_shard_root is not None and expected_shard_root != cur_shard_root:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M127", "symstore", "scripts/gs-symbol-store.py", "stale_global_root_cas",\n              "Bypass expected_root global CAS check",\n              \'if expected_root is not None and expected_root != cur_root:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M128", "symstore", "scripts/gs-symbol-store.py", "conflict_divergent",\n              "Bypass ERR_CONFLICT_DIVERGENT check on divergent patch",\n              \'if base_sym_hash != 0 and cur_sym_h != 0:\\n                    raise StoreError(\\n                        ERR_CONFLICT_DIVERGENT,\',\n              \'if False:\\n                    raise StoreError(\\n                        ERR_CONFLICT_DIVERGENT,\',\n              "gs-symbol-store-selftest"),\n        Mutant("M129", "symstore", "scripts/gs-symbol-store.py", "idempotent_dup_patch",\n              "Disable idempotent duplicate patch fast return",\n              \'elif cur_sym_h == new_sym_h:\',\n              \'elif False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M130", "symstore", "scripts/gs-symbol-store.py", "effect_widen_guard",\n              "Bypass ERR_EFFECT_WIDEN check",\n              \'if prev_eff_mask is not None and (eff_mask & ~prev_eff_mask) != 0:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M131", "symstore", "scripts/gs-symbol-store.py", "cycle_self_edge",\n              "Bypass self-edge ERR_CYCLE check",\n              \'if sym_id in edge_dsts:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M132", "symstore", "scripts/gs-symbol-store.py", "epoch_overlay_seq",\n              "Skip seq+1 shard head overlay in load_effective_dag",\n              \'if head["seq"] > shard_seqs[sid] or (\',\n              \'if head["seq"] >= shard_seqs[sid] + 2 or (\',\n              "gs-symbol-store-selftest"),\n        Mutant("M133", "symstore", "scripts/gs-symbol-store.py", "epoch_dirty_flag",\n              "Always report epoch_dirty=False in load_effective_dag",\n              \'return effective, (dirty_count > 0), dirty_count\',\n              \'return effective, False, dirty_count\',\n              "gs-symbol-store-selftest"),\n        Mutant("M134", "symstore", "scripts/gs-symbol-store.py", "epoch_snapshot_root",\n              "Return GENESIS_ROOT instead of dag root in cmd_snapshot_epoch",\n              \'global_root = dag["root"]\',\n              \'global_root = GENESIS_ROOT\',\n              "gs-symbol-store-selftest"),\n        Mutant("M135", "symstore", "scripts/gs-symbol-store.py", "epoch_snapshot_seq",\n              "Freeze epoch_seq at 0 in cmd_snapshot_epoch",\n              \'prev_ref = read_refs_main(store_root)\\n        epoch_seq = (prev_ref.get("epoch_seq", 0) + 1) if prev_ref else 1\\n        global_root = dag["root"]\',\n              \'prev_ref = read_refs_main(store_root)\\n        epoch_seq = 0\\n        global_root = dag["root"]\',\n              "gs-symbol-store-selftest"),\n        Mutant("M136", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_truncated",\n              "Drop trailing newline truncation check in cmd_replay",\n              \'if not raw or not raw.endswith(b"\\\\n"):\',\n              \'if not raw:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M137", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_monotonic",\n              "Drop seq != prev_seq + 1 monotonicity check in cmd_replay",\n              \'if rec_prev_seq != prev_seq or seq != prev_seq + 1:\',\n              \'if rec_prev_seq != prev_seq:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M138", "symstore", "scripts/gs-symbol-store.py", "replay_txlog_record_hash",\n              "Bypass record_hash verification in cmd_replay",\n              \'if rec_h != expected_h:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n        Mutant("M139", "symstore", "scripts/gs-symbol-store.py", "replay_rebuild_root",\n              "Return GENESIS_ROOT instead of compute_global_root in cmd_replay",\n              \'global_root = compute_global_root(reconstructed_roots)\',\n              \'global_root = GENESIS_ROOT\',\n              "gs-symbol-store-selftest"),\n        Mutant("M140", "symstore", "scripts/gs-symbol-store.py", "replay_shard_root_mismatch",\n              "Bypass shard_root_mismatch verification in cmd_replay",\n              \'if shard_obj.get("shard_root") != new_r:\',\n              \'if False:\',\n              "gs-symbol-store-selftest"),\n\n        # ---- Domain J: integration/pkg-cli-gs/gs_pkg_cli.gs (20 mutations) ----\n        Mutant("M141", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "has_dotdot_empty",\n              "Allow empty path in has_dotdot (should fail closed 1)",\n              \'buf_byte(b, off) == 0 ? 1 : (\',\n              \'buf_byte(b, off) == 0 ? 0 : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M142", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "read_file_nofollow_dotdot",\n              "Bypass has_dotdot rejection in read_file_nofollow",\n              \'has_dotdot(b, path) != 0 ? (0 - 22) : (\',\n              \'(0 == 1) ? (0 - 22) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M143", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "read_file_nofollow_open_neg",\n              "Swallow negative open fd in read_file_nofollow",\n              \'fd < 0 ? fd : (\',\n              \'fd < 0 ? 0 : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M144", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "validate_json_brace",\n              "Drop opening brace \'{\' check in validate_json_object",\n              \'(p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (\',\n              \'(p >= blen) ? 0 : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M145", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "validate_json_ok_flag",\n              "Relax ok == 1 check to >= 0 in validate_json_object",\n              \'rd64(k8, 157372) == 1 ? (\',\n              \'rd64(k8, 157372) >= 0 ? (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M146", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "is_json_container_empty",\n              "Accept empty buffer in is_json_container",\n              \'fn is_json_container(b:int, start_off:int, n:int) -> int =\\n  n <= 0 ? 0 : (\',\n              \'fn is_json_container(b:int, start_off:int, n:int) -> int =\\n  n <= 0 ? 1 : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M147", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "is_json_container_arr",\n              "Accept non-object/non-array byte in is_json_container",\n              \'c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)\',\n              \'c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 1)\',\n              "test-pkg-cli-contracts"),\n        Mutant("M148", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "dir_skip_dot",\n              "Count \'..\' as real directory entry in step_ev_dir_inner",\n              \'(is_dot == 1 || is_dotdot == 1) ? z0 : wr64(z0, 198072, rd64(z0, 198072) + 1)\',\n              \'(is_dot == 1) ? z0 : wr64(z0, 198072, rd64(z0, 198072) + 1)\',\n              "test-pkg-cli-contracts"),\n        Mutant("M149", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "dir_open_fail",\n              "Return 0 instead of -1 on open failure in count_dir_entries",\n              \'dfd < 0 ? (0 - 1) : (\',\n              \'dfd < 0 ? 0 : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M150", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_argc4_guard",\n              "Return rc=0 instead of rc=1 when wrk_cmd_with_req misses payload arg",\n              \'argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 1 : 1) : (\',\n              \'argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 0 : 0) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M151", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_json_validate",\n              "Bypass invalid JSON rejection in wrk_cmd_with_req",\n              \'validate_json_object(b, 0, sz) == 0 ? (\\n          put_e(b, 172216, 61)\',\n              \'validate_json_object(b, 0, sz) < 0 ? (\\n          put_e(b, 172216, 61)\',\n              "test-pkg-cli-contracts"),\n        Mutant("M152", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "work_key_required",\n              "Bypass schema/key error rejection in wrk_cmd_with_req",\n              \'pr == 3 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (\',\n              \'pr == 99 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M153", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_known_op_guard",\n              "Bypass unknown op rejection in cmd_evolution_store",\n              \'is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              \'is_ev_known_op(b) < 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M154", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_dotdot_guard",\n              "Bypass dotdot store path rejection in cmd_evolution_store",\n              \'has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (\',\n              \'(0 == 1) ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M155", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_query_argc_cap",\n              "Loosen query op argc > 5 cap in cmd_evolution_store",\n              \'argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)\',\n              \'argc > 9 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)\',\n              "test-pkg-cli-contracts"),\n        Mutant("M156", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_req1_guard",\n              "Loosen req1 op argc < 5 guard in cmd_evolution_store",\n              \'(is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              \'(is_ev_req1_op(b) == 1 && argc < 4) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M157", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "evo_pair_argc_guard",\n              "Loosen pair op argc != 6 guard in cmd_evolution_store",\n              \'(st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              \'(st_eq(b, 151552, 202160) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M158", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_plan_validate",\n              "Drop required marker check in cmd_migration_plan",\n              \'(validate_json_object(b, 0, sz) == 0 || find_sub(b, 0, sz, 202232, 18) == 0) ? (\',\n              \'(validate_json_object(b, 0, sz) == 0) ? (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M159", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_verify_container",\n              "Bypass JSON container validation in cmd_migration_verify",\n              \'is_json_container(b, 262144, csz) == 0 ? (\',\n              \'is_json_container(b, 262144, csz) < 0 ? (\',\n              "test-pkg-cli-contracts"),\n        Mutant("M160", "pkg_cli", "integration/pkg-cli-gs/gs_pkg_cli.gs", "mig_verify_fail_rc",\n              "Return rc=0 instead of fail-closed rc=3 in cmd_migration_verify",\n              \'p != 999999999 ? 3 : 3\',\n              \'p != 999999999 ? 0 : 0\',\n              "test-pkg-cli-contracts"),\n\n        # ---- Domain K: scripts/gs-run.sh + slteshka_security_engine_v102.gs (20 mutations) ----\n        Mutant("M161", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_hex_len",\n              "Accept short hex fingerprint in is_sha256_hex",\n              \'[ "${#_h}" -eq 64 ] || return 1\',\n              \'[ "${#_h}" -ge 8 ] || return 1\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M162", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_hex_charset",\n              "Accept non-hex [g-z] chars in is_sha256_hex",\n              \'*[!0-9a-f]*) return 1 ;;\',\n              \'*[!0-9a-z]*) return 1 ;;\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M163", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_cache_version",\n              "Accept arbitrary v* cache format header instead of v1",\n              "\'v1 \'*)",\n              "\'v\'*)",\n              "test-gs-run-tcfp-cache"),\n        Mutant("M164", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_corrupt_header_fail",\n              "Bypass corrupt TC_FP cache header fail-closed check",\n              \'if ! is_sha256_hex "$_cached_fp"; then\',\n              \'if false; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M165", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_empty_manifest_fail",\n              "Bypass missing manifest fail-closed check in TC_FP cache",\n              \'if [ -z "$_cached_mf" ]; then\',\n              \'if false; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M166", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_bad_format_fail",\n              "Warn instead of failing closed on bad TC_FP cache format",\n              \'echo "ERR: corrupt TC_FP cache format in $TC_FP_CACHE (fail-closed)" >&2\\n        return 1\',\n              \'echo "WARN: skipping format" >&2\\n        _cached_ok=0\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M167", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_verify_mismatch_guard",\n              "Bypass --verify-toolchain same-mtime mismatch guard",\n              \'if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ] && [ "$_cached_fp" != "$_fresh_fp" ]; then\',\n              \'if false; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M168", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_compare",\n              "Ignore live manifest drift on TC_FP cache hit",\n              \'if [ "$_cached_ok" = "1" ] && [ "$_cached_mf" = "$_live_mf" ]; then\',\n              \'if [ "$_cached_ok" = "1" ]; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M169", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_size",\n              "Drop file size (%s) from toolchain_manifest",\n              "stat -c \'%n|%.9Y|%s\' \\"$@\\" 2>/dev/null",\n              "stat -c \'%n|%.9Y\' \\"$@\\" 2>/dev/null",\n              "test-gs-run-tcfp-cache"),\n        Mutant("M170", "gs_run_tcfp", "scripts/gs-run.sh", "tcfp_manifest_mtime",\n              "Drop mtime_ns (%.9Y) from toolchain_manifest",\n              "stat -c \'%n|%.9Y|%s\' \\"$@\\" 2>/dev/null",\n              "stat -c \'%n|%s\' \\"$@\\" 2>/dev/null",\n              "test-gs-run-tcfp-cache"),\n        Mutant("M171", "gs_run_tcfp", "scripts/gs-run.sh", "batch_positional_reject",\n              "Allow positional args with --batch",\n              \'if [ $# -gt 0 ]; then\\n    echo "ERR: --batch reads space-separated decimal i64 args per line from stdin (do not pass positional args)." >&2\\n    exit 2\\n  fi\',\n              \'if false; then\\n    exit 2\\n  fi\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M172", "gs_run_tcfp", "scripts/gs-run.sh", "batch_skip_comments",\n              "Stop skipping \'#\' comment lines in --batch",\n              "\'\'|\'#\'*) continue ;;",\n              "\'\') continue ;;",\n              "test-gs-run-tcfp-cache"),\n        Mutant("M173", "gs_run_tcfp", "scripts/gs-run.sh", "batch_i64_validate",\n              "Bypass is_i64 validation in --batch",\n              \'if ! is_i64 "$_tok"; then\',\n              \'if false; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M174", "gs_run_tcfp", "scripts/gs-run.sh", "batch_fields_empty_err",\n              "Bypass empty field name rejection in --batch",\n              \'if [ -z "$_b_fk" ]; then\',\n              \'if false; then\',\n              "test-gs-run-tcfp-cache"),\n        Mutant("M175", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v86_let_prev_fanout",\n              "Re-introduce 2x eager-ternary fanout in slt_v86_post",\n              "  let prev = slt_v85_post(r, v26_word, quorum_word) in\\n"\n              "  r != 3000051 ? r :\\n"\n              "    (v24_word >= 4611686018427387904 ?\\n"\n              "      let b = slt_v86_v24_b24_b23(v24_word) in\\n"\n              "      (b != 0 ?\\n"\n              "        let e = slt_v76_enforce(quorum_word) in\\n"\n              "        (b >= 2 ? (e == 1 ? 4840100 : 4840101) : (e == 1 ? 4830100 : 4830101)) :\\n"\n              "        prev) :\\n"\n              "      prev);",\n              "  let prev = slt_v85_post(r, v26_word, quorum_word) in\\n"\n              "  r != 3000051 ? r :\\n"\n              "    (v24_word >= 4611686018427387904 ?\\n"\n              "      let b = slt_v86_v24_b24_b23(v24_word) in\\n"\n              "      (b != 0 ?\\n"\n              "        let e = slt_v76_enforce(quorum_word) in\\n"\n              "        (b >= 2 ? (e == 1 ? 4840100 : 4840101) : (e == 1 ? 4830100 : 4830101)) :\\n"\n              "        slt_v85_post(r, v26_word, quorum_word)) :\\n"\n              "      prev);",\n              "test-slteshka-sec-guard"),\n        Mutant("M176", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_let_prev_fanout",\n              "Re-introduce 2x eager-ternary fanout in slt_v102_post",\n              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\\n"\n              "  r != 3000051 ? r :\\n"\n              "    (v22_word >= 6917529027641081856 ?\\n"\n              "      let b = slt_v102_v22_b10_b9(v22_word) in\\n"\n              "      (b != 0 ?\\n"\n              "        let e = slt_v76_enforce(quorum_word) in\\n"\n              "        (b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101)) :\\n"\n              "        prev) :\\n"\n              "      prev);",\n              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\\n"\n              "  r != 3000051 ? r :\\n"\n              "    (v22_word >= 6917529027641081856 ?\\n"\n              "      let b = slt_v102_v22_b10_b9(v22_word) in\\n"\n              "      (b != 0 ?\\n"\n              "        let e = slt_v76_enforce(quorum_word) in\\n"\n              "        (b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101)) :\\n"\n              "        slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word)) :\\n"\n              "      prev);",\n              "test-slteshka-sec-guard"),\n        Mutant("M177", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_neg_sentinel",\n              "Drop v26_word < 0 guard in slteshka_security_engine_v102",\n              "(v22_word < 0 || v24_word < 0 || v26_word < 0) ? 99000 :\\n    slt_v102_post(",\n              "(v22_word < 0 || v24_word < 0) ? 99000 :\\n    slt_v102_post(",\n              "test-slteshka-sec-guard"),\n        Mutant("M178", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_early_guard",\n              "Return prev instead of r on early guard in slt_v102_post",\n              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\\n  r != 3000051 ? r :",\n              "  let prev = slt_v101_post(r, v22_word, v24_word, v26_word, quorum_word) in\\n  r != 3000051 ? prev :",\n              "test-slteshka-sec-guard"),\n        Mutant("M179", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_enforce_bit",\n              "Collapse enforce bit 5160101 -> 5160100 in slt_v102_post",\n              \'(b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101))\',\n              \'(b >= 2 ? (e == 1 ? 5160100 : 5160100) : (e == 1 ? 5150100 : 5150101))\',\n              "test-slteshka-sec-guard"),\n        Mutant("M180", "slteshka_sec_guard", "integration/slteshka/slteshka_security_engine_v102.gs", "slt_v102_strip_v22",\n              "Pass unstripped v22_word to base engine in slteshka_security_engine_v102",\n              \'slt_v102_strip_v22(v22_word),\',\n              \'v22_word,\',\n              "test-slteshka-sec-guard"),\n        # ---- Domain L: std/session_loop.gs (7) + src/selfhost/record-emitter.gs (7) + gs_symstore_engine.gs (6) ----\n        Mutant(\'M181\', \'session_loop\', \'std/session_loop.gs\', \'sloop_hdr_slot_count\',\n              \'Bypass slot_count check in sloop_hdr_ok\',\n              \'  (sc == expected_slots && fl == expected_flags) ? 1 : 0;\',\n              \'  (fl == expected_flags) ? 1 : 0;\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M182\', \'session_loop\', \'std/session_loop.gs\', \'sloop_hdr_flags\',\n              \'Bypass flags check in sloop_hdr_ok\',\n              \'  (sc == expected_slots && fl == expected_flags) ? 1 : 0;\',\n              \'  (sc == expected_slots) ? 1 : 0;\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M183\', \'session_loop\', \'std/session_loop.gs\', \'sloop_read_exact_clean_eof\',\n              \'Return error (-1) instead of clean EOF (0) on first==0 in sloop_read_exact\',\n              \'  (first == 0 ? 0 :\',\n              \'  (first == 0 ? (0 - 1) :\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M184\', \'session_loop\', \'std/session_loop.gs\', \'sloop_read_exact_trunc_eof\',\n              \'Accept truncated EOF as full frame (1) in sloop_read_exact\',\n              \'  err != 0 ? (0 - 1) : (got == want ? 1 : (0 - 1)))));\',\n              \'  err != 0 ? (0 - 1) : (got == want ? 1 : 0)))));\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M185\', \'session_loop\', \'std/session_loop.gs\', \'sloop_read_step_accum\',\n              \'Drop byte count accumulation (+ n) in sloop_read_step partial I/O loop\',\n              \'  sloop_wr64(c, 24, got + n);\',\n              \'  sloop_wr64(c, 24, got);\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M186\', \'session_loop\', \'std/session_loop.gs\', \'sloop_write_exact_err\',\n              \'Return success (0) on write error (first <= 0) in sloop_write_exact\',\n              \'  (first <= 0 ? (0 - 1) :\',\n              \'  (first <= 0 ? 0 :\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M187\', \'session_loop\', \'std/session_loop.gs\', \'sloop_exit_code_eof\',\n              \'Return rc=1 instead of rc=0 on clean EOF stop_code==1 in sloop_exit_code\',\n              \'  stop_code == 1 ? 0 : stop_code;\',\n              \'  stop_code == 1 ? 1 : stop_code;\',\n              \'verify-session-loop-mut\'),\n        Mutant(\'M188\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_tref_cap_8_regression\',\n              \'Regress rs_tref from rs_hop256 back to 8-hop cap rs_hop4(rs_hop4)\',\n              \'  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;\',\n              \'  op>=4&&op<=5 ? rs_hop4(g,rs_hop4(g,ref,count),count) : ref;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M189\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_tref_cap_4_regression\',\n              \'Regress rs_tref from rs_hop256 to 4-hop rs_hop4\',\n              \'  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;\',\n              \'  op>=4&&op<=5 ? rs_hop4(g,ref,count) : ref;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M190\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_tref_cap_1_regression\',\n              \'Regress rs_tref from rs_hop256 to 1-hop rs_hop\',\n              \'  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;\',\n              \'  op>=4&&op<=5 ? rs_hop(g,ref,count) : ref;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M191\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_hop4_no_hop\',\n              \'Disable hopping in rs_hop4 (return r immediately)\',\n              \'fn rs_hop4(g:ints,r:int,c:int) -> int =\\n  let r1=rs_hop(g,r,c) in r1==r ? r :\',\n              \'fn rs_hop4(g:ints,r:int,c:int) -> int =\\n  let r1=rs_hop(g,r,c) in r1==r ? r : r;\\nfn _rs_hop4_unused(g:ints,r:int,c:int) -> int =\\n  let r1=rs_hop(g,r,c) in r1==r ? r :\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M192\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_hop_disable\',\n              \'Return r instead of trampoline target rs_tok(g,r+1,3) in rs_hop\',\n              \'  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;\',\n              \'  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? r : r;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M193\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_hop_wrong_next_op\',\n              \'Match op==5 instead of op==4 for trampoline target in rs_hop\',\n              \'  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==4 ? rs_tok(g,r+1,3) : r;\',\n              \'  r>=0 && r+1<c && rs_tok(g,r,0)==65 && rs_tok(g,r,1)==0 && rs_tok(g,r+1,0)==5 ? rs_tok(g,r+1,3) : r;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M194\', \'record_emitter\', \'src/selfhost/record-emitter.gs\', \'rs_tref_disable_op4\',\n              \'Disable rs_hop256 for op==4 (jz) in rs_tref\',\n              \'  op>=4&&op<=5 ? rs_hop256(g,ref,count) : ref;\',\n              \'  op>=5&&op<=5 ? rs_hop256(g,ref,count) : ref;\',\n              \'verify-rs-hop256-mut\'),\n        Mutant(\'M195\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_bubble_left_cmp\',\n              \'Flip sort comparison (a <= cur -> a >= cur) in sarr_bubble_left\',\n              \'    a <= cur ?\\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\\n      (let z = wr64(b, base + (idx - 1) * 8, cur) + wr64(b, base + idx * 8, a) + wr64(b, 496, idx - 1) in\',\n              \'    a >= cur ?\\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\\n      (let z = wr64(b, base + (idx - 1) * 8, cur) + wr64(b, base + idx * 8, a) + wr64(b, 496, idx - 1) in\',\n              \'verify-symstore-incr-mut\'),\n        Mutant(\'M196\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_bubble_right_cmp\',\n              \'Flip sort comparison (cur <= nxt -> cur >= nxt) in sarr_bubble_right\',\n              \'    cur <= nxt ?\\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\\n      (let z = wr64(b, base + idx * 8, nxt) + wr64(b, base + (idx + 1) * 8, cur) + wr64(b, 496, idx + 1) in\',\n              \'    cur >= nxt ?\\n      (wr64(b, 504, 1) >= -999999999 ? b : b) :\\n      (let z = wr64(b, base + idx * 8, nxt) + wr64(b, base + (idx + 1) * 8, cur) + wr64(b, 496, idx + 1) in\',\n              \'verify-symstore-incr-mut\'),\n        Mutant(\'M197\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_find_old_noop\',\n              \'Keep old_h (480) instead of writing new_h (488) in sarr_find_old\',\n              \'     (let z = wr64(b, base + i * 8, rd64(b, 488)) + wr64(b, 496, i) + wr64(b, 504, 1) in\',\n              \'     (let z = wr64(b, base + i * 8, rd64(b, 480)) + wr64(b, 496, i) + wr64(b, 504, 1) in\',\n              \'verify-symstore-incr-mut\'),\n        Mutant(\'M198\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_incr_new_cnt\',\n              \'Drop +1 count increment on insert in compute_shard_root_incr\',\n              \'   let cnt = is_new != 0 ? old_cnt + 1 : old_cnt in\',\n              \'   let cnt = old_cnt in\',\n              \'verify-symstore-incr-mut\'),\n        Mutant(\'M199\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_incr_dir_flip\',\n              \'Flip bubble direction (new_h < old_h -> new_h > old_h) in compute_shard_root_incr\',\n              \'          (new_h < old_h ?\\n            (pos > 0 ? iterate(sarr_bubble_left, pos, bf) : bf) :\',\n              \'          (new_h > old_h ?\\n            (pos > 0 ? iterate(sarr_bubble_left, pos, bf) : bf) :\',\n              \'verify-symstore-incr-mut\'),\n        Mutant(\'M200\', \'symstore_incr\', \'tools/gs-symbol-store/gs_symstore_engine.gs\', \'sarr_incr_cnt1_skip\',\n              \'Return GENESIS (1) instead of single hash when cnt==1 in compute_shard_root_incr\',\n              \'   (cnt == 1 ? rd64(b1, base) :\',\n              \'   (cnt == 1 ? 1 :\',\n              \'verify-symstore-incr-mut\'),\n        # ---- Domain M: scripts/gs_mini_lower.py (6 mutations) ----\n        Mutant(\'M201\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'uleb128_neg_guard\',\n              \'Return empty bytes instead of raising LowerError on negative uleb128\',\n              \'    if val < 0:\\n        raise LowerError(f"negative uleb128: {val}")\',\n              \'    if val < 0:\\n        return b""\',\n              \'test-multiarch-gs-lower\'),\n        Mutant(\'M202\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'uleb128_cont_bit\',\n              \'Corrupt ULEB128 continuation bit (0x80 -> 0x40)\',\n              \'            out.append(b | 0x80)\',\n              \'            out.append(b | 0x40)\',\n              \'test-multiarch-gs-lower\'),\n        Mutant(\'M203\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'sleb128_sign_bit\',\n              \'Corrupt SLEB128 sign extension bit (0x40 -> 0x20)\',\n              \'        if (val == 0 and (byte & 0x40) == 0) or (val == -1 and (byte & 0x40) != 0):\',\n              \'        if (val == 0 and (byte & 0x20) == 0) or (val == -1 and (byte & 0x20) != 0):\',\n              \'test-multiarch-gs-lower\'),\n        Mutant(\'M204\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'empty_module_guard\',\n              \'Disable empty .gs module fail-closed check\',\n              \'        if not fns:\\n            raise LowerError("empty .gs module: expected at least one fn")\',\n              \'        if False:\\n            raise LowerError("empty .gs module: expected at least one fn")\',\n              \'test-multiarch-gs-lower\'),\n        Mutant(\'M205\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'unterminated_block_guard\',\n              \'Return partial block instead of raising LowerError on EOF\',\n              \'            if t.kind == "EOF":\\n                raise LowerError("unterminated block \\\'{\\\'")\',\n              \'            if t.kind == "EOF":\\n                return stmts\',\n              \'test-multiarch-gs-lower\'),\n        Mutant(\'M206\', \'gs_mini_lower\', \'scripts/gs_mini_lower.py\', \'parse_mut_kw_skip\',\n              \'Drop mut keyword handling in let declarations\',\n              \'                if self.peek().kind == "KW" and self.peek().val == "mut":\',\n              \'                if False:\',\n              \'test-multiarch-gs-lower\'),\n        # ---- Domain M: scripts/frame_session_pool.py (6 mutations) ----\n        Mutant(\'M207\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'sha256_mismatch_guard\',\n              \'Bypass binary SHA-256 verification check\',\n              \'    if actual != expected_sha256.lower():\',\n              \'    if False:\',\n              \'verify-frame-session-pool-mut\'),\n        Mutant(\'M208\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'frame_len_guard\',\n              \'Allow oversized frames (!= -> <)\',\n              \'    if len(frame) != expected_len:\',\n              \'    if len(frame) < expected_len:\',\n              \'verify-frame-session-pool-mut\'),\n        Mutant(\'M209\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'frame_slots_guard\',\n              \'Bypass slot_count mismatch check\',\n              \'    if slot_count != expected_slots:\',\n              \'    if False:\',\n              \'verify-frame-session-pool-mut\'),\n        Mutant(\'M210\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'frame_flags_guard\',\n              \'Bypass frame flags mismatch check\',\n              \'    if flags != expected_flags:\',\n              \'    if False:\',\n              \'verify-frame-session-pool-mut\'),\n        Mutant(\'M211\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'read_timeout_guard\',\n              \'Bypass deadline check in _read_exact\',\n              \'def _read_exact(fd: int, n: int, deadline: float) -> bytes:\\n    buf = bytearray()\\n    while len(buf) < n:\\n        rem = deadline - time.monotonic()\\n        if rem <= 0:\',\n              \'def _read_exact(fd: int, n: int, deadline: float) -> bytes:\\n    buf = bytearray()\\n    while len(buf) < n:\\n        rem = deadline - time.monotonic()\\n        if False:\',\n              \'verify-frame-session-pool-mut\'),\n        Mutant(\'M212\', \'frame_session_pool\', \'scripts/frame_session_pool.py\', \'eof_short_read_guard\',\n              \'Disable EOF detection on short read in _read_exact\',\n              \'        if not chunk:\\n            raise EOFError(\',\n              \'        if len(chunk) < 0:\\n            raise EOFError(\',\n              \'verify-frame-session-pool-mut\'),\n    ]\n\n\ndef _git_show_bytes(rel: str) -> bytes | None:\n    proc = subprocess.run(\n        ["git", "show", f"{GIT_REF}:{rel}"],\n        cwd=str(ROOT),\n        capture_output=True,\n    )\n    if proc.returncode == 0:\n        return proc.stdout\n    return None\n\n\ndef _materialize_file_from_ref(iso: Path, rel: str) -> None:\n    if GIT_REF.upper() == "WORKTREE":\n        return\n    dest = iso / rel\n    dest.parent.mkdir(parents=True, exist_ok=True)\n    if dest.is_symlink() or dest.exists():\n        dest.unlink()\n    data = _git_show_bytes(rel)\n    if data is not None:\n        dest.write_bytes(data)\n    else:\n        src = ROOT / rel\n        if src.is_file():\n            shutil.copy2(src, dest)\n    # Preserve executable bit when present on disk\n    src = ROOT / rel\n    if src.is_file() and os.access(src, os.X_OK):\n        os.chmod(dest, 0o755)\n\n\ndef _make_isolated_root(tmp_parent: Path, copy_dirs: set[str], ref_files: list[str]) -> Path:\n    iso = tmp_parent / "repo"\n    iso.mkdir()\n    for item in ROOT.iterdir():\n        dest = iso / item.name\n        if item.name in copy_dirs:\n            shutil.copytree(item, dest, symlinks=True)\n        else:\n            dest.symlink_to(item)\n    for rel in ref_files:\n        _materialize_file_from_ref(iso, rel)\n    # Remove stale pre-move copies in iso/std/ when materializing from a git ref\n    if GIT_REF.upper() != "WORKTREE" and (iso / "std").is_dir() and not (iso / "std").is_symlink():\n        for moved in (\n            "office_exact_contract.gs",\n            "office_2048_contract.gs",\n            "greenchat_e2e_contract.gs",\n            "slteshka_e2e_contract.gs",\n            "frame_abi_triad_verifier.gs",\n        ):\n            stale = iso / "std" / moved\n            if stale.exists() or stale.is_symlink():\n                stale.unlink()\n    # Ensure E2E scripts resolve ROOT relative to the isolated copy\n    for rel_e2e in (\n        "scripts/test-office-2048-e2e.py",\n        "scripts/test-greenchat-e2e.py",\n        "scripts/test-slteshka-e2e.py",\n        "scripts/verify-e2e-triad.py",\n    ):\n        e2e = iso / rel_e2e\n        if e2e.is_file() and not e2e.is_symlink():\n            txt = e2e.read_text(encoding="utf-8")\n            old_root = \'ROOT = Path("/srv/projects/gs-code")\'\n            if old_root in txt:\n                e2e.write_text(txt.replace(old_root, "ROOT = Path(__file__).resolve().parent.parent", 1), encoding="utf-8")\n    # Isolate REPO and GS_RUN_SRC in scripts/test-gs-run-tcfp-cache.py\n    tcfp = iso / "scripts" / "test-gs-run-tcfp-cache.py"\n    if tcfp.is_file() and not tcfp.is_symlink():\n        txt = tcfp.read_text(encoding="utf-8")\n        txt = txt.replace(\'REPO = Path("/srv/projects/gs-code")\', \'REPO = Path(__file__).resolve().parent.parent\', 1)\n        txt = txt.replace(\'GS_RUN_SRC = Path("/tmp/gs_tcfp_patch/gs-run.sh")\', \'GS_RUN_SRC = REPO / "scripts" / "gs-run.sh"\', 1)\n        tcfp.write_text(txt, encoding="utf-8")\n    # Isolate ELF_A/ELF_B in scripts/test-std-office-exact-contract.py to avoid shared /tmp/ races\n    oec = iso / "scripts" / "test-std-office-exact-contract.py"\n    if oec.is_file() and not oec.is_symlink():\n        txt = oec.read_text(encoding="utf-8")\n        old_a = \'ELF_A = Path("/tmp/gs_office_exact_contract_a.elf")\'\n        old_b = \'ELF_B = Path("/tmp/gs_office_exact_contract_b.elf")\'\n        if old_a in txt and old_b in txt:\n            txt = txt.replace(old_a, f\'ELF_A = Path({str(tmp_parent / "oec_a.elf")!r})\', 1)\n            txt = txt.replace(old_b, f\'ELF_B = Path({str(tmp_parent / "oec_b.elf")!r})\', 1)\n            oec.write_text(txt, encoding="utf-8")\n    return iso\n\n\ndef _apply_json_mutator(path: Path, kind: str) -> None:\n    data = json.loads(path.read_text(encoding="utf-8"))\n    checks = data["checks"]\n    if kind == "dup_id":\n        match = next(c for c in checks if c.get("id") == "test-std-schema")\n        checks.append(dict(match))\n    elif kind == "drop_field":\n        for c in checks:\n            if c.get("id") == "pkg-cli-test":\n                c.pop("real_failures", None)\n                break\n    elif kind == "bad_input":\n        for c in checks:\n            if c.get("id") == "test-std-office-exact-contract":\n                c["inputs"] = list(c["inputs"]) + ["std/nonexistent_mutant.gs"]\n                break\n    elif kind == "drop_check":\n        data["checks"] = [c for c in checks if c.get("id") != "test-std-office-exact-contract"]\n    elif kind == "bad_tool":\n        for c in checks:\n            if c.get("id") == "driver-p3":\n                c["tool"] = "scripts/missing_tool_mutant.elf"\n                break\n    else:\n        raise ValueError(f"unknown json mutator: {kind}")\n    path.write_text(json.dumps(data, indent=2) + "\\n", encoding="utf-8")\n\n\n_SESSION_LOOP_RUNNER = \'\\nimport os, struct, subprocess, sys, tempfile, time\\nfrom pathlib import Path\\n\\niso = Path(sys.argv[1])\\ndriver = iso / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"\\nsess_lib = iso / "std" / "session_loop.gs"\\ngame_gs = iso / "examples" / "universal-game-exam" / "game_session.gs"\\ngame_core = iso / "examples" / "universal-game-exam" / "game_core.elf"\\n\\nwith tempfile.TemporaryDirectory(prefix="gs_mut_sloop_") as td:\\n    bundle = Path(td) / "bundle.gs"\\n    bundle.write_bytes(sess_lib.read_bytes() + game_gs.read_bytes())\\n    elf = Path(td) / "sess.elf"\\n    res = subprocess.run(\\n        [str(driver), "--det-compile", str(bundle), str(elf), "--cli", "--no-isolate"],\\n        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,\\n        env={"PATH": "/usr/bin:/bin"},\\n    )\\n    assert res.returncode == 0, f"compile failed: {res.stderr} {res.stdout}"\\n    os.chmod(elf, 0o755)\\n    r = subprocess.run([str(elf)], input=b"", stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\\n    assert r.returncode == 0, f"clean_eof rc={r.returncode} != 0"\\n    r = subprocess.run([str(elf)], input=b"\\\\x40\\\\x00\\\\x00\\\\x00", stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\\n    assert r.returncode == 2, f"trunc_hdr rc={r.returncode} != 2"\\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 64, 0) + b"\\\\x00" * 100, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\\n    assert r.returncode == 2, f"trunc_payload rc={r.returncode} != 2"\\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 63, 0), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\\n    assert r.returncode == 3, f"bad_slot_count rc={r.returncode} != 3"\\n    r = subprocess.run([str(elf)], input=struct.pack("<II", 64, 1), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, timeout=5)\\n    assert r.returncode == 3, f"bad_flags rc={r.returncode} != 3"\\n    req = [0] * 64\\n    req[0] = 3\\n    cold = subprocess.run([str(game_core)], input=struct.pack("<II64i", 64, 0, *req), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, check=True)\\n    raw_req = struct.pack("<II64i", 64, 0, *req)\\n    proc = subprocess.Popen([str(elf)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={})\\n    try:\\n        proc.stdin.write(raw_req[:3]); proc.stdin.flush(); time.sleep(0.01)\\n        proc.stdin.write(raw_req[3:11]); proc.stdin.flush(); time.sleep(0.01)\\n        proc.stdin.write(raw_req[11:]); proc.stdin.flush()\\n        import select\\n        out = b""\\n        deadline = time.monotonic() + 3.0\\n        while len(out) < 256:\\n            rem = deadline - time.monotonic()\\n            assert rem > 0, f"partial_io timeout: {len(out)}/256"\\n            rdy, _, _ = select.select([proc.stdout], [], [], rem)\\n            assert rdy, f"partial_io timeout: {len(out)}/256"\\n            ch = os.read(proc.stdout.fileno(), 256 - len(out))\\n            assert ch, f"short read: {len(out)}/256"\\n            out += ch\\n        assert out == cold.stdout, "partial_io parity mismatch"\\n        proc.stdin.close()\\n        assert proc.wait(timeout=5) == 0, f"partial_io exit rc={proc.returncode}"\\n    finally:\\n        if proc.poll() is None:\\n            proc.kill()\\n    if Path("/dev/full").exists():\\n        with open("/dev/full", "wb") as df:\\n            r = subprocess.run([str(elf)], input=raw_req, stdout=df, stderr=subprocess.PIPE, env={}, timeout=5)\\n        assert r.returncode == 4, f"write_err rc={r.returncode} != 4"\\nprint("SESSION_LOOP_MUT_PASS")\\n\'\n_SYMSTORE_INCR_RUNNER = \'\\nimport os, subprocess, sys, tempfile\\nfrom pathlib import Path\\n\\niso = Path(sys.argv[1])\\nseed = iso / "bootstrap" / "gs-seed.x86_64.elf"\\nsrc = iso / "tools" / "gs-symbol-store" / "gs_symstore_engine.gs"\\nHASH_MOD = 2147483647\\nHASH_MUL = 65599\\n\\ndef norm_hash(x):\\n    r = x % HASH_MOD\\n    return r + HASH_MOD if r < 0 else r\\n\\ndef mix_step(acc, val):\\n    return norm_hash((norm_hash(acc) * HASH_MUL) + norm_hash(val) + 17)\\n\\ndef combine_pair(a, b):\\n    a, b = norm_hash(a), norm_hash(b)\\n    lo, hi = (a, b) if a <= b else (b, a)\\n    h = mix_step(mix_step(911382323, lo), hi)\\n    return 1 if h == 0 else h\\n\\ndef ref_shard_root(vals):\\n    if not vals:\\n        return 1\\n    s = sorted(vals)\\n    acc = s[0]\\n    for v in s[1:]:\\n        acc = combine_pair(acc, v)\\n    return acc\\n\\nwith tempfile.TemporaryDirectory(prefix="gs_mut_symi_") as td:\\n    elf = Path(td) / "engine.elf"\\n    res = subprocess.run(\\n        [str(seed), "--det-compile", str(src), str(elf), "--cli", "--no-isolate"],\\n        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,\\n        env={"PATH": "/usr/bin:/bin"},\\n    )\\n    assert res.returncode == 0, f"compile failed: {res.stderr} {res.stdout}"\\n    os.chmod(elf, 0o755)\\n    st = subprocess.run([str(elf), "--self-test"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)\\n    assert st.returncode == 0 and "PASS 7" in st.stdout, f"selftest failed rc={st.returncode} out={st.stdout}"\\n    store = Path(td) / "store"\\n    proc = subprocess.Popen([str(elf), "serve", str(store)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)\\n    try:\\n        def patch(sym_id, body_hash):\\n            line = f"PATCH {sym_id} 1 101 1 1 {body_hash} -1 -1 -1 -1 {1000 + sym_id + body_hash} 0\\\\n"\\n            proc.stdin.write(line); proc.stdin.flush()\\n            resp = proc.stdout.readline().strip().split()\\n            assert resp and resp[0] == "OK", f"PATCH failed: {resp}"\\n            return int(resp[4]), int(resp[5])\\n        syms = {}\\n        for sid_sym, bh in [(0, 9000), (64, 100), (128, 5000), (192, 50)]:\\n            sroot, sh = patch(sid_sym, bh)\\n            syms[sid_sym] = sh\\n            exp = ref_shard_root(list(syms.values()))\\n            assert sroot == exp, f"insert sym={sid_sym}: got sroot={sroot} exp={exp}"\\n        sroot, sh = patch(128, 1)\\n        syms[128] = sh\\n        assert sroot == ref_shard_root(list(syms.values())), "update_left mismatch"\\n        sroot, sh = patch(192, 999999)\\n        syms[192] = sh\\n        assert sroot == ref_shard_root(list(syms.values())), "update_right mismatch"\\n        proc.stdin.write("REPLAY 1\\\\n"); proc.stdin.flush()\\n        rr = proc.stdout.readline().strip().split()\\n        assert rr and rr[0] == "OK", f"REPLAY failed: {rr}"\\n        proc.stdin.close()\\n        assert proc.wait(timeout=10) == 0\\n    finally:\\n        if proc.poll() is None:\\n            proc.kill()\\nprint("SYMSTORE_INCR_MUT_PASS")\\n\'\n\n_GS_MINI_LOWER_RUNNER = r"""\nimport sys\nfrom pathlib import Path\niso = Path(sys.argv[1])\nsys.path.insert(0, str(iso / "scripts"))\nimport gs_mini_lower as gml\n\n# 1. negative uleb128 guard\ntry:\n    gml.encode_uleb128(-1)\n    raise AssertionError("encode_uleb128(-1) must raise LowerError")\nexcept gml.LowerError:\n    pass\n\n# 2. uleb128 continuation bit\nassert gml.encode_uleb128(128) == bytes([0x80, 0x01]), f"uleb(128)={gml.encode_uleb128(128)!r}"\n\n# 3. canonical sleb128 sign bit\nassert gml.encode_sleb128(63) == bytes([0x3F]), f"sleb(63)={gml.encode_sleb128(63)!r}"\nassert gml.encode_sleb128(64) == bytes([0xC0, 0x00]), f"sleb(64)={gml.encode_sleb128(64)!r}"\nassert gml.encode_sleb128(-1) == bytes([0x7F]), f"sleb(-1)={gml.encode_sleb128(-1)!r}"\nassert gml.encode_sleb128(-64) == bytes([0x40]), f"sleb(-64)={gml.encode_sleb128(-64)!r}"\n\n# 4. empty module & unterminated block fail-closed guards\nfor label, src in [("empty_module", ""), ("unterminated_block", "fn f() -> int { return 1;")]:\n    try:\n        gml._Parser(gml.tokenize(src)).parse_module()\n        raise AssertionError(f"{label} must raise LowerError")\n    except gml.LowerError:\n        pass\n\n# 5. let mut parsing succeeds\nfns = gml._Parser(gml.tokenize("fn f(n: int) -> int { let mut x: int = n; x = x + 1; return x; }")).parse_module()\nassert len(fns) == 1 and fns[0].name == "f"\nprint("GS_MINI_LOWER_MUT_OK")\n"""\n\n_FRAME_POOL_RUNNER = r"""\nimport os, struct, sys, tempfile, time\nfrom pathlib import Path\niso = Path(sys.argv[1])\nsys.path.insert(0, str(iso / "scripts"))\nimport frame_session_pool as fsp\n\nwith tempfile.NamedTemporaryFile(delete=False) as tf:\n    tf.write(b"payload")\n    tp = Path(tf.name)\ntry:\n    try:\n        fsp.verify_binary_sha256(tp, "0" * 64)\n        raise AssertionError("sha256 mismatch did not raise BinaryIntegrityError")\n    except fsp.BinaryIntegrityError:\n        pass\nfinally:\n    tp.unlink(missing_ok=True)\n\ngood = struct.pack("<IIii", 2, 0, 10, 20)\nfsp.validate_frame(good, 2, 0)\nfor name, buf, slots, flags in [\n    ("oversized", good + b"\\x00", 2, 0),\n    ("bad_slots", struct.pack("<IIii", 3, 0, 10, 20), 2, 0),\n    ("bad_flags", struct.pack("<IIii", 2, 1, 10, 20), 2, 0),\n]:\n    try:\n        fsp.validate_frame(buf, slots, flags)\n        raise AssertionError(f"{name} did not raise FrameProtocolError")\n    except fsp.FrameProtocolError:\n        pass\n\nr_fd, w_fd = os.pipe()\ntry:\n    try:\n        fsp._read_exact(r_fd, 4, time.monotonic() - 1.0)\n        raise AssertionError("expired deadline did not raise FrameTimeoutError")\n    except fsp.FrameTimeoutError:\n        pass\n    os.write(w_fd, b"ab")\n    os.close(w_fd)\n    w_fd = -1\n    try:\n        fsp._read_exact(r_fd, 4, time.monotonic() + 2.0)\n        raise AssertionError("short EOF did not raise EOFError")\n    except EOFError:\n        pass\nfinally:\n    if w_fd >= 0:\n        os.close(w_fd)\n    os.close(r_fd)\nprint("FRAME_POOL_MUT_OK")\n"""\n\n\ndef _run_check(iso: Path, check_id: str) -> subprocess.CompletedProcess[str]:\n    if check_id == "test-std-office-exact-contract":\n        cmd = ["python3", "scripts/test-std-office-exact-contract.py"]\n    elif check_id == "test-office-2048-e2e":\n        cmd = ["python3", "scripts/test-office-2048-e2e.py"]\n    elif check_id == "mandatory-catalog-validate":\n        cmd = ["python3", "scripts/verify-mandatory-catalog.py"]\n    elif check_id == "mandatory-catalog-selftest":\n        cmd = ["python3", "scripts/verify-mandatory-catalog.py", "--self-test"]\n    elif check_id == "test-greenchat-e2e":\n        cmd = ["python3", "scripts/test-greenchat-e2e.py"]\n    elif check_id == "test-slteshka-e2e":\n        cmd = ["python3", "scripts/test-slteshka-e2e.py"]\n    elif check_id == "test-phase4-prc1-replay":\n        cmd = ["python3", "scripts/test-phase4-prc1-replay.py"]\n    elif check_id == "local-activation-selftest":\n        cmd = ["python3", "scripts/gs-local-activate.py", "--self-test"]\n    elif check_id == "verify-e2e-triad":\n        cmd = ["python3", "scripts/verify-e2e-triad.py", "--cache-dir", str(iso.parent / "triad_cache")]\n    elif check_id == "gs-symbol-store-selftest":\n        cmd = ["python3", "scripts/gs-symbol-store.py", "--self-test"]\n    elif check_id == "test-pkg-cli-contracts":\n        cmd = ["python3", "scripts/test-pkg-cli-contracts.py"]\n    elif check_id == "test-gs-run-tcfp-cache":\n        cmd = ["python3", "scripts/test-gs-run-tcfp-cache.py"]\n    elif check_id == "test-slteshka-sec-guard":\n        cmd = ["scripts/pure-gs/gs_test_slteshka_sec_guard.elf"]\n    elif check_id == "verify-session-loop-mut":\n        cmd = ["python3", "-c", _SESSION_LOOP_RUNNER, str(iso)]\n    elif check_id == "verify-rs-hop256-mut":\n        cmd = ["python3", "scripts/verify-ternary-and-chain.py"]\n    elif check_id == "verify-symstore-incr-mut":\n        cmd = ["python3", "-c", _SYMSTORE_INCR_RUNNER, str(iso)]\n    elif check_id == "test-multiarch-gs-lower":\n        cmd = ["python3", "-c", _GS_MINI_LOWER_RUNNER, str(iso)]\n    elif check_id == "verify-frame-session-pool-mut":\n        cmd = ["python3", "-c", _FRAME_POOL_RUNNER, str(iso)]\n    else:\n        raise ValueError(f"unknown check_id: {check_id}")\n    return subprocess.run(cmd, cwd=str(iso), capture_output=True, text=True, timeout=120)\n\n\ndef _run_single_mutant(m: Mutant) -> dict:\n    t0 = time.monotonic()\n    copy_dirs = {m.target_rel.split("/", 1)[0]}\n    ref_files = [m.target_rel]\n    if m.check_id == "test-office-2048-e2e":\n        copy_dirs.update({"scripts", "std"})\n        ref_files.append("scripts/test-office-2048-e2e.py")\n        ref_files.append("std/frame_abi_contract_core.gs")\n    elif m.check_id == "test-std-office-exact-contract":\n        copy_dirs.add("scripts")\n        ref_files.append("scripts/test-std-office-exact-contract.py")\n    elif m.check_id == "mandatory-catalog-validate":\n        copy_dirs.add("scripts")\n        ref_files.append("scripts/verify-mandatory-catalog.py")\n    elif m.check_id == "test-greenchat-e2e":\n        copy_dirs.update({"scripts", "std"})\n        ref_files.append("scripts/test-greenchat-e2e.py")\n        ref_files.append("std/frame_abi_contract_core.gs")\n    elif m.check_id == "test-slteshka-e2e":\n        copy_dirs.update({"scripts", "std"})\n        ref_files.append("scripts/test-slteshka-e2e.py")\n        ref_files.append("std/frame_abi_contract_core.gs")\n    elif m.check_id == "test-phase4-prc1-replay":\n        copy_dirs.add("scripts")\n        ref_files.extend(["scripts/test-phase4-prc1-replay.py", "scripts/gs-symbol-store.py"])\n    elif m.check_id == "local-activation-selftest":\n        copy_dirs.add("scripts")\n    elif m.check_id == "verify-e2e-triad":\n        copy_dirs.update({"scripts", "std"})\n        ref_files.append("scripts/verify-e2e-triad.py")\n        ref_files.append("std/frame_abi_contract_core.gs")\n        ref_files.extend([\n            "integration/e2e-contracts/office_2048_contract.gs",\n            "integration/e2e-contracts/greenchat_e2e_contract.gs",\n            "integration/e2e-contracts/slteshka_e2e_contract.gs",\n        ])\n    elif m.check_id == "gs-symbol-store-selftest":\n        copy_dirs.add("scripts")\n    elif m.check_id == "test-pkg-cli-contracts":\n        copy_dirs.update({"scripts", "integration"})\n        ref_files.append("scripts/test-pkg-cli-contracts.py")\n    elif m.check_id == "test-gs-run-tcfp-cache":\n        copy_dirs.add("scripts")\n        ref_files.append("scripts/test-gs-run-tcfp-cache.py")\n    elif m.check_id == "test-slteshka-sec-guard":\n        copy_dirs.update({"scripts", "integration"})\n        ref_files.append("scripts/pure-gs/gs_test_slteshka_sec_guard.gs")\n    elif m.check_id == "verify-session-loop-mut":\n        copy_dirs.update({"std", "examples"})\n        ref_files.append("examples/universal-game-exam/game_session.gs")\n    elif m.check_id == "verify-rs-hop256-mut":\n        copy_dirs.update({"src", "scripts"})\n        ref_files.append("scripts/verify-ternary-and-chain.py")\n    elif m.check_id == "verify-symstore-incr-mut":\n        copy_dirs.add("tools")\n    elif m.check_id == "test-multiarch-gs-lower":\n        copy_dirs.update({"scripts", "ci"})\n        ref_files.extend(["scripts/test-multiarch-gs-lower.py", "scripts/gs-target-emit.py", "ci/platform-capabilities.json"])\n    elif m.check_id == "verify-frame-session-pool-mut":\n        copy_dirs.add("scripts")\n\n    with tempfile.TemporaryDirectory(prefix=f"gs_mut100_{m.mid}_") as td:\n        iso = _make_isolated_root(Path(td), copy_dirs, ref_files)\n        target = iso / m.target_rel\n        if not target.is_file():\n            return {\n                "id": m.mid,\n                "domain": m.domain,\n                "category": m.category,\n                "target": m.target_rel,\n                "description": m.description,\n                "check_id": m.check_id,\n                "status": "ERROR",\n                "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),\n                "reason": f"target missing: {m.target_rel}",\n            }\n\n        if m.use_json_mutator:\n            _apply_json_mutator(target, m.use_json_mutator)\n        else:\n            src = target.read_text(encoding="utf-8")\n            count = src.count(m.search)\n            if count != 1:\n                return {\n                    "id": m.mid,\n                    "domain": m.domain,\n                    "category": m.category,\n                    "target": m.target_rel,\n                    "description": m.description,\n                    "check_id": m.check_id,\n                    "status": "ERROR",\n                    "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),\n                    "reason": f"search string matched {count} times (expected 1)",\n                }\n            target.write_text(src.replace(m.search, m.replace, 1), encoding="utf-8")\n\n        proc = _run_check(iso, m.check_id)\n        combined = (proc.stdout + "\\n" + proc.stderr).strip()\n        killed = proc.returncode != 0\n        if killed and m.expected_marker:\n            killed = m.expected_marker in combined\n        reason_line = ""\n        for line in combined.splitlines():\n            line_s = line.strip()\n            if not line_s:\n                continue\n            if m.expected_marker and m.expected_marker in line_s:\n                reason_line = line_s\n                break\n            if any(k in line_s for k in ("FAIL", "AssertionError", "RuntimeError", "ERROR", "DUPLICATE_ID", "MISSING_", "UNCATALOGUED_")):\n                reason_line = line_s\n                break\n        if not reason_line and combined:\n            reason_line = combined.splitlines()[-1].strip()\n        # Prefer actual AssertionError/RuntimeError exception message over traceback source lines\n        for line in reversed(combined.splitlines()):\n            ls = line.strip()\n            if ls.startswith(("AssertionError:", "RuntimeError:", "SELFTEST_FAIL[", "MANDATORY_CATALOG_FAIL")):\n                if not m.expected_marker or m.expected_marker in ls:\n                    reason_line = ls\n                    break\n        return {\n            "id": m.mid,\n            "domain": m.domain,\n            "category": m.category,\n            "target": m.target_rel,\n            "description": m.description,\n            "check_id": m.check_id,\n            "status": "KILLED" if killed else "SURVIVED",\n            "rc": proc.returncode,\n            "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),\n            "reason": reason_line[:200],\n        }\n\n\ndef _select_mutants(mutants: list[Mutant], only: str, domain: str, changed_files: list[str], changed_since: str) -> tuple[list[Mutant], int]:\n    """Filter mutants by ID, domain, or changed files (returns (selected, rc_override))."""\n    all_domains = sorted({m.domain for m in mutants})\n    selected = list(mutants)\n    if only:\n        wanted = {x.strip() for x in only.split(",") if x.strip()}\n        selected = [m for m in selected if m.mid in wanted]\n    if domain:\n        wanted_doms = {x.strip() for x in domain.split(",") if x.strip()}\n        unknown = sorted(wanted_doms - set(all_domains))\n        if unknown:\n            sys.stderr.write(f"UNKNOWN_DOMAIN: {\',\'.join(unknown)} (valid: {\',\'.join(all_domains)})\\n")\n            return [], 2\n        selected = [m for m in selected if m.domain in wanted_doms]\n    paths: set[str] = set()\n    for p in changed_files:\n        norm = p.strip().lstrip("./").replace("\\\\", "/")\n        if norm:\n            paths.add(norm)\n    if changed_since:\n        proc = subprocess.run(\n            ["git", "diff", "--name-only", changed_since, "HEAD"],\n            cwd=str(ROOT),\n            capture_output=True,\n            text=True,\n        )\n        if proc.returncode != 0:\n            sys.stderr.write(f"GIT_DIFF_FAIL ({changed_since}): {proc.stderr.strip()}\\n")\n            return [], 2\n        for line in proc.stdout.splitlines():\n            norm = line.strip().lstrip("./").replace("\\\\", "/")\n            if norm:\n                paths.add(norm)\n    if changed_files or changed_since:\n        if not paths:\n            print("NO_CHANGED_FILES: 0 mutants selected")\n            return [], 0\n        selected = [m for m in selected if m.target_rel in paths]\n        if not selected:\n            print(f"NO_MATCHING_MUTANTS for {len(paths)} changed file(s)")\n            return [], 0\n    return selected, -1\n\n\ndef main() -> int:\n    ap = argparse.ArgumentParser()\n    ap.add_argument("--json-out", default="", help="Write structured JSON report to path")\n    ap.add_argument("--only", default="", help="Comma-separated mutant IDs to run")\n    ap.add_argument("--domain", default="", help="Comma-separated domain keys to run (fast targeted mode)")\n    ap.add_argument("--changed-files", nargs="*", default=[], help="Run only mutants targeting these repo-relative files")\n    ap.add_argument("--changed-since", default="", help="Run only mutants targeting files changed since this git ref")\n    ap.add_argument("--list-domains", action="store_true", help="List available mutation domains and exit 0")\n    ap.add_argument("--jobs", type=int, default=4, help="Parallel worker count")\n    args = ap.parse_args()\n\n    all_mutants = _build_mutants()\n    if args.list_domains:\n        counts: dict[str, int] = {}\n        targets: dict[str, set[str]] = {}\n        for m in all_mutants:\n            counts[m.domain] = counts.get(m.domain, 0) + 1\n            targets.setdefault(m.domain, set()).add(m.target_rel)\n        for dm in counts:\n            print(f"{dm:20s} {counts[dm]:3d}  {\', \'.join(sorted(targets[dm]))}")\n        print(f"TOTAL                {len(all_mutants):3d}")\n        return 0\n\n    mutants, rc_override = _select_mutants(all_mutants, args.only, args.domain, args.changed_files, args.changed_since)\n    if rc_override >= 0:\n        return rc_override\n    if not mutants:\n        sys.stderr.write("NO_MUTANTS_SELECTED\\n")\n        return 2\n\n    t_start = time.monotonic()\n    domains = {m.domain for m in mutants}\n    baseline = {}\n    with tempfile.TemporaryDirectory(prefix="gs_mut100_baseline_") as td:\n        iso = _make_isolated_root(\n            Path(td),\n{"std", "scripts", "ci", "integration", "src", "tools", "examples"},\n            [\n                "std/frame_abi_contract_core.gs",\n                "integration/e2e-contracts/office_exact_contract.gs",\n                "integration/e2e-contracts/office_2048_contract.gs",\n                "ci/mandatory-checks.json",\n                "scripts/verify-mandatory-catalog.py",\n                "scripts/test-std-office-exact-contract.py",\n                "scripts/test-office-2048-e2e.py",\n                "integration/e2e-contracts/greenchat_e2e_contract.gs",\n                "integration/e2e-contracts/slteshka_e2e_contract.gs",\n                "std/proof_receipt.gs",\n                "scripts/test-greenchat-e2e.py",\n                "scripts/test-slteshka-e2e.py",\n                "scripts/test-phase4-prc1-replay.py",\n                "scripts/gs-symbol-store.py",\n                "scripts/gs-local-activate.py",\n                "integration/e2e-triad/frame_abi_triad_verifier.gs",\n                "scripts/verify-e2e-triad.py",\n                "scripts/gs-symbol-store.py",\n                "integration/pkg-cli-gs/gs_pkg_cli.gs",\n                "scripts/test-pkg-cli-contracts.py",\n                "scripts/gs-run.sh",\n                "scripts/test-gs-run-tcfp-cache.py",\n                "integration/slteshka/slteshka_security_engine_v102.gs",\n                "scripts/pure-gs/gs_test_slteshka_sec_guard.gs",\n                "std/session_loop.gs",\n                "examples/universal-game-exam/game_session.gs",\n                "src/selfhost/record-emitter.gs",\n                "scripts/verify-ternary-and-chain.py",\n                "tools/gs-symbol-store/gs_symstore_engine.gs",\n                "scripts/gs_mini_lower.py",\n                "scripts/gs-target-emit.py",\n                "scripts/test-multiarch-gs-lower.py",\n                "ci/platform-capabilities.json",\n                "scripts/frame_session_pool.py",\n            ],\n        )\n        for dom, cid in [\n            ("office_exact", "test-std-office-exact-contract"),\n            ("office_2048", "test-office-2048-e2e"),\n            ("catalog", "mandatory-catalog-selftest"),\n            ("greenchat_e2e", "test-greenchat-e2e"),\n            ("slteshka_e2e", "test-slteshka-e2e"),\n            ("proof_receipt", "test-phase4-prc1-replay"),\n            ("local_activate", "local-activation-selftest"),\n            ("triad_verifier", "verify-e2e-triad"),\n            ("symstore", "gs-symbol-store-selftest"),\n            ("pkg_cli", "test-pkg-cli-contracts"),\n            ("gs_run_tcfp", "test-gs-run-tcfp-cache"),\n            ("slteshka_sec_guard", "test-slteshka-sec-guard"),\n            ("session_loop", "verify-session-loop-mut"),\n            ("record_emitter", "verify-rs-hop256-mut"),\n            ("symstore_incr", "verify-symstore-incr-mut"),\n            ("gs_mini_lower", "test-multiarch-gs-lower"),\n            ("frame_session_pool", "verify-frame-session-pool-mut"),\n        ]:\n            if dom in domains:\n                p = _run_check(iso, cid)\n                baseline[cid] = p.returncode\n                if p.returncode != 0:\n                    sys.stderr.write(f"BASELINE_FAIL {cid} rc={p.returncode}\\n{p.stdout}\\n{p.stderr}\\n")\n                    return 2\n\n    if args.jobs <= 1:\n        results = [_run_single_mutant(m) for m in mutants]\n    else:\n        with ThreadPoolExecutor(max_workers=args.jobs) as ex:\n            results = list(ex.map(_run_single_mutant, mutants))\n    for res in results:\n        print(f"[{res[\'status\']:8s}] {res[\'id\']} ({res[\'domain\']:14s} | {res[\'category\']:24s}) rc={res.get(\'rc\', -1)} {res[\'elapsed_ms\']:7.1f}ms  {res[\'reason\']}")\n\n    killed = sum(1 for r in results if r["status"] == "KILLED")\n    survived = [r for r in results if r["status"] == "SURVIVED"]\n    errors = [r for r in results if r["status"] == "ERROR"]\n    total = len(results)\n    total_ms = round((time.monotonic() - t_start) * 1000, 1)\n\n    summary = {\n        "schema": "gs-cross-module-mutations/v1",\n        "git_ref": GIT_REF,\n        "total": total,\n        "killed": killed,\n        "survived": len(survived),\n        "errors": len(errors),\n        "kill_rate_pct": round(100.0 * killed / total, 2) if total else 0.0,\n        "total_elapsed_ms": total_ms,\n        "baseline": baseline,\n        "results": results,\n    }\n\n    if args.json_out:\n        Path(args.json_out).write_text(json.dumps(summary, indent=2) + "\\n", encoding="utf-8")\n\n    print(f"\\nMUTATION_TESTING_SUMMARY killed={killed}/{total} survived={len(survived)} errors={len(errors)} kill_rate={summary[\'kill_rate_pct\']}% elapsed_ms={total_ms}")\n    return 0 if (killed == total and not survived and not errors) else 1\n\n\n# --- merged scripts/test-phase4-mutation-runner.py (--selftest-phase4-mutation-runner) ---\nif \'--selftest-phase4-mutation-runner\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-phase4-mutation-runner\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-cross-module-mutations.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Phase 4 deterministic mutation runner for std/proof_receipt.gs.\\n\\nGenerates exactly 100 deterministic single-site mutants of std/proof_receipt.gs\\ninside a temporary /tmp/gs_p4_mut_<pid>/ directory (always deleted in finally:),\\ncompiles each mutant with selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile,\\nruns it under an empty environment (`env={}`), and asserts:\\n  - Baseline is deterministic (DET=true), zero-libc (INTERP=0 DYN_SEC=0 NEEDED=0),\\n    and passes all positive + fail-closed negative PRC1 receipt checks.\\n  - Strict mutation catch threshold: total >= 100 and caught * 100 > total * 95.\\n  - Zero .elf files are written into the repository.\\n"""\\n\\nimport hashlib\\nimport json\\nimport os\\nimport re\\nimport shutil\\nimport struct\\nimport subprocess\\nimport sys\\n\\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\\nDRIVER = next(\\n    (\\n        c for c in (\\n            os.path.join(REPO, ".gs-cache", "cas", "gs_driver_p3.elf"),\\n            os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),\\n        )\\n        if os.path.isfile(c) and os.access(c, os.X_OK)\\n    ),\\n    os.path.join(REPO, "scripts", "gs-selfhost-compile.sh"),\\n)\\nTARGET_REL = "std/proof_receipt.gs"\\nTARGET_PATH = os.path.join(REPO, TARGET_REL)\\n\\nHARNESS_GS = """\\nfn chk_consts() -> int =\\n  prc_magic() != 1347568433 ? 101 :\\n  prc_version() != 1 ? 102 :\\n  prc_header_words() != 8 ? 103 :\\n  prc_min_mutations() != 100 ? 104 :\\n  prc_min_catch_pct_floor() != 95 ? 105 :\\n  prc_ok() != 0 ? 106 :\\n  prc_err_bad_magic() != 1 ? 107 :\\n  prc_err_bad_version() != 2 ? 108 :\\n  prc_err_law_code() != 3 ? 109 :\\n  prc_err_machine_code() != 4 ? 110 :\\n  prc_err_effect_mask() != 5 ? 111 :\\n  prc_err_mutation_pct() != 6 ? 112 :\\n  prc_err_witness_tag() != 7 ? 113 :\\n  prc_err_sig_tag() != 8 ? 114 :\\n  0;\\n\\nfn chk_bounds() -> int =\\n  prc_law_code_valid(0) != 0 ? 120 :\\n  prc_law_code_valid(1) != 1 ? 121 :\\n  prc_law_code_valid(999) != 1 ? 122 :\\n  prc_law_code_valid(1000) != 0 ? 123 :\\n  prc_law_code_valid(0 - 1) != 0 ? 124 :\\n  prc_machine_code_valid(0) != 0 ? 125 :\\n  prc_machine_code_valid(1) != 1 ? 126 :\\n  prc_machine_code_valid(999) != 1 ? 127 :\\n  prc_machine_code_valid(1000) != 0 ? 128 :\\n  prc_machine_code_valid(0 - 5) != 0 ? 129 :\\n  0;\\n\\nfn chk_mask() -> int =\\n  prc_effect_mask_valid(7, 5) != 1 ? 130 :\\n  prc_effect_mask_valid(7, 0) != 1 ? 131 :\\n  prc_effect_mask_valid(7, 7) != 1 ? 132 :\\n  prc_effect_mask_valid(7, 8) != 0 ? 133 :\\n  prc_effect_mask_valid(5, 3) != 0 ? 134 :\\n  prc_effect_mask_valid(0 - 1, 0) != 0 ? 135 :\\n  prc_effect_mask_valid(7, 0 - 1) != 0 ? 136 :\\n  prc_effect_mask_valid(0, 0) != 1 ? 137 :\\n  0;\\n\\nfn chk_mut() -> int =\\n  prc_mutation_ok(95, 100) != 0 ? 140 :\\n  prc_mutation_ok(96, 100) != 1 ? 141 :\\n  prc_mutation_ok(100, 100) != 1 ? 142 :\\n  prc_mutation_ok(99, 99) != 0 ? 143 :\\n  prc_mutation_ok(101, 100) != 0 ? 144 :\\n  prc_mutation_ok(0 - 1, 100) != 0 ? 145 :\\n  prc_mutation_ok(190, 200) != 0 ? 146 :\\n  prc_mutation_ok(191, 200) != 1 ? 147 :\\n  prc_mutation_ok(0, 97088126703734483) != 1 ? 148 :\\n  0;\\n\\nfn chk_tags() -> int =\\n  let t0 = prc_compute_tag(10, 20, 3, 98, 100) in\\n  let t1 = prc_compute_tag(11, 20, 3, 98, 100) in\\n  let t2 = prc_compute_tag(10, 21, 3, 98, 100) in\\n  let t3 = prc_compute_tag(10, 20, 2, 98, 100) in\\n  let t4 = prc_compute_tag(10, 20, 3, 99, 100) in\\n  let t5 = prc_compute_tag(10, 20, 3, 98, 101) in\\n  t0 <= 0 ? 150 :\\n  t0 != prc_compute_tag(10, 20, 3, 98, 100) ? 151 :\\n  t0 == t1 ? 152 :\\n  t0 == t2 ? 153 :\\n  t0 == t3 ? 154 :\\n  t0 == t4 ? 155 :\\n  t0 == t5 ? 156 :\\n  prc_mix_step(1347568433, 42) <= 0 ? 157 :\\n  prc_mix_step(1347568433, 42) != 209691521 ? 158 :\\n  prc_witness_valid(0, 0) != 0 ? 160 :\\n  prc_witness_valid(t0, t0) != 1 ? 161 :\\n  prc_witness_valid(t0, t1) != 0 ? 162 :\\n  prc_sig_valid(0, 0) != 0 ? 163 :\\n  prc_sig_valid(777, 777) != 1 ? 164 :\\n  prc_sig_valid(777, 778) != 0 ? 165 :\\n  0;\\n\\nfn chk_verify() -> int =\\n  let m = prc_magic() in\\n  let v = prc_version() in\\n  prc_verify_header(m, v, 10, 20, 7, 3) != 0 ? 170 :\\n  prc_verify_header(0, v, 10, 20, 7, 3) != 1 ? 171 :\\n  prc_verify_header(m, 2, 10, 20, 7, 3) != 2 ? 172 :\\n  prc_verify_header(m, v, 0, 20, 7, 3) != 3 ? 173 :\\n  prc_verify_header(m, v, 10, 1000, 7, 3) != 4 ? 174 :\\n  prc_verify_header(m, v, 10, 20, 7, 8) != 5 ? 175 :\\n  prc_verify_proof(98, 100, 1, 1) != 0 ? 180 :\\n  prc_verify_proof(95, 100, 1, 1) != 6 ? 181 :\\n  prc_verify_proof(98, 100, 0, 1) != 7 ? 182 :\\n  prc_verify_proof(98, 100, 1, 0) != 8 ? 183 :\\n  prc_verify_all(0, 0) != 0 ? 190 :\\n  prc_verify_all(3, 8) != 3 ? 191 :\\n  prc_verify_all(0, 6) != 6 ? 192 :\\n  prc_verify_all(5, 0) != 5 ? 193 :\\n  0;\\n\\nfn main(x:int) -> int =\\n  let r1 = chk_consts() in\\n  r1 != 0 ? r1 :\\n  let r2 = chk_bounds() in\\n  r2 != 0 ? r2 :\\n  let r3 = chk_mask() in\\n  r3 != 0 ? r3 :\\n  let r4 = chk_mut() in\\n  r4 != 0 ? r4 :\\n  let r5 = chk_tags() in\\n  r5 != 0 ? r5 :\\n  chk_verify();\\n"""\\n\\n\\ndef inspect_elf_static(elf_path):\\n    with open(elf_path, "rb") as f:\\n        data = f.read()\\n    if data[:4] != b"\\\\x7fELF" or data[4] != 2:\\n        raise AssertionError(f"Not an ELF64 binary: {elf_path}")\\n    e_phoff = struct.unpack_from("<Q", data, 32)[0]\\n    e_shoff = struct.unpack_from("<Q", data, 40)[0]\\n    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)\\n    PT_INTERP, PT_DYNAMIC, SHT_DYNAMIC, DT_NEEDED = 3, 2, 6, 1\\n    interp = dyn_ph = dyn_sec = needed = 0\\n    for i in range(e_phnum):\\n        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]\\n        if p_type == PT_INTERP:\\n            interp += 1\\n        elif p_type == PT_DYNAMIC:\\n            dyn_ph += 1\\n    for i in range(e_shnum):\\n        off = e_shoff + i * e_shentsize\\n        if struct.unpack_from("<I", data, off + 4)[0] == SHT_DYNAMIC:\\n            dyn_sec += 1\\n            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]\\n            sh_size = struct.unpack_from("<Q", data, off + 32)[0]\\n            for d_off in range(sh_offset, sh_offset + sh_size, 16):\\n                d_tag = struct.unpack_from("<q", data, d_off)[0]\\n                if d_tag == DT_NEEDED:\\n                    needed += 1\\n                elif d_tag == 0:\\n                    break\\n    return interp, max(dyn_sec, dyn_ph), needed\\n\\n\\ndef det_compile(src_path, out_path):\\n    if DRIVER.endswith(".sh"):\\n        cmd = [\\n            "bash",\\n            DRIVER,\\n            src_path,\\n            out_path,\\n            "--no-isolate",\\n            "--regions",\\n            "0",\\n            "--scalars",\\n            "0",\\n        ]\\n    else:\\n        cmd = [\\n            DRIVER,\\n            "--det-compile",\\n            src_path,\\n            out_path,\\n            "--no-isolate",\\n            "--regions",\\n            "0",\\n            "--scalars",\\n            "0",\\n        ]\\n    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)\\n    if r.returncode != 0:\\n        return False, 0, "", (r.stdout + r.stderr).strip()\\n    with open(out_path, "rb") as f:\\n        b = f.read()\\n    return True, len(b), hashlib.sha256(b).hexdigest(), ""\\n\\n\\ndef run_elf(elf_path, arg=0):\\n    r = subprocess.run(\\n        [elf_path],\\n        input=struct.pack("<q", arg),\\n        env={},\\n        capture_output=True,\\n        timeout=10,\\n    )\\n    if r.returncode != 0 or len(r.stdout) != 8:\\n        return False, None\\n    return True, struct.unpack("<q", r.stdout)[0]\\n\\n\\ndef strip_comment(line):\\n    idx = line.find("//")\\n    return line if idx == -1 else line[:idx]\\n\\n\\ndef generate_mutants(src_text, target_count=100):\\n    """Deterministically generate exactly `target_count` single-site mutants."""\\n    lines = src_text.splitlines(keepends=True)\\n    # Build (line_idx, start, end, orig, repl, category)\\n    candidates = []\\n\\n    rel_ops = [\\n        ("<=", "<"),\\n        (">=", ">"),\\n        ("<=", "=="),\\n        (">=", "=="),\\n        ("==", "!="),\\n        ("!=", "=="),\\n        ("<", "<="),\\n        (">", ">="),\\n    ]\\n    bool_ops = [\\n        ("&&", "||"),\\n        ("||", "&&"),\\n    ]\\n    arith_bit_ops = [\\n        (" & ", " | "),\\n        (" ^ ", " | "),\\n        (" * ", " + "),\\n        (" ^ ", " & "),\\n    ]\\n\\n    for i, line in enumerate(lines):\\n        code = strip_comment(line)\\n        if not code.strip():\\n            continue\\n        # 1. Relational boundary flips\\n        for op, repl in rel_ops:\\n            if op in ("<", ">"):\\n                # avoid matching <=, >=, ->\\n                pat = re.compile(rf"(?<![<>=\\\\-]){re.escape(op)}(?![=>])")\\n            else:\\n                pat = re.compile(re.escape(op))\\n            for m in pat.finditer(code):\\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "rel_flip"))\\n        # 2. Boolean operator swaps\\n        for op, repl in bool_ops:\\n            for m in re.finditer(re.escape(op), code):\\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "bool_swap"))\\n        # 3. Arithmetic / bitwise swaps\\n        for op, repl in arith_bit_ops:\\n            for m in re.finditer(re.escape(op), code):\\n                candidates.append((i, m.start(), m.end(), m.group(0), repl, "arith_bit_swap"))\\n        # 4. Constant off-by-one / zero perturbations (skip type annotations)\\n        if "->" not in code or "=" in code:\\n            rhs_start = code.find("=") + 1 if "=" in code else 0\\n            for m in re.finditer(r"(?<![A-Za-z0-9_])(\\\\d+)(?![A-Za-z0-9_])", code[rhs_start:]):\\n                s = rhs_start + m.start()\\n                e = rhs_start + m.end()\\n                val = int(m.group(1))\\n                repls = [str(val + 1)]\\n                if val > 0:\\n                    repls.append(str(val - 1))\\n                if val != 0:\\n                    repls.append("0")\\n                for rv in repls:\\n                    if rv != m.group(1):\\n                        candidates.append((i, s, e, m.group(1), rv, "const_obo"))\\n\\n    # Deduplicate by resulting mutant text and select deterministically\\n    seen_texts = {src_text}\\n    mutants = []\\n    # Interleave categories so all operator classes are represented cleanly\\n    by_cat = {}\\n    for cand in candidates:\\n        by_cat.setdefault(cand[5], []).append(cand)\\n    order = ["rel_flip", "const_obo", "bool_swap", "arith_bit_swap"]\\n    idx_map = {k: 0 for k in order}\\n\\n    while len(mutants) < target_count:\\n        progressed = False\\n        for cat in order:\\n            items = by_cat.get(cat, [])\\n            while idx_map[cat] < len(items):\\n                i, s, e, orig, repl, c = items[idx_map[cat]]\\n                idx_map[cat] += 1\\n                new_line = lines[i][:s] + repl + lines[i][e:]\\n                new_lines = lines[:]\\n                new_lines[i] = new_line\\n                mut_text = "".join(new_lines)\\n                if mut_text not in seen_texts:\\n                    seen_texts.add(mut_text)\\n                    mutants.append((len(mutants) + 1, c, i + 1, orig, repl, mut_text))\\n                    progressed = True\\n                    break\\n            if len(mutants) >= target_count:\\n                break\\n        if not progressed:\\n            break\\n    return mutants\\n\\n\\ndef main():\\n    if not os.path.isfile(DRIVER):\\n        raise RuntimeError(f"Missing compiler driver: {DRIVER}")\\n    if not os.path.isfile(TARGET_PATH):\\n        raise RuntimeError(f"Missing target module: {TARGET_PATH}")\\n\\n    with open(TARGET_PATH, "r", encoding="utf-8") as f:\\n        src_text = f.read()\\n\\n    tmp_dir = f"/tmp/gs_p4_mut_{os.getpid()}"\\n    os.makedirs(tmp_dir, exist_ok=True)\\n    try:\\n        base_gs = os.path.join(tmp_dir, "baseline.gs")\\n        base_elf1 = os.path.join(tmp_dir, "baseline_1.elf")\\n        base_elf2 = os.path.join(tmp_dir, "baseline_2.elf")\\n        with open(base_gs, "w", encoding="utf-8") as f:\\n            f.write(src_text + "\\\\n" + HARNESS_GS)\\n\\n        ok1, sz1, sha1, err1 = det_compile(base_gs, base_elf1)\\n        if not ok1:\\n            raise RuntimeError(f"Baseline compile 1 failed: {err1}")\\n        ok2, sz2, sha2, err2 = det_compile(base_gs, base_elf2)\\n        if not ok2:\\n            raise RuntimeError(f"Baseline compile 2 failed: {err2}")\\n        if sz1 != sz2 or sha1 != sha2:\\n            raise RuntimeError(f"Baseline non-deterministic: {sha1} != {sha2}")\\n\\n        interp, dyn_sec, needed = inspect_elf_static(base_elf1)\\n        if interp != 0 or dyn_sec != 0 or needed != 0:\\n            raise RuntimeError(\\n                f"Baseline not zero-libc: INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}"\\n            )\\n\\n        run_ok, val = run_elf(base_elf1, 0)\\n        if not run_ok or val != 0:\\n            raise RuntimeError(f"Baseline test failed: run_ok={run_ok} val={val}")\\n\\n        mutants = generate_mutants(src_text, target_count=100)\\n        total = len(mutants)\\n        if total < 100:\\n            raise RuntimeError(f"Expected >= 100 deterministic mutants, generated {total}")\\n\\n        caught = 0\\n        caught_compile = 0\\n        caught_runtime = 0\\n        survived = []\\n        by_cat = {}\\n\\n        for mid, cat, lineno, orig, repl, mut_text in mutants:\\n            by_cat.setdefault(cat, {"total": 0, "caught": 0})\\n            by_cat[cat]["total"] += 1\\n            m_gs = os.path.join(tmp_dir, f"mut_{mid:03d}.gs")\\n            m_elf = os.path.join(tmp_dir, f"mut_{mid:03d}.elf")\\n            try:\\n                with open(m_gs, "w", encoding="utf-8") as f:\\n                    f.write(mut_text + "\\\\n" + HARNESS_GS)\\n                c_ok, _, _, _ = det_compile(m_gs, m_elf)\\n                if not c_ok:\\n                    caught += 1\\n                    caught_compile += 1\\n                    by_cat[cat]["caught"] += 1\\n                else:\\n                    r_ok, m_val = run_elf(m_elf, 0)\\n                    if not r_ok or m_val != 0:\\n                        caught += 1\\n                        caught_runtime += 1\\n                        by_cat[cat]["caught"] += 1\\n                    else:\\n                        survived.append(\\n                            {"id": mid, "cat": cat, "line": lineno, "orig": orig, "repl": repl}\\n                        )\\n            finally:\\n                for p in (m_gs, m_elf):\\n                    if os.path.exists(p):\\n                        os.remove(p)\\n\\n        strict_ok = (total >= 100) and (caught * 100 > total * 95)\\n        summary = {\\n            "target": TARGET_REL,\\n            "baseline_bytes": sz1,\\n            "baseline_sha256": sha1,\\n            "det": True,\\n            "interp": interp,\\n            "dyn_sec": dyn_sec,\\n            "needed": needed,\\n            "total": total,\\n            "caught": caught,\\n            "caught_compile": caught_compile,\\n            "caught_runtime": caught_runtime,\\n            "survived_count": len(survived),\\n            "survived": survived,\\n            "catch_pct": round(caught * 100.0 / total, 2),\\n            "strict_gt_95_ok": strict_ok,\\n            "by_operator": by_cat,\\n            "prc_receipt_rc": 0 if strict_ok else 6,\\n        }\\n        print(json.dumps(summary, indent=2, sort_keys=True))\\n        if not strict_ok:\\n            sys.exit(1)\\n    finally:\\n        shutil.rmtree(tmp_dir, ignore_errors=True)\\n\\n\\nif __name__ == "__main__":\\n    main()\\n\', \'scripts/test-phase4-mutation-runner.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n', 'scripts/test-cross-module-mutations.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)





if __name__ == "__main__":
    main()
