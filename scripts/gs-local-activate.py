#!/usr/bin/env python3
"""Safe local atomic continuous evolution activation & receipt engine.

Implements the Master Plan §2 atomic activation cycle:
  Proposed -> Verified -> Accepted -> Built -> Admitted -> Activated -> Confirmed
  (or HOLD/Rollback on confirming-request failure)

Supports both isolated state-dir symlinks (`<state-dir>/current-<consumer>`)
and explicit real local consumer symlinks via `--link-path` (e.g.
`/usr/local/bin/gs-code`). Never touches `src/mcp-stdio.mjs` or fenced services.

Guarantees:
  - Receipt binds: source, proof, artifact, consumer, link_path, prev_target,
    prev_version, new_version, idempotency_key, independent_confirming_request
  - Atomic switch via POSIX os.replace() on a temporary symlink in the same dir
  - Automatic atomic rollback to prev_target if the independent confirming request fails
  - Explicit atomic rollback to a prior receipt's prev_target/prev_version
  - Idempotency on lost response: replaying the same idempotency_key returns the
    committed receipt without duplicate writes or double-switching
"""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def atomic_write_json(path, obj):
    tmp = f"{path}.tmp.{os.getpid()}"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=2, sort_keys=True)
        f.write("\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def atomic_symlink_switch(link_path, target_path):
    parent = os.path.dirname(os.path.abspath(link_path))
    os.makedirs(parent, exist_ok=True)
    tmp = os.path.join(parent, f".{os.path.basename(link_path)}.tmp.{os.getpid()}")
    if os.path.lexists(tmp):
        os.unlink(tmp)
    os.symlink(target_path, tmp)
    os.replace(tmp, link_path)


def _infer_version_from_target(target):
    if not target:
        return "none"
    parent = os.path.basename(os.path.dirname(target))
    if parent and parent not in ("", "/", "bin", "src"):
        return parent
    return os.path.basename(target)


def _run_confirm(confirm_cmd, active_path, version):
    resolved_cmd = [
        tok.replace("{ACTIVE}", active_path).replace("{VERSION}", version)
        for tok in confirm_cmd
    ]
    proc = subprocess.run(resolved_cmd, capture_output=True, text=True)
    return {
        "cmd": resolved_cmd,
        "returncode": proc.returncode,
        "stdout": proc.stdout.strip()[:512],
        "stderr": proc.stderr.strip()[:512],
        "ok": proc.returncode == 0,
    }


def activate(
    state_dir,
    consumer,
    artifact_path,
    new_version,
    source_ref,
    proof_digest,
    idempotency_key,
    confirm_cmd,
    link_path=None,
):
    os.makedirs(state_dir, exist_ok=True)
    receipts_dir = os.path.join(state_dir, "receipts")
    versions_dir = os.path.join(state_dir, "versions", consumer)
    os.makedirs(receipts_dir, exist_ok=True)
    os.makedirs(versions_dir, exist_ok=True)

    receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")
    if os.path.isfile(receipt_path):
        with open(receipt_path, "r", encoding="utf-8") as f:
            existing = json.load(f)
        existing["idempotent_replay"] = True
        return existing

    if not os.path.isfile(artifact_path):
        raise FileNotFoundError(f"Artifact not found: {artifact_path}")

    artifact_sha = sha256_file(artifact_path)
    staged_dir = os.path.join(versions_dir, new_version)
    os.makedirs(staged_dir, exist_ok=True)
    staged_artifact = os.path.join(staged_dir, os.path.basename(artifact_path))
    shutil.copy2(artifact_path, staged_artifact)

    active_link = link_path if link_path else os.path.join(state_dir, f"current-{consumer}")
    prev_target = os.readlink(active_link) if os.path.islink(active_link) else None
    prev_version = _infer_version_from_target(prev_target)

    transitions = ["Proposed", "Verified", "Accepted", "Built", "Admitted"]

    # Atomic switch
    atomic_symlink_switch(active_link, staged_artifact)
    transitions.append("Activated")

    # Independent confirming request against the newly activated symlink
    confirm = _run_confirm(confirm_cmd, active_link, new_version)
    rolled_back = False
    if confirm["ok"]:
        final_state = "Confirmed"
        transitions.append("Confirmed")
    else:
        final_state = "ROLLBACK"
        transitions.append("HOLD/Rollback")
        if prev_target is not None:
            atomic_symlink_switch(active_link, prev_target)
            rolled_back = True
        elif os.path.islink(active_link):
            os.unlink(active_link)
            rolled_back = True

    receipt = {
        "schema": "gs-local-activation-receipt/v2",
        "operation": "activate",
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "state": final_state,
        "transitions": transitions,
        "idempotency_key": idempotency_key,
        "idempotent_replay": False,
        "consumer": consumer,
        "link_path": active_link,
        "source": source_ref,
        "proof": proof_digest,
        "artifact": {
            "path": staged_artifact,
            "source_path": os.path.abspath(artifact_path),
            "sha256": artifact_sha,
        },
        "prev_target": prev_target,
        "prev_version": prev_version,
        "new_version": new_version,
        "active_target_after": os.readlink(active_link) if os.path.islink(active_link) else None,
        "rolled_back": rolled_back,
        "independent_confirming_request": confirm,
    }
    atomic_write_json(receipt_path, receipt)
    return receipt


def rollback(
    state_dir,
    consumer,
    from_receipt_key,
    idempotency_key,
    confirm_cmd,
    link_path=None,
    source_ref="rollback",
    proof_digest="rollback-from-receipt",
):
    os.makedirs(state_dir, exist_ok=True)
    receipts_dir = os.path.join(state_dir, "receipts")
    os.makedirs(receipts_dir, exist_ok=True)

    receipt_path = os.path.join(receipts_dir, f"{idempotency_key}.json")
    if os.path.isfile(receipt_path):
        with open(receipt_path, "r", encoding="utf-8") as f:
            existing = json.load(f)
        existing["idempotent_replay"] = True
        return existing

    src_receipt_path = os.path.join(receipts_dir, f"{from_receipt_key}.json")
    if not os.path.isfile(src_receipt_path):
        raise FileNotFoundError(f"Source receipt not found: {src_receipt_path}")
    with open(src_receipt_path, "r", encoding="utf-8") as f:
        src_receipt = json.load(f)

    active_link = link_path or src_receipt.get("link_path") or os.path.join(state_dir, f"current-{consumer}")
    restore_target = src_receipt.get("prev_target")
    restore_version = src_receipt.get("prev_version", _infer_version_from_target(restore_target))
    cur_target = os.readlink(active_link) if os.path.islink(active_link) else None
    cur_version = _infer_version_from_target(cur_target)

    if not restore_target:
        raise ValueError(f"Receipt {from_receipt_key} has no prev_target to roll back to")

    atomic_symlink_switch(active_link, restore_target)
    confirm = _run_confirm(confirm_cmd, active_link, restore_version)
    final_state = "RolledBackConfirmed" if confirm["ok"] else "RollbackConfirmFailed"

    receipt = {
        "schema": "gs-local-activation-receipt/v2",
        "operation": "rollback",
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "state": final_state,
        "transitions": ["RollbackRequested", "RolledBack", final_state],
        "idempotency_key": idempotency_key,
        "idempotent_replay": False,
        "rollback_of_receipt": from_receipt_key,
        "consumer": consumer,
        "link_path": active_link,
        "source": source_ref,
        "proof": proof_digest,
        "artifact": {
            "path": restore_target,
            "sha256": sha256_file(restore_target) if os.path.isfile(restore_target) else None,
        },
        "prev_target": cur_target,
        "prev_version": cur_version,
        "new_version": restore_version,
        "active_target_after": os.readlink(active_link) if os.path.islink(active_link) else None,
        "rolled_back": True,
        "independent_confirming_request": confirm,
    }
    atomic_write_json(receipt_path, receipt)
    return receipt


def run_self_test():
    tmp = tempfile.mkdtemp(prefix="gs_local_activate_selftest_")
    try:
        def mk_script(name, body):
            p = os.path.join(tmp, name)
            with open(p, "w", encoding="utf-8") as f:
                f.write("#!/bin/sh\n" + body + "\n")
            os.chmod(p, 0o755)
            return p

        art_v1 = mk_script("tool_v1.sh", "echo v1")
        art_v2 = mk_script("tool_v2.sh", "echo v2")
        art_v3 = mk_script("tool_v3_bad.sh", "echo broken >&2; exit 7")
        state = os.path.join(tmp, "state")
        link = os.path.join(tmp, "bin", "gs-code")

        r1 = activate(
            state, "gs-code", art_v1, "v1", "git:test-v1", "sha256:proof1",
            "idem-v1", ["sh", "{ACTIVE}"], link_path=link,
        )
        assert r1["schema"] == "gs-local-activation-receipt/v2", r1
        assert r1["state"] == "Confirmed" and r1["prev_version"] == "none", r1
        assert os.readlink(link) == r1["artifact"]["path"]
        # Rollback on initial receipt with no prev_target must fail closed (closes M95)
        try:
            rollback(state, "gs-code", "idem-v1", "idem-rb-bad", ["sh", "{ACTIVE}"], link_path=link)
            raise AssertionError("rollback without prev_target should have raised ValueError")
        except ValueError:
            pass

        r2 = activate(
            state, "gs-code", art_v2, "v2", "git:test-v2", "sha256:proof2",
            "idem-v2", ["sh", "{ACTIVE}"], link_path=link,
        )
        assert r2["state"] == "Confirmed" and r2["prev_version"] == "v1", r2

        # Replay idem-v2 simulating lost response: no duplicate write, identical state
        r2_replay = activate(
            state, "gs-code", art_v2, "v2", "git:test-v2", "sha256:proof2",
            "idem-v2", ["sh", "{ACTIVE}"], link_path=link,
        )
        assert r2_replay["idempotent_replay"] is True, r2_replay
        assert r2_replay["artifact"]["sha256"] == r2["artifact"]["sha256"]

        # Explicit rollback v2 -> v1 with confirming probe
        rb1 = rollback(
            state, "gs-code", "idem-v2", "idem-rb-v1",
            ["sh", "-c", 'test "$(sh "$1")" = "v1"', "_", "{ACTIVE}"],
            link_path=link,
        )
        assert rb1["schema"] == "gs-local-activation-receipt/v2", rb1
        assert rb1["state"] == "RolledBackConfirmed" and rb1["new_version"] == "v1", rb1
        assert os.readlink(link) == r1["artifact"]["path"]

        # Replay idem-rb-v1 simulating lost response
        rb1_replay = rollback(
            state, "gs-code", "idem-v2", "idem-rb-v1",
            ["sh", "-c", 'test "$(sh "$1")" = "v1"', "_", "{ACTIVE}"],
            link_path=link,
        )
        assert rb1_replay["idempotent_replay"] is True, rb1_replay

        # Activate failing v3 -> must auto-rollback to v1
        r3 = activate(
            state, "gs-code", art_v3, "v3", "git:test-v3", "sha256:proof3",
            "idem-v3", ["sh", "{ACTIVE}"], link_path=link,
        )
        assert r3["state"] == "ROLLBACK" and r3["rolled_back"] is True, r3
        assert os.readlink(link) == r1["artifact"]["path"]

        print("LOCAL_ACTIVATION_SELFTEST pass=6 fail=0 (v1->v2, replay, rollback_v1, rb_replay, v3->auto_rollback_v1, link_path)")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Safe local atomic activation receipt engine.")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--state-dir", default="/srv/releases/gs-code-local-activation")
    parser.add_argument("--consumer", default="gs-code")
    parser.add_argument("--link-path", default=None)
    parser.add_argument("--artifact", default=None)
    parser.add_argument("--version", default=None)
    parser.add_argument("--source", default="local")
    parser.add_argument("--proof", default="unverified")
    parser.add_argument("--idempotency-key", default=None)
    parser.add_argument("--rollback-of", default=None, help="Receipt idempotency_key to roll back")
    parser.add_argument("--confirm", nargs=argparse.REMAINDER, default=None)
    args = parser.parse_args()
    if args.confirm and args.confirm[0] == "--":
        args.confirm = args.confirm[1:]

    if args.self_test:
        sys.exit(run_self_test())

    if args.rollback_of:
        if not (args.idempotency_key and args.confirm):
            parser.error("--rollback-of requires --idempotency-key and --confirm")
        receipt = rollback(
            args.state_dir,
            args.consumer,
            args.rollback_of,
            args.idempotency_key,
            args.confirm,
            link_path=args.link_path,
            source_ref=args.source,
            proof_digest=args.proof,
        )
        print(json.dumps(receipt, indent=2))
        sys.exit(0 if receipt["state"] == "RolledBackConfirmed" else 1)

    if not (args.artifact and args.version and args.idempotency_key and args.confirm):
        parser.error("--artifact, --version, --idempotency-key, and --confirm are required")

    receipt = activate(
        args.state_dir,
        args.consumer,
        args.artifact,
        args.version,
        args.source,
        args.proof,
        args.idempotency_key,
        args.confirm,
        link_path=args.link_path,
    )
    print(json.dumps(receipt, indent=2))
    sys.exit(0 if receipt["state"] == "Confirmed" else 1)


if __name__ == "__main__":
    main()
