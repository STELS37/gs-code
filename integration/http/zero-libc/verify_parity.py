#!/usr/bin/env python3
"""Differential parity & fail-closed verification for gs_http_wallet_client.elf."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import subprocess
import threading

ELF = str(Path(__file__).resolve().parent / "gs_http_wallet_client.elf")
passed = 0


def run_elf(*args):
    p = subprocess.run([ELF, *args], capture_output=True, env={"PATH": ""}, check=False)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    return p.returncode, json.loads(out), out


def check(cond, name, extra=""):
    global passed
    if not cond:
        raise AssertionError(f"FAIL: {name} {extra}")
    passed += 1


# 1. Selftest under env -i PATH=""
rc, d, _ = run_elf("--selftest")
check(rc == 0 and d == {"ok": True, "selftest": 8}, "selftest", d)

# 2. Differential --eval-json parity (valid + fail-closed)
expected_ok = lambda n: [
    {"id": "api-balance", "outcome": {"kind": "return", "value": {"type": "number", "value": n}}},
    {"id": "display-balance", "outcome": {"kind": "return", "value": str(n)}},
]
for n in (70, 0, -5, 130):
    rc, d, _ = run_elf("--eval-json", json.dumps({"balance": n}))
    check(rc == 0 and d == expected_ok(n), f"eval_ok_{n}", d)

for name, payload, exp_msg in [
    ("missing_field", '{"amount":70}', "missing-field:balance"),
    ("type_string", '{"balance":"70"}', "field-type-mismatch:balance"),
    ("type_bool", '{"balance":true}', "field-type-mismatch:balance"),
    ("type_null", '{"balance":null}', "field-type-mismatch:balance"),
    ("dup_key", '{"balance":70,"balance":71}', "json-invalid"),
    ("malformed", '{', "json-invalid"),
    ("trailing", '{"balance":70} x', "json-invalid"),
]:
    rc, d, _ = run_elf("--eval-json", payload)
    check(rc == 1 and d[0]["outcome"]["kind"] == "throw" and d[0]["outcome"]["message"] == exp_msg, f"eval_{name}", d)

# 3. Fail-closed CLI / loopback origin enforcement
for name, args, exp_msg in [
    ("non_loopback", ("--probe", "8.8.8.8", "80", "/wallet/balance"), "non-loopback-origin-rejected"),
    ("invalid_port", ("--probe", "127.0.0.1", "99999", "/wallet/balance"), "invalid-port"),
    ("path_crlf", ("--probe", "127.0.0.1", "8080", "/wallet\r\nX:1"), "invalid-path"),
    ("path_rel", ("--probe", "127.0.0.1", "8080", "wallet/balance"), "invalid-path"),
]:
    rc, d, _ = run_elf(*args)
    check(rc == 2 and d[0]["outcome"]["message"] == exp_msg, f"cli_{name}", d)

# 4. Live loopback HTTP parity: baseline + 4 seeded regressions from verify.mjs
state = {"status": 200, "body": b'{"balance":70}'}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/wallet/balance":
            self.send_response(404)
            self.send_header("Content-Length", "2")
            self.end_headers()
            self.wfile.write(b"{}")
            return
        body = state["body"]
        self.send_response(state["status"])
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass


srv = HTTPServer(("127.0.0.1", 0), Handler)
port = srv.server_address[1]
t = threading.Thread(target=srv.serve_forever, daemon=True)
t.start()
try:
    # Baseline
    rc, d, _ = run_elf("--probe", "127.0.0.1", str(port), "/wallet/balance")
    check(rc == 0 and d == expected_ok(70), "live_baseline", d)

    # Regression 1: route-removed (404)
    rc, d, _ = run_elf("--probe", "127.0.0.1", str(port), "/wallet/renamed")
    check(rc == 1 and d[0]["outcome"]["message"] == "status-404", "live_route_removed", d)

    # Regression 2: response-field-renamed
    state["body"] = b'{"amount":70}'
    rc, d, _ = run_elf("--probe", "127.0.0.1", str(port), "/wallet/balance")
    check(rc == 1 and d[0]["outcome"]["message"] == "missing-field:balance", "live_field_renamed", d)

    # Regression 3: response-type-changed
    state["body"] = b'{"balance":"70"}'
    rc, d, _ = run_elf("--probe", "127.0.0.1", str(port), "/wallet/balance")
    check(rc == 1 and d[0]["outcome"]["message"] == "field-type-mismatch:balance", "live_type_changed", d)

    # Regression 4: arithmetic-regression (100 + 30 = 130 != 70)
    state["body"] = b'{"balance":130}'
    rc, d, _ = run_elf("--probe", "127.0.0.1", str(port), "/wallet/balance")
    check(rc == 0 and d == expected_ok(130) and d[0]["outcome"]["value"]["value"] != 70, "live_arith_regression", d)
finally:
    srv.shutdown()
    srv.server_close()

print(f"HTTP_WALLET_PARITY_PASS={passed}/{passed}")
