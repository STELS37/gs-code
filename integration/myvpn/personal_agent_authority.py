"""Single authoritative personal-agent grant service for RU1/RU2 failover.

Intended deployment: a separate unprivileged DE2 service on the private MyVPN
WireGuard segment, not an Internet vhost and never under an admin MCP URL.
Only RU bridge processes have the MAC key. The SQLite DB lives on this service,
so every RU replica observes the same invitations, approvals and revocations.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from typing import Any, Callable

from flask import Flask, Response, request

try:
    from .personal_agent_access import AgentAccessError, PersonalAgentAccess
except ImportError:
    from personal_agent_access import AgentAccessError, PersonalAgentAccess

RPC_PATH = "/internal/personal-agent/v1/rpc"
MAX_BYTES = 12_288
TIMESTAMP_WINDOW = 45
NONCE = re.compile(r"^[0-9a-f]{32}$")
SIGNATURE = re.compile(r"^[0-9a-f]{64}$")
METHOD_ARGS = {
    "create_pairing": frozenset({"device_id", "owner_epoch", "scopes"}),
    "request_pairing": frozenset({"invitation", "agent_name"}),
    "list_pending": frozenset({"device_id", "owner_epoch"}),
    "approve": frozenset({"device_id", "owner_epoch", "request_id", "scopes"}),
    "exchange": frozenset({"request_id", "claim"}),
    "token_target": frozenset({"access_token"}),
    "authorize": frozenset({"access_token", "device_id", "owner_epoch", "action", "args"}),
    "grant_allows": frozenset({"grant_id", "device_id", "owner_epoch", "action", "args"}),
    "list_grants": frozenset({"device_id", "owner_epoch"}),
    "revoke": frozenset({"device_id", "owner_epoch", "grant_id"}),
}


def _mac(secret: bytes, timestamp: str, nonce: str, payload: bytes) -> str:
    prefix = ("POST\n" + RPC_PATH + "\n" + timestamp + "\n" + nonce + "\n").encode()
    return hmac.new(secret, prefix + hashlib.sha256(payload).digest(), hashlib.sha256).hexdigest()


def create_authority_app(*, access: PersonalAgentAccess, shared_secret: bytes,
                         clock: Callable[[], float] = time.time) -> Flask:
    if not isinstance(shared_secret, bytes) or len(shared_secret) < 32:
        raise RuntimeError("personal_authority_requires_strong_secret")
    app = Flask(__name__)

    def reply(data: dict, code: int = 200):
        return Response(json.dumps(data, ensure_ascii=False, separators=(",", ":")),
                        status=code, content_type="application/json",
                        headers={"Cache-Control": "no-store",
                                 "X-Content-Type-Options": "nosniff"})

    # Nonce replay detection is database-backed and works across gunicorn
    # workers. Connection cleanup uses the existing bounded SQLite context.
    with access._db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS authority_nonces (
                nonce TEXT PRIMARY KEY, created_at INTEGER NOT NULL
            )
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS authority_nonces_created "
                     "ON authority_nonces(created_at)")

    @app.route(RPC_PATH, methods=["POST"])
    def dispatch():
        content_length = request.content_length
        if request.mimetype != "application/json":
            return reply({"ok": False, "error": "json_required"}, 415)
        if content_length is not None and content_length > MAX_BYTES:
            return reply({"ok": False, "error": "payload_too_large"}, 413)
        raw = request.get_data(cache=False)
        if len(raw) > MAX_BYTES:
            return reply({"ok": False, "error": "payload_too_large"}, 413)
        ts = request.headers.get("X-MYVPN-TS", "")
        nonce = request.headers.get("X-MYVPN-NONCE", "")
        signed = request.headers.get("X-MYVPN-SIGNATURE", "")
        if (not ts.isascii() or not ts.isdigit() or len(ts) > 12
                or not NONCE.fullmatch(nonce) or not SIGNATURE.fullmatch(signed)):
            return reply({"ok": False, "error": "unauthorized"}, 401)
        now = int(clock())
        if abs(now - int(ts)) > TIMESTAMP_WINDOW:
            return reply({"ok": False, "error": "expired"}, 401)
        if not hmac.compare_digest(_mac(shared_secret, ts, nonce, raw), signed):
            return reply({"ok": False, "error": "unauthorized"}, 401)
        with access._db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("DELETE FROM authority_nonces WHERE created_at < ?",
                         (now - TIMESTAMP_WINDOW * 2,))
            try:
                conn.execute("INSERT INTO authority_nonces VALUES (?, ?)", (nonce, now))
            except sqlite3.IntegrityError:
                return reply({"ok": False, "error": "replayed"}, 409)
        try:
            body = json.loads(raw)
            if not isinstance(body, dict) or set(body) != {"operation", "params"}:
                raise AgentAccessError("invalid_payload")
            operation = body["operation"]
            params = body["params"]
            if operation not in METHOD_ARGS or not isinstance(params, dict):
                raise AgentAccessError("invalid_operation")
            if set(params) - METHOD_ARGS[operation]:
                raise AgentAccessError("invalid_arguments")
            result = getattr(access, operation)(**params)
            return reply({"ok": True, "data": result})
        except AgentAccessError as error:
            return reply({"ok": False, "error": error.code}, 400)
        except (KeyError, ValueError, TypeError):
            return reply({"ok": False, "error": "invalid_arguments"}, 400)
        # Unexpected persistence failures must not expose internal filesystem
        # paths or fall back to an unsecured local database.

    return app


def create_configured_app() -> Flask:
    secret = os.environ.get("MYVPN_PERSONAL_AUTHORITY_SECRET", "")
    if len(secret) < 48:
        raise RuntimeError("personal_authority_secret_missing")
    path = os.environ.get("MYVPN_PERSONAL_AUTHORITY_DB",
                          "/var/lib/myvpn-personal/grants.sqlite3")
    access = PersonalAgentAccess(path)
    return create_authority_app(access=access, shared_secret=secret.encode())


if __name__ == "__main__":
    raise SystemExit("Serve create_configured_app() with a private, unprivileged WSGI worker.")
