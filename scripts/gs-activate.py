#!/usr/bin/env python3
"""Automatic activation pipeline with receipts, idempotency, and rollback.

Implements the GS Master Plan continuous evolution state machine:
  proposed -> verified -> accepted -> built -> admitted -> activated -> usage_confirmed
with fail-closed transitions to HOLD or rolled_back.

Guarantees:
- No state can be skipped.
- Activation writes atomically via temp file + fsync + os.replace.
- Lost-response replays are idempotent (same idempotency_key returns existing receipt).
- Old open requests remain pinned to prev_version while new requests receive new_version.
- Independent read-only probe confirms actual consumer usage of new_version.
- Bad probe triggers atomic rollback to prev_version (state=rolled_back).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import tempfile
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VALID_TRANSITIONS: dict[str, set[str]] = {
    "proposed": {"verified", "HOLD"},
    "verified": {"accepted", "HOLD"},
    "accepted": {"built", "HOLD"},
    "built": {"admitted", "HOLD"},
    "admitted": {"activated", "HOLD"},
    "activated": {"usage_confirmed", "rolled_back", "HOLD"},
    "usage_confirmed": {"rolled_back"},
    "HOLD": set(),
    "rolled_back": set(),
}


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def atomic_write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(payload, indent=2, sort_keys=True).encode("utf-8") + b"\n"
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent))
    try:
        os.write(fd, raw)
        os.fsync(fd)
        os.close(fd)
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.close(fd)
        except OSError:
            pass
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def make_idempotency_key(
    source_sha256: str,
    artifact_sha256: str,
    consumer_id: str,
    new_version: str,
) -> str:
    material = f"{source_sha256}|{artifact_sha256}|{consumer_id}|{new_version}".encode("utf-8")
    return sha256_bytes(material)[:32]


class ActivationReceipt:
    def __init__(
        self,
        *,
        source: dict,
        evidence: dict,
        artifact: dict,
        consumer: dict,
        prev_version: str,
        new_version: str,
    ) -> None:
        self.idempotency_key = make_idempotency_key(
            source["sha256"], artifact["sha256"], consumer["id"], new_version
        )
        self.data: dict = {
            "schema_version": "gs-activation-receipt/v1",
            "receipt_id": f"rcpt-{self.idempotency_key[:16]}",
            "idempotency_key": self.idempotency_key,
            "state": "proposed",
            "replayed": False,
            "transitions": [{"state": "proposed", "at": utc_now(), "reason": "candidate_created"}],
            "source": source,
            "evidence": evidence,
            "artifact": artifact,
            "consumer": consumer,
            "prev_version": prev_version,
            "new_version": new_version,
            "independent_query": None,
        }

    def transition(self, next_state: str, reason: str) -> None:
        cur = self.data["state"]
        allowed = VALID_TRANSITIONS.get(cur, set())
        if next_state not in allowed:
            raise ValueError(f"INVALID_TRANSITION: {cur} -> {next_state}")
        self.data["state"] = next_state
        self.data["transitions"].append({"state": next_state, "at": utc_now(), "reason": reason})


def activate_local_consumer(
    *,
    state_dir: Path,
    source: dict,
    evidence: dict,
    artifact: dict,
    consumer: dict,
    new_version: str,
    independent_probe,
) -> dict:
    """Run the full fail-closed activation pipeline against a local consumer."""
    current_file = state_dir / "current.json"
    receipts_dir = state_dir / "receipts"
    receipts_dir.mkdir(parents=True, exist_ok=True)

    prev_doc = json.loads(current_file.read_text(encoding="utf-8")) if current_file.is_file() else {}
    prev_version = prev_doc.get("version", "none")

    idem_key = make_idempotency_key(
        source["sha256"], artifact["sha256"], consumer["id"], new_version
    )
    receipt_file = receipts_dir / f"{idem_key}.json"
    if receipt_file.is_file():
        existing = json.loads(receipt_file.read_text(encoding="utf-8"))
        existing["replayed"] = True
        return existing

    rcpt = ActivationReceipt(
        source=source,
        evidence=evidence,
        artifact=artifact,
        consumer=consumer,
        prev_version=prev_version,
        new_version=new_version,
    )

    if evidence.get("checks_failed", 1) != 0 or evidence.get("checks_passed", 0) <= 0:
        rcpt.transition("HOLD", f"verification_failed: failed={evidence.get('checks_failed')}")
        atomic_write_json(receipt_file, rcpt.data)
        return rcpt.data

    rcpt.transition("verified", f"catalog_verified: passed={evidence['checks_passed']}")
    rcpt.transition("accepted", "accepted_into_shared_source")
    rcpt.transition("built", f"artifact_sha256={artifact['sha256'][:12]}")

    if consumer.get("scope") != "local_allowed":
        rcpt.transition("HOLD", f"consumer_scope_not_allowed: {consumer.get('scope')}")
        atomic_write_json(receipt_file, rcpt.data)
        return rcpt.data

    rcpt.transition("admitted", f"admitted_for_consumer={consumer['id']}")

    atomic_write_json(
        current_file,
        {
            "version": new_version,
            "prev_version": prev_version,
            "artifact_sha256": artifact["sha256"],
            "source_sha256": source["sha256"],
            "receipt_id": rcpt.data["receipt_id"],
            "activated_at": utc_now(),
        },
    )
    rcpt.transition("activated", f"atomic_switch:{prev_version}->{new_version}")

    probe_res = independent_probe(new_version)
    rcpt.data["independent_query"] = probe_res
    if probe_res.get("ok") and probe_res.get("observed_version") == new_version:
        rcpt.transition("usage_confirmed", "independent_query_confirmed_new_version")
    else:
        if prev_doc:
            atomic_write_json(current_file, prev_doc)
        rcpt.transition("rolled_back", f"probe_mismatch: {probe_res}")

    atomic_write_json(receipt_file, rcpt.data)
    return rcpt.data


def run_local_consumer_demo() -> dict:
    """Exercise full activation lifecycle on a real local loopback HTTP consumer."""
    with tempfile.TemporaryDirectory(prefix="gs_activate_") as td:
        state_dir = Path(td) / "consumer"
        current_file = state_dir / "current.json"
        atomic_write_json(
            current_file,
            {
                "version": "rev7",
                "prev_version": "none",
                "artifact_sha256": sha256_bytes(b"gs-artifact-rev7"),
                "source_sha256": sha256_bytes(b"gs-source-rev7"),
            },
        )

        old_req_started = threading.Event()
        old_req_release = threading.Event()
        old_req_result: dict = {}

        class ConsumerHandler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                doc = json.loads(current_file.read_text(encoding="utf-8"))
                pinned_version = doc["version"]
                if self.path == "/slow":
                    old_req_started.set()
                    old_req_release.wait(timeout=5)
                body = json.dumps({"version": pinned_version, "path": self.path}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args) -> None:
                return

        srv = ThreadingHTTPServer(("127.0.0.1", 0), ConsumerHandler)
        port = srv.server_address[1]
        t_srv = threading.Thread(target=srv.serve_forever, daemon=True)
        t_srv.start()

        try:
            url_base = f"http://127.0.0.1:{port}"

            def fetch_old() -> None:
                with urllib.request.urlopen(f"{url_base}/slow", timeout=5) as resp:
                    old_req_result.update(json.loads(resp.read().decode("utf-8")))

            t_old = threading.Thread(target=fetch_old)
            t_old.start()
            assert old_req_started.wait(timeout=5), "old request did not start"

            def probe_ok(expected: str) -> dict:
                with urllib.request.urlopen(f"{url_base}/query", timeout=5) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                return {
                    "endpoint": f"{url_base}/query",
                    "observed_version": payload["version"],
                    "expected_version": expected,
                    "ok": payload["version"] == expected,
                }

            src = {"path": "evolution/ci-mandatory-catalog.json", "sha256": sha256_bytes(b"gs-source-rev8"), "git_head": "local-demo"}
            ev = {"catalog_id": "gs-ci-catalog/v1", "catalog_sha256": sha256_bytes(b"cat-v1"), "checks_passed": 16, "checks_failed": 0}
            art = {"path": "local://gs-consumer/rev8", "sha256": sha256_bytes(b"gs-artifact-rev8"), "bytes": 16, "version": "rev8"}
            cons = {"id": "gs-local-http-consumer", "endpoint": f"{url_base}/query", "scope": "local_allowed"}

            rcpt1 = activate_local_consumer(
                state_dir=state_dir,
                source=src,
                evidence=ev,
                artifact=art,
                consumer=cons,
                new_version="rev8",
                independent_probe=probe_ok,
            )
            old_req_release.set()
            t_old.join(timeout=5)

            assert rcpt1["state"] == "usage_confirmed", rcpt1
            assert rcpt1["prev_version"] == "rev7"
            assert rcpt1["new_version"] == "rev8"
            assert old_req_result.get("version") == "rev7", old_req_result

            # Lost-response idempotent replay
            rcpt_replay = activate_local_consumer(
                state_dir=state_dir,
                source=src,
                evidence=ev,
                artifact=art,
                consumer=cons,
                new_version="rev8",
                independent_probe=probe_ok,
            )
            assert rcpt_replay["replayed"] is True
            assert rcpt_replay["receipt_id"] == rcpt1["receipt_id"]
            assert len(list((state_dir / "receipts").glob("*.json"))) == 1

            # Bad probe triggers atomic rollback
            art_bad = {"path": "local://gs-consumer/rev9", "sha256": sha256_bytes(b"gs-artifact-rev9"), "bytes": 16, "version": "rev9"}
            rcpt_rb = activate_local_consumer(
                state_dir=state_dir,
                source=src,
                evidence=ev,
                artifact=art_bad,
                consumer=cons,
                new_version="rev9",
                independent_probe=lambda exp: {"observed_version": "rev8", "expected_version": exp, "ok": False},
            )
            assert rcpt_rb["state"] == "rolled_back", rcpt_rb
            assert json.loads(current_file.read_text(encoding="utf-8"))["version"] == "rev8"

            # Failed verification triggers HOLD (never activates)
            art_hold = {"path": "local://gs-consumer/rev10", "sha256": sha256_bytes(b"gs-artifact-rev10"), "bytes": 16, "version": "rev10"}
            rcpt_hold = activate_local_consumer(
                state_dir=state_dir,
                source=src,
                evidence={"catalog_id": "gs-ci-catalog/v1", "checks_passed": 15, "checks_failed": 1},
                artifact=art_hold,
                consumer=cons,
                new_version="rev10",
                independent_probe=probe_ok,
            )
            assert rcpt_hold["state"] == "HOLD", rcpt_hold
            assert json.loads(current_file.read_text(encoding="utf-8"))["version"] == "rev8"

            return {
                "status": "PASS",
                "old_inflight_version": old_req_result["version"],
                "activated_receipt": rcpt1,
                "idempotent_replay_ok": rcpt_replay["replayed"],
                "receipt_count_after_replay": 1,
                "rollback_state": rcpt_rb["state"],
                "hold_state": rcpt_hold["state"],
                "final_active_version": json.loads(current_file.read_text(encoding="utf-8"))["version"],
            }
        finally:
            srv.shutdown()
            srv.server_close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--demo-local", action="store_true")
    args = ap.parse_args()
    if args.self_test or args.demo_local:
        res = run_local_consumer_demo()
        print(json.dumps(res, indent=2))
        return 0
    ap.print_help()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
