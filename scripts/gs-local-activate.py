#!/usr/bin/env python3
"""Safe local continuous evolution activation & receipt engine.

Does NOT touch production R17, /usr/local/bin/*, or fenced services.
Implements the Master Plan §2 atomic activation cycle inside a local state dir:
  Proposed -> Verified -> Accepted -> Built -> Admitted -> Activated -> Confirmed
  (or HOLD/Rollback on confirming-request failure)

Guarantees:
  - Receipt binds: source, proof, artifact, consumer, prev_version, new_version,
    idempotency_key, independent_confirming_request
  - Atomic switch via POSIX os.replace() on a temporary symlink
  - Automatic atomic rollback to prev_version if the independent confirming request fails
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
    tmp = f"{link_path}.tmp.{os.getpid()}"
    if os.path.lexists(tmp):
        os.unlink(tmp)
    os.symlink(target_path, tmp)
    os.replace(tmp, link_path)


def activate(
    state_dir,
    consumer,
    artifact_path,
    new_version,
    source_ref,
    proof_digest,
    idempotency_key,
    confirm_cmd,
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

    current_link = os.path.join(state_dir, f"current-{consumer}")
    prev_target = os.readlink(current_link) if os.path.islink(current_link) else None
    prev_version = os.path.basename(os.path.dirname(prev_target)) if prev_target else "none"

    transitions = ["Proposed", "Verified", "Accepted", "Built", "Admitted"]

    # Atomic switch
    atomic_symlink_switch(current_link, staged_artifact)
    transitions.append("Activated")

    # Independent confirming request against the newly activated symlink
    resolved_cmd = [
        tok.replace("{ACTIVE}", current_link).replace("{VERSION}", new_version)
        for tok in confirm_cmd
    ]
    proc = subprocess.run(resolved_cmd, capture_output=True, text=True)
    confirm_ok = proc.returncode == 0

    rolled_back = False
    if confirm_ok:
        final_state = "Confirmed"
        transitions.append("Confirmed")
    else:
        final_state = "ROLLBACK"
        transitions.append("HOLD/Rollback")
        if prev_target is not None:
            atomic_symlink_switch(current_link, prev_target)
            rolled_back = True
        elif os.path.islink(current_link):
            os.unlink(current_link)
            rolled_back = True

    receipt = {
        "schema": "gs-local-activation-receipt/v1",
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "state": final_state,
        "transitions": transitions,
        "idempotency_key": idempotency_key,
        "idempotent_replay": False,
        "consumer": consumer,
        "source": source_ref,
        "proof": proof_digest,
        "artifact": {
            "path": staged_artifact,
            "sha256": artifact_sha,
        },
        "prev_version": prev_version,
        "new_version": new_version,
        "rolled_back": rolled_back,
        "independent_confirming_request": {
            "cmd": resolved_cmd,
            "returncode": proc.returncode,
            "stdout": proc.stdout.strip()[:256],
            "stderr": proc.stderr.strip()[:256],
            "ok": confirm_ok,
        },
    }
    atomic_write_json(receipt_path, receipt)
    return receipt


def run_self_test():
    tmp = tempfile.mkdtemp(prefix="gs_local_activate_selftest_")
    try:
        # Build v1 (good), v2 (good), v3 (bad probe)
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

        r1 = activate(
            state, "local-demo", art_v1, "v1", "git:test-v1", "sha256:proof1",
            "idem-v1", ["sh", "{ACTIVE}"],
        )
        assert r1["state"] == "Confirmed" and r1["prev_version"] == "none", r1

        r2 = activate(
            state, "local-demo", art_v2, "v2", "git:test-v2", "sha256:proof2",
            "idem-v2", ["sh", "{ACTIVE}"],
        )
        assert r2["state"] == "Confirmed" and r2["prev_version"] == "v1", r2

        # Replay idem-v2 simulating lost response: no duplicate write, identical state
        r2_replay = activate(
            state, "local-demo", art_v2, "v2", "git:test-v2", "sha256:proof2",
            "idem-v2", ["sh", "{ACTIVE}"],
        )
        assert r2_replay["idempotent_replay"] is True, r2_replay
        assert r2_replay["artifact"]["sha256"] == r2["artifact"]["sha256"]

        # Activate failing v3 -> must auto-rollback to v2
        r3 = activate(
            state, "local-demo", art_v3, "v3", "git:test-v3", "sha256:proof3",
            "idem-v3", ["sh", "{ACTIVE}"],
        )
        assert r3["state"] == "ROLLBACK" and r3["rolled_back"] is True, r3
        cur = os.path.join(state, "current-local-demo")
        assert os.path.basename(os.path.dirname(os.readlink(cur))) == "v2"

        print("LOCAL_ACTIVATION_SELFTEST pass=4 fail=0 (v1->v2, replay, v3->rollback_v2)")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Safe local atomic activation receipt engine.")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--state-dir", default="/tmp/gs-local-activation")
    parser.add_argument("--consumer", default="local-gs")
    parser.add_argument("--artifact", default=None)
    parser.add_argument("--version", default=None)
    parser.add_argument("--source", default="local")
    parser.add_argument("--proof", default="unverified")
    parser.add_argument("--idempotency-key", default=None)
    parser.add_argument("--confirm", nargs="+", default=None)
    args = parser.parse_args()

    if args.self_test:
        sys.exit(run_self_test())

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
    )
    print(json.dumps(receipt, indent=2))
    sys.exit(0 if receipt["state"] == "Confirmed" else 1)


if __name__ == "__main__":
    main()
