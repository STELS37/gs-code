#!/usr/bin/env python3
"""Unified GS continuous-evolution engine (`gs evolve <app>`).

Pipeline:
  1. resolve/build artifact (or reuse prebuilt zero-libc ELF64)
  2. independent behavioural exam (old + new scenarios) before switching
  3. optional copy-on-write state migration
  4. atomic POSIX symlink CAS switch via scripts/gs-local-activate.py
  5. append-only SHA-256 hash-chained receipts.jsonl (with fsync + flock)
  6. automatic rollback on confirm failure + explicit `rollback` + `verify-chain`

Reuses scripts/gs-local-activate.py without duplicating activation/rollback logic.
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
ACTIVATE_MOD_PATH = REPO_ROOT / "scripts" / "gs-local-activate.py"


def _load_activate():
    spec = importlib.util.spec_from_file_location("gs_local_activate", ACTIVATE_MOD_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"cannot load {ACTIVATE_MOD_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def sha256_file(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def canonical_hash(record: dict[str, Any]) -> str:
    payload = {k: v for k, v in record.items() if k != "receipt_hash"}
    raw = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def append_receipt_chain(state_dir: Path, entry: dict[str, Any]) -> dict[str, Any]:
    state_dir.mkdir(parents=True, exist_ok=True)
    chain_path = state_dir / "receipts.jsonl"
    lock_path = state_dir / ".receipts.lock"
    with open(lock_path, "a+") as lk:
        fcntl.flock(lk.fileno(), fcntl.LOCK_EX)
        try:
            prev_hash = "0" * 64
            seq = 1
            if chain_path.is_file():
                lines = [ln for ln in chain_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
                if lines:
                    last = json.loads(lines[-1])
                    prev_hash = str(last["receipt_hash"])
                    seq = int(last["seq"]) + 1
            rec = dict(entry)
            rec["seq"] = seq
            rec["ts"] = int(time.time())
            rec["prev_receipt_hash"] = prev_hash
            rec["receipt_hash"] = canonical_hash(rec)
            with open(chain_path, "a", encoding="utf-8") as cf:
                cf.write(json.dumps(rec, sort_keys=True, separators=(",", ":")) + "\n")
                cf.flush()
                os.fsync(cf.fileno())
            return rec
        finally:
            fcntl.flock(lk.fileno(), fcntl.LOCK_UN)


def verify_receipt_chain(state_dir: Path) -> tuple[bool, int, str]:
    chain_path = state_dir / "receipts.jsonl"
    if not chain_path.is_file():
        return False, 0, "receipts.jsonl missing"
    lines = [ln for ln in chain_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    if not lines:
        return False, 0, "receipts.jsonl empty"
    expected_prev = "0" * 64
    for idx, ln in enumerate(lines, start=1):
        try:
            rec = json.loads(ln)
        except json.JSONDecodeError as exc:
            return False, idx - 1, f"invalid json at line {idx}: {exc}"
        if int(rec.get("seq", -1)) != idx:
            return False, idx - 1, f"seq mismatch at line {idx}: got {rec.get('seq')}"
        if rec.get("prev_receipt_hash") != expected_prev:
            return False, idx - 1, f"prev_receipt_hash mismatch at line {idx}"
        actual = canonical_hash(rec)
        if rec.get("receipt_hash") != actual:
            return False, idx - 1, f"receipt_hash mismatch at line {idx}"
        expected_prev = actual
    return True, len(lines), "OK"


def _run_step(cmd: list[str] | None, label: str, active: str = "", version: str = "") -> dict[str, Any]:
    if not cmd:
        return {"ok": True, "skipped": True, "label": label}
    resolved = [t.replace("{ACTIVE}", active).replace("{VERSION}", version) for t in cmd]
    t0 = time.perf_counter()
    proc = subprocess.run(resolved, capture_output=True, text=True)
    dt_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return {
        "ok": proc.returncode == 0,
        "skipped": False,
        "label": label,
        "returncode": proc.returncode,
        "duration_ms": dt_ms,
        "stdout": proc.stdout.strip()[:512],
        "stderr": proc.stderr.strip()[:512],
    }


def _find_existing_receipt(state_dir: Path, idempotency_key: str) -> dict[str, Any] | None:
    chain_path = state_dir / "receipts.jsonl"
    if not chain_path.is_file():
        return None
    for ln in chain_path.read_text(encoding="utf-8").splitlines():
        if not ln.strip():
            continue
        rec = json.loads(ln)
        if rec.get("idempotency_key") == idempotency_key:
            return rec
    return None


def cmd_evolve(args: argparse.Namespace) -> int:
    state_dir = Path(args.state_dir)
    state_dir.mkdir(parents=True, exist_ok=True)

    existing = _find_existing_receipt(state_dir, args.idempotency_key)
    if existing is not None:
        out = dict(existing)
        out["idempotent_replay"] = True
        print(json.dumps(out, indent=2, sort_keys=True))
        return 0 if existing.get("activate_state") == "Confirmed" else 1

    passport_meta: dict[str, Any] = {}
    if getattr(args, "from_passport", False):
        try:
            rec_p = load_passport(args.app, getattr(args, "passport", None))
            passport_meta = validate_passport(
                rec_p,
                target=getattr(args, "target", None),
                required_caps=getattr(args, "require_cap", None),
                allow_emit_only=getattr(args, "allow_emit_only", False),
            )
        except (ValueError, json.JSONDecodeError) as exc:
            print(json.dumps({"ok": False, "stage_failed": "passport", "error": str(exc)}, sort_keys=True), file=sys.stderr)
            return 2
        if args.source == "local" and passport_meta.get("source"):
            args.source = str(passport_meta["source"])
        if not args.exam_cmd and passport_meta.get("exam", {}).get("cmd"):
            args.exam_cmd = list(passport_meta["exam"]["cmd"])

    # Stage 1: build or resolve artifact
    build_res = _run_step(args.build_cmd, "build", version=args.version)
    if not build_res["ok"]:
        rec = append_receipt_chain(state_dir, {
            "app": args.app,
            "action": "evolve_rejected",
            "idempotency_key": args.idempotency_key,
            "version": args.version,
            "stage_failed": "build",
            "activate_state": "BuildFailed",
        })
        print(json.dumps({"receipt": rec, "build": build_res}, indent=2, sort_keys=True))
        return 1

    artifact_path = Path(args.artifact)
    if not artifact_path.is_file():
        print(json.dumps({"error": f"artifact missing: {artifact_path}"}), file=sys.stderr)
        return 2
    art_sha = sha256_file(artifact_path)

    # Stage 2: independent behavioural exam (pre-switch)
    exam_res = _run_step(args.exam_cmd, "exam", active=str(artifact_path), version=args.version)
    if not exam_res["ok"]:
        rec = append_receipt_chain(state_dir, {
            "app": args.app,
            "action": "evolve_rejected",
            "idempotency_key": args.idempotency_key,
            "version": args.version,
            "artifact_sha256": art_sha,
            "stage_failed": "exam",
            "exam_ok": False,
            "activate_state": "ExamFailed",
        })
        print(json.dumps({"receipt": rec, "exam": exam_res}, indent=2, sort_keys=True))
        return 1

    # Stage 3: copy-on-write state migration (pre-switch)
    mig_res = _run_step(args.migrate_cmd, "migrate", active=str(artifact_path), version=args.version)
    if not mig_res["ok"]:
        rec = append_receipt_chain(state_dir, {
            "app": args.app,
            "action": "evolve_rejected",
            "idempotency_key": args.idempotency_key,
            "version": args.version,
            "artifact_sha256": art_sha,
            "exam_ok": True,
            "migrate_ok": False,
            "stage_failed": "migrate",
            "activate_state": "MigrateFailed",
        })
        print(json.dumps({"receipt": rec, "migrate": mig_res}, indent=2, sort_keys=True))
        return 1

    # Stage 4: atomic CAS symlink switch + independent confirm + auto-rollback
    act_mod = _load_activate()
    confirm_cmd = args.confirm_cmd if args.confirm_cmd else [sys.executable, "-c", "pass"]
    act_receipt = act_mod.activate(
        str(state_dir),
        args.app,
        str(artifact_path),
        args.version,
        args.source,
        args.proof,
        args.idempotency_key,
        confirm_cmd,
        link_path=args.link_path,
    )
    ok = act_receipt.get("state") == "Confirmed"
    chain_rec = append_receipt_chain(state_dir, {
        "app": args.app,
        "action": "evolve" if ok else "evolve_rolled_back",
        "idempotency_key": args.idempotency_key,
        "version": args.version,
        "prev_version": act_receipt.get("prev_version", "none"),
        "artifact_sha256": art_sha,
        "exam_ok": True,
        "migrate_ok": True,
        "activate_state": act_receipt.get("state"),
        "active_target": act_receipt.get("active_target"),
        "prev_target": act_receipt.get("prev_target"),
        **({
            "passport_schema": passport_meta["schema"],
            "state_schema_version": passport_meta["state_schema"]["version"],
            "migration_policy": passport_meta["migration"]["policy"],
            "target": passport_meta["target"],
        } if passport_meta else {}),
    })
    print(json.dumps({"receipt": chain_rec, "activation": act_receipt, "exam": exam_res, "migrate": mig_res}, indent=2, sort_keys=True))
    return 0 if ok else 1


def cmd_rollback(args: argparse.Namespace) -> int:
    state_dir = Path(args.state_dir)
    act_mod = _load_activate()
    confirm_cmd = args.confirm_cmd if args.confirm_cmd else [sys.executable, "-c", "pass"]
    rb_receipt = act_mod.rollback(
        str(state_dir),
        args.app,
        args.rollback_of,
        args.idempotency_key,
        confirm_cmd,
        link_path=args.link_path,
        source_ref=args.source,
        proof_digest=args.proof,
    )
    ok = rb_receipt.get("state") == "RolledBackConfirmed"
    chain_rec = append_receipt_chain(state_dir, {
        "app": args.app,
        "action": "rollback",
        "idempotency_key": args.idempotency_key,
        "rollback_of": args.rollback_of,
        "version": rb_receipt.get("version"),
        "prev_version": rb_receipt.get("prev_version"),
        "activate_state": rb_receipt.get("state"),
    })
    print(json.dumps({"receipt": chain_rec, "rollback": rb_receipt}, indent=2, sort_keys=True))
    return 0 if ok else 1


PASSPORT_DEFAULT = REPO_ROOT / "gs.projects.jsonl"
PASSPORT_REQUIRED_KEYS = ("state_schema", "migration", "exam", "targets")


def load_passport(app_id: str, passport_path: str | Path | None = None) -> dict[str, Any]:
    path = Path(passport_path) if passport_path else PASSPORT_DEFAULT
    if not path.is_file():
        raise ValueError(f"passport file missing: {path}")
    matches = []
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        rec = json.loads(line)
        if rec.get("id") == app_id:
            matches.append(rec)
    if not matches:
        raise ValueError(f"app '{app_id}' not found in passport {path}")
    if len(matches) > 1:
        raise ValueError(f"duplicate passport entries for '{app_id}' in {path}")
    rec = matches[0]
    if rec.get("schema") != "gs-project-passport/v1":
        raise ValueError(f"incompatible passport schema for '{app_id}': {rec.get('schema')!r}")
    missing = [k for k in PASSPORT_REQUIRED_KEYS if not rec.get(k)]
    if missing:
        raise ValueError(f"passport '{app_id}' missing required fields: {missing}")
    return rec


def validate_passport(
    rec: dict[str, Any],
    target: str | None = None,
    required_caps: list[str] | None = None,
    allow_emit_only: bool = False,
) -> dict[str, Any]:
    app_id = rec.get("id")
    targets = rec.get("targets") or {}
    if not isinstance(targets, dict) or not targets:
        raise ValueError(f"passport '{app_id}' has empty/invalid targets")
    selected_target = target or "x86_64-linux-elf64"
    status = targets.get(selected_target)
    if status is None:
        raise ValueError(f"unsupported target '{selected_target}' for '{app_id}'; available={sorted(targets.keys())}")
    if status != "verified" and not (allow_emit_only and status == "emit_only"):
        raise ValueError(f"target '{selected_target}' for '{app_id}' has status '{status}' (requires 'verified')")
    caps = set(rec.get("capabilities") or [])
    for cap in (required_caps or []):
        if cap not in caps:
            raise ValueError(f"capability '{cap}' not declared in passport for '{app_id}'; declared={sorted(caps)}")
    exam = rec.get("exam") or {}
    if not isinstance(exam, dict) or not exam.get("cmd"):
        raise ValueError(f"passport '{app_id}' exam missing 'cmd'")
    st_schema = rec.get("state_schema") or {}
    if not isinstance(st_schema, dict) or not st_schema.get("version"):
        raise ValueError(f"passport '{app_id}' state_schema missing 'version'")
    mig = rec.get("migration") or {}
    if not isinstance(mig, dict) or not mig.get("policy"):
        raise ValueError(f"passport '{app_id}' migration missing 'policy'")
    return {
        "id": app_id,
        "schema": rec["schema"],
        "version": rec.get("version"),
        "source": rec.get("source"),
        "target": selected_target,
        "target_status": status,
        "capabilities": sorted(caps),
        "state_schema": st_schema,
        "migration": mig,
        "exam": exam,
    }


def cmd_inspect_passport(args: argparse.Namespace) -> int:
    try:
        rec = load_passport(args.app, args.passport)
        info = validate_passport(rec, target=args.target, required_caps=args.require_cap, allow_emit_only=args.allow_emit_only)
    except (ValueError, json.JSONDecodeError) as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, sort_keys=True), file=sys.stderr)
        return 2
    print(json.dumps({"ok": True, "passport": info}, indent=2, sort_keys=True))
    return 0

def cmd_verify_chain(args: argparse.Namespace) -> int:
    ok, count, msg = verify_receipt_chain(Path(args.state_dir))
    print(json.dumps({"ok": ok, "entries": count, "message": msg}, sort_keys=True))
    return 0 if ok else 2


def main() -> int:
    ap = argparse.ArgumentParser(description="Unified GS continuous evolution engine.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    pe = sub.add_parser("evolve")
    pe.add_argument("--app", required=True)
    pe.add_argument("--state-dir", required=True)
    pe.add_argument("--link-path", required=True)
    pe.add_argument("--artifact", required=True)
    pe.add_argument("--version", required=True)
    pe.add_argument("--idempotency-key", required=True)
    pe.add_argument("--source", default="local")
    pe.add_argument("--proof", default="exam-verified")
    pe.add_argument("--build-cmd", action="append", default=None, help="Token (repeatable) for build step")
    pe.add_argument("--exam-cmd", action="append", default=None, help="Token (repeatable) for behavioural exam")
    pe.add_argument("--migrate-cmd", action="append", default=None, help="Token (repeatable) for state migration")
    pe.add_argument("--confirm-cmd", action="append", default=None, help="Token (repeatable) for post-switch confirm")
    pe.add_argument("--from-passport", action="store_true", help="Load & validate state_schema/migration/exam/targets from gs.projects.jsonl")
    pe.add_argument("--passport", default=None, help="Path to gs.projects.jsonl")
    pe.add_argument("--target", default=None, help="Target triple to validate against passport targets")
    pe.add_argument("--require-cap", action="append", default=None, help="Required capability (repeatable) checked against passport")
    pe.add_argument("--allow-emit-only", action="store_true", help="Allow emit_only target status")

    pr = sub.add_parser("rollback")
    pr.add_argument("--app", required=True)
    pr.add_argument("--state-dir", required=True)
    pr.add_argument("--link-path", required=True)
    pr.add_argument("--rollback-of", required=True)
    pr.add_argument("--idempotency-key", required=True)
    pr.add_argument("--source", default="local")
    pr.add_argument("--proof", default="rollback")
    pr.add_argument("--confirm-cmd", action="append", default=None)

    pv = sub.add_parser("verify-chain")
    pv.add_argument("--state-dir", required=True)

    pi = sub.add_parser("inspect-passport")
    pi.add_argument("--app", required=True)
    pi.add_argument("--passport", default=None)
    pi.add_argument("--target", default=None)
    pi.add_argument("--require-cap", action="append", default=None)
    pi.add_argument("--allow-emit-only", action="store_true")

    args = ap.parse_args()
    if args.cmd == "evolve":
        return cmd_evolve(args)
    if args.cmd == "rollback":
        return cmd_rollback(args)
    if args.cmd == "verify-chain":
        return cmd_verify_chain(args)
    if args.cmd == "inspect-passport":
        return cmd_inspect_passport(args)
    return 2


if __name__ == "__main__":
    sys.exit(main())
