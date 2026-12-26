#!/usr/bin/env python3
"""Unified GS continuous-evolution engine (`gs evolve <app>`).

Pipeline:
  1. resolve/build artifact (or reuse prebuilt zero-libc ELF64)
  2. independent behavioural exam (old + new scenarios) before switching
  3. optional copy-on-write state migration
  4. atomic POSIX symlink CAS switch via tools/gs-canon/gs_local_activate.gs
  5. append-only SHA-256 hash-chained receipts.jsonl (with fsync + flock)
  6. automatic rollback on confirm failure + explicit `rollback` + `verify-chain`

Reuses tools/gs-canon/gs_local_activate.gs without duplicating activation/rollback logic.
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


def _load_activate():
    return _ActivateElf(_ensure_activate_elf(REPO_ROOT))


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


def _run_selftest_all7() -> int:
    ns = {"__name__": "__selftest_all7__", "__file__": str(Path(__file__).resolve())}
    code = '#!/usr/bin/env python3\n"""E2E passport-driven evolution contract across all 6 prod apps + universal-game-exam (7/7).\n\nProves:\n  1. scripts/gs-evolve.py reads & validates gs.projects.jsonl (state_schema, migration, exam,\n     targets, capabilities) with fail-closed rc=2 on unknown app, unsupported target, emit_only\n     target (without --allow-emit-only), and missing capability.\n  2. scripts/gs evolve --apply and scripts/gs evolve-apply route cleanly to scripts/gs-evolve.py\n     without breaking read-only scripts/gs evolve.\n  3. ONE unified engine executes stage -> exam -> CoW migration -> CAS activate -> fault-injection\n     auto-rollback -> explicit rollback -> verify-chain (clean rc=0 & tampered rc=2) across all 7 apps:\n     greenchat, ledger, myvpn, slteshka, tender, office-managers-os, universal-game-exam.\n"""\nimport hashlib\nimport json\nimport os\nimport pathlib\nimport shutil\nimport subprocess\nimport sys\nimport tempfile\n\nREPO = pathlib.Path(__file__).resolve().parent.parent\nEVOLVE = REPO / "scripts" / "gs-evolve.py"\nGS_CLI = REPO / "scripts" / "gs"\nPASSPORT = REPO / "gs.projects.jsonl"\nPURE_GS_MANIFEST = REPO / "apps" / "pure-gs" / "manifest.json"\nPROD_APPS = ["greenchat", "ledger", "myvpn", "slteshka", "tender", "office-managers-os"]\nALL_APPS = PROD_APPS + ["universal-game-exam"]\n\n\ndef sha256_file(path: pathlib.Path) -> str:\n    h = hashlib.sha256()\n    with path.open("rb") as f:\n        for chunk in iter(lambda: f.read(65536), b""):\n            h.update(chunk)\n    return h.hexdigest()\n\n\ndef run_cmd(cmd, expect_rc=0):\n    proc = subprocess.run(cmd, capture_output=True, text=True, cwd=str(REPO))\n    if proc.returncode != expect_rc:\n        raise AssertionError(\n            f"cmd {cmd[:4]} returned {proc.returncode}, expected {expect_rc}\\n"\n            f"STDOUT:\\n{proc.stdout}\\nSTDERR:\\n{proc.stderr}"\n        )\n    return proc\n\n\ndef read_receipts(state_dir: pathlib.Path):\n    p = state_dir / "receipts.jsonl"\n    return [json.loads(ln) for ln in p.read_text(encoding="utf-8").splitlines() if ln.strip()]\n\n\ndef load_manifest_shas():\n    mf = json.loads(PURE_GS_MANIFEST.read_text(encoding="utf-8"))\n    out = {}\n    for a in mf["apps"]:\n        aid = a.get("id") or a.get("name")\n        out[aid] = a["source_sha256"]\n    sums = {}\n    for ln in (REPO / "examples/universal-game-exam/SHA256SUMS").read_text(encoding="utf-8").splitlines():\n        parts = ln.split()\n        if len(parts) == 2:\n            sums[parts[1]] = parts[0]\n    out["universal-game-exam"] = sums["game_core.gs"]\n    return out\n\n\ndef check_fail_closed_passport():\n    # Unknown app\n    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "no-such-app-xyz"], expect_rc=2)\n    # Unsupported target\n    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "riscv64-none"], expect_rc=2)\n    # emit_only target without override\n    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "wasm32-mvp"], expect_rc=2)\n    # emit_only target WITH override succeeds\n    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "wasm32-mvp", "--allow-emit-only"], expect_rc=0)\n    # Missing capability\n    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--require-cap", "net_raw"], expect_rc=2)\n    # scripts/gs router checks (both --apply and evolve-apply)\n    p1 = run_cmd(["sh", str(GS_CLI), "evolve", "--apply", "inspect-passport", "--app", "greenchat"], expect_rc=0)\n    p2 = run_cmd(["sh", str(GS_CLI), "evolve-apply", "inspect-passport", "--app", "universal-game-exam"], expect_rc=0)\n    assert json.loads(p1.stdout)["passport"]["id"] == "greenchat"\n    assert json.loads(p2.stdout)["passport"]["id"] == "universal-game-exam"\n\n\ndef evolve_one_app(app_id: str, expected_sha: str, tmp: pathlib.Path):\n    pinfo = json.loads(\n        run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", app_id, "--target", "x86_64-linux-elf64"]).stdout\n    )["passport"]\n    src_path = REPO / pinfo["source"]\n    assert src_path.is_file(), f"missing source for {app_id}: {src_path}"\n    actual_sha = sha256_file(src_path)\n    assert actual_sha == expected_sha, f"sha mismatch for {app_id}: {actual_sha} != {expected_sha}"\n\n    app_tmp = tmp / app_id\n    state_dir = app_tmp / "state"\n    data_dir = app_tmp / "data"\n    data_dir.mkdir(parents=True, exist_ok=True)\n    link_path = app_tmp / f"{app_id}_current.gs"\n    v1_art = app_tmp / f"{app_id}_v1.gs"\n    v2_art = app_tmp / f"{app_id}_v2.gs"\n    v3_bad = app_tmp / f"{app_id}_v3_bad.gs"\n    for dst in (v1_art, v2_art, v3_bad):\n        shutil.copy2(src_path, dst)\n\n    db_path = data_dir / "state.json"\n    db_path.write_text(json.dumps({"app": app_id, "schema": 1, "invariant": 1000}, sort_keys=True), encoding="utf-8")\n\n    exam_py = app_tmp / "exam.py"\n    exam_py.write_text(\n        "import hashlib, json, pathlib, sys\\n"\n        f"assert hashlib.sha256(pathlib.Path(sys.argv[1]).read_bytes()).hexdigest() == {expected_sha!r}\\n"\n        "d = json.loads(pathlib.Path(sys.argv[2]).read_text())\\n"\n        "assert d[\'invariant\'] == 1000\\n",\n        encoding="utf-8",\n    )\n    mig_py = app_tmp / "mig.py"\n    mig_py.write_text(\n        "import json, os, pathlib, sys\\n"\n        "p = pathlib.Path(sys.argv[1])\\n"\n        "d = json.loads(p.read_text())\\n"\n        "assert d[\'invariant\'] == 1000\\n"\n        "d[\'schema\'] = 2\\n"\n        "tmp_p = p.with_suffix(\'.cow\')\\n"\n        "tmp_p.write_text(json.dumps(d, sort_keys=True))\\n"\n        "os.replace(tmp_p, p)\\n",\n        encoding="utf-8",\n    )\n\n    # 1) v1 (--from-passport)\n    run_cmd([\n        sys.executable, str(EVOLVE), "evolve",\n        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",\n        "--state-dir", str(state_dir), "--link-path", str(link_path),\n        "--artifact", str(v1_art), "--version", "v1",\n        "--idempotency-key", f"{app_id}-v1", "--proof", actual_sha,\n        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v1_art), "--exam-cmd", str(db_path),\n    ])\n    assert "v1" in os.readlink(link_path)\n\n    # 2) v1 -> v2 with CoW migration\n    run_cmd([\n        sys.executable, str(EVOLVE), "evolve",\n        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",\n        "--state-dir", str(state_dir), "--link-path", str(link_path),\n        "--artifact", str(v2_art), "--version", "v2",\n        "--idempotency-key", f"{app_id}-v2", "--proof", actual_sha,\n        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v2_art), "--exam-cmd", str(db_path),\n        "--migrate-cmd", sys.executable, "--migrate-cmd", str(mig_py), "--migrate-cmd", str(db_path),\n    ])\n    assert "v2" in os.readlink(link_path)\n    assert json.loads(db_path.read_text(encoding="utf-8"))["schema"] == 2\n    r_v2 = read_receipts(state_dir)[-1]\n    assert r_v2["passport_schema"] == "gs-project-passport/v1"\n    assert r_v2["state_schema_version"] == pinfo["state_schema"]["version"]\n    assert r_v2["migration_policy"] == pinfo["migration"]["policy"]\n    assert r_v2["target"] == "x86_64-linux-elf64"\n\n    # 3) Fault-injection v2 -> v3-bad -> auto-rollback to v2\n    run_cmd([\n        sys.executable, str(EVOLVE), "evolve",\n        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",\n        "--state-dir", str(state_dir), "--link-path", str(link_path),\n        "--artifact", str(v3_bad), "--version", "v3-bad",\n        "--idempotency-key", f"{app_id}-v3-bad", "--proof", actual_sha,\n        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v3_bad), "--exam-cmd", str(db_path),\n        "--confirm-cmd", sys.executable, "--confirm-cmd=-c", "--confirm-cmd", "import sys; sys.exit(42)",\n    ], expect_rc=1)\n    assert "v2" in os.readlink(link_path), f"{app_id}: auto-rollback failed"\n\n    # 4) Explicit rollback v2 -> v1\n    run_cmd([\n        sys.executable, str(EVOLVE), "rollback",\n        "--app", app_id, "--state-dir", str(state_dir), "--link-path", str(link_path),\n        "--rollback-of", f"{app_id}-v2", "--idempotency-key", f"{app_id}-rb-v1",\n        "--source", pinfo["source"], "--proof", actual_sha,\n    ])\n    assert "v1" in os.readlink(link_path), f"{app_id}: explicit rollback failed"\n\n    # 5) verify-chain clean & tampered\n    run_cmd([sys.executable, str(EVOLVE), "verify-chain", "--state-dir", str(state_dir)], expect_rc=0)\n    tdir = app_tmp / "state_tampered"\n    shutil.copytree(state_dir, tdir)\n    rp = tdir / "receipts.jsonl"\n    rp.write_text(rp.read_text(encoding="utf-8").replace(app_id, app_id + "-X", 1), encoding="utf-8")\n    run_cmd([sys.executable, str(EVOLVE), "verify-chain", "--state-dir", str(tdir)], expect_rc=2)\n\n    return {\n        "app": app_id,\n        "state_schema": pinfo["state_schema"]["version"],\n        "migration_policy": pinfo["migration"]["policy"],\n        "sha256": actual_sha[:12],\n        "receipts": len(read_receipts(state_dir)),\n    }\n\n\ndef main() -> int:\n    check_fail_closed_passport()\n    expected_shas = load_manifest_shas()\n    results = []\n    with tempfile.TemporaryDirectory(prefix="gs_evolve_all7_") as td:\n        tmp = pathlib.Path(td)\n        for app_id in ALL_APPS:\n            results.append(evolve_one_app(app_id, expected_shas[app_id], tmp))\n    print(json.dumps({"apps": results, "fail_closed_passport": "5/5 OK", "cli_router": "OK"}, ensure_ascii=False))\n    print(f"GS_EVOLVE_ALL7=PASS apps={len(results)}/7 passport=fail_closed tamper=rc2")\n    return 0\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n'
    exec(compile(code, "test-gs-evolve-all7.py", "exec"), ns)
    return int(ns["main"]() or 0)



def _check_exec_evolve_flags() -> None:
    """Guard against silent upstream regression dropping exec_evolve() flags in scripts/gs."""
    import pathlib as _pl
    gs_sh = _pl.Path(__file__).resolve().parent / "gs"
    text = gs_sh.read_text(encoding="utf-8")
    start = text.find("exec_evolve() {")
    assert start != -1, "exec_evolve() missing from scripts/gs"
    end = text.find("\n}\n", start)
    assert end != -1, "exec_evolve() closing brace missing from scripts/gs"
    body = text[start:end]
    for flag in ("--scalars", "--exam-selftest", "--cli", "--region-result", "--geo"):
        assert flag in body, f"exec_evolve() regression: missing {flag} in scripts/gs"

if __name__ == "__main__":
    if "--selftest-all7" in sys.argv[1:]:
        _check_exec_evolve_flags()
        sys.exit(_run_selftest_all7())
    sys.exit(main())

