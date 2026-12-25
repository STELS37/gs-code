#!/usr/bin/env python3
"""Differential parity verifier for batch54 (verify-greenchat-guard-hub.mjs)."""
import json, os, struct, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_guard_hub.elf")

def req(method, target, body=b""):
    head = f"{method} {target} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode("ascii")
    p = subprocess.run([ELF], input=head + body, env={"PATH": ""}, capture_output=True)
    assert p.returncode == 0, p.stderr
    idx = p.stdout.index(b"\r\n\r\n")
    status = int(p.stdout[:idx].split(b"\r\n")[0].split(b" ")[1])
    return status, json.loads(p.stdout[idx+4:].decode("utf-8"))

def make_png(w, h):
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", w, h) + b"\x08\x02\x00\x00\x00"

def main():
    r = subprocess.run([ELF, "--selftest"], env={"PATH": ""}, capture_output=True, text=True)
    assert r.returncode == 0 and "SELFTEST_OK=3/3" in r.stdout, r.stdout + r.stderr
    cases = [
        ("GET", "/health", b"", 200, {"ok": True, "service": "greenchat-guard-hub", "version": 2, "routes": 11, "runtime": "gs-elf"}),
        ("POST", "/v1/imagesize", make_png(1920, 1080), 200, {"ok": True, "width": 1920, "height": 1080}),
        ("POST", "/v1/imagesize", b"invalid", 422, {"ok": False, "error": "invalid_image"}),
        ("POST", "/v1/netguard", b"169.254.169.254", 200, {"forbidden": True}),
        ("POST", "/v1/netguard", b"::ffff:10.0.0.1", 200, {"forbidden": True}),
        ("POST", "/v1/netguard", b"8.8.8.8", 200, {"forbidden": False}),
        ("POST", "/v1/fee-split", b"gcoin:1500000", 200, {"toFees": 1250000, "toRevenue": 250000}),
        ("POST", "/v1/fee-split", b"stable:1000000", 200, {"toFees": 800000, "toRevenue": 200000}),
        ("POST", "/v1/fee-split", b"demo:500000", 200, {"toFees": 500000, "toRevenue": 0}),
        ("POST", "/v1/yield-eligibility", b"5000:1000:90:2:0", 200, {"eligible": True, "tier": 3, "reason": 0}),
        ("POST", "/v1/yield-eligibility", b"5000:1000:30:1:0", 200, {"eligible": True, "tier": 2, "reason": 0}),
        ("POST", "/v1/yield-eligibility", b"5000:1000:90:2:1", 200, {"eligible": False, "tier": 0, "reason": 1}),
        ("POST", "/v1/yield-eligibility", b"500:1000:90:2:0", 200, {"eligible": False, "tier": 0, "reason": 3}),
        ("POST", "/v1/evm-fees", b"30:50:5:21000:2000000", 200, {"ok": True, "effectiveGasPrice": 35, "maxCost": 1050000}),
        ("POST", "/v1/evm-fees", b"30:20:5:21000:2000000", 200, {"ok": False, "effectiveGasPrice": 0, "maxCost": 0}),
        ("POST", "/v1/evm-fees", b"30:50:5:21000:500000", 200, {"ok": False, "effectiveGasPrice": 35, "maxCost": 1050000}),
        ("POST", "/v1/economic-policy", b"1:1:1000000:250", 200, {"parSwap": True, "fee": 0, "net": 1000000}),
        ("POST", "/v1/economic-policy", b"1:0:1000000:250", 200, {"parSwap": False, "fee": 25000, "net": 975000}),
        ("POST", "/v1/social-media", b"1:1080:1920:15000:5000000", 200, {"ok": True, "aspectOk": True}),
        ("POST", "/v1/social-media", b"1:100:2500:15000:5000000", 200, {"ok": False, "aspectOk": False}),
        ("POST", "/v1/social-media", b"2:1080:1920:30000:2000000", 200, {"ok": True, "aspectOk": True}),
        ("POST", "/v1/conference-auth", b"https://meet.greenchat.cc|7200", 200, {"allowed": True, "ttlClamped": 3600}),
        ("POST", "/v1/conference-auth", b"http://evil.example.com|300", 200, {"allowed": False, "ttlClamped": 300}),
        ("POST", "/v1/conference-auth", b"http://localhost:8080|10", 200, {"allowed": True, "ttlClamped": 30}),
        ("POST", "/v1/sanitize-text", "Hello GreenChat!".encode("utf-8"), 200, {"clean": True, "flagged": 0, "len": 16}),
        ("POST", "/v1/sanitize-text", "hi\u202Eadmin\x00".encode("utf-8"), 200, {"clean": False, "flagged": 2, "len": 11}),
        ("POST", "/v1/offgrid-key", b"og_key_01-AB|86400", 200, {"valid": True}),
        ("POST", "/v1/offgrid-key", b"short|86400", 200, {"valid": False}),
        ("POST", "/v1/offgrid-key", b"og_key_01-AB|30", 200, {"valid": False}),
        ("GET", "/unknown", b"", 404, {"ok": False, "error": "not_found"}),
    ]
    checked = 0
    for m, t, b, es, ej in cases:
        s, j = req(m, t, b)
        assert s == es and j == ej, (m, t, s, j, es, ej)
        checked += 1
    neg = 0
    assert subprocess.run([ELF], input=b"", env={"PATH": ""}, capture_output=True).returncode == 2; neg += 1
    assert subprocess.run([ELF, "--bogus"], env={"PATH": ""}, capture_output=True).returncode == 2; neg += 1
    assert subprocess.run([ELF, "--selftest", "x"], env={"PATH": ""}, capture_output=True).returncode == 0; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
