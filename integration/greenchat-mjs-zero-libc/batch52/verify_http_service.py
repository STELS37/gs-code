#!/usr/bin/env python3
"""Differential parity verifier for batch52 (verify-greenchat-http-service.mjs)."""
import json, os, struct, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_http_service.elf")

def req(method, target, body=b""):
    head = f"{method} {target} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode("ascii")
    p = subprocess.run([ELF], input=head + body, env={"PATH": ""}, capture_output=True)
    assert p.returncode == 0, p.stderr
    idx = p.stdout.index(b"\r\n\r\n")
    status = int(p.stdout[:idx].split(b"\r\n")[0].split(b" ")[1])
    return status, json.loads(p.stdout[idx+4:].decode("utf-8"))

def make_png(w, h):
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", w, h) + b"\x08\x02\x00\x00\x00"

def make_gif(w, h):
    return b"GIF89a" + struct.pack("<HH", w, h)

def make_jpeg(w, h):
    return bytes([0xff,0xd8,0xff,0xc0,0x00,0x0b,0x08,(h>>8)&0xff,h&0xff,(w>>8)&0xff,w&0xff,1,1,0x11,0,0xff,0xd9])

def main():
    r = subprocess.run([ELF, "--selftest"], env={"PATH": ""}, capture_output=True, text=True)
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr
    cases = [
        ("GET", "/health", b"", 200, {"ok": True, "service": "greenchat-native-guard", "runtime": "gs-elf"}),
        ("POST", "/v1/imagesize", make_png(1920, 1080), 200, {"ok": True, "width": 1920, "height": 1080}),
        ("POST", "/v1/imagesize", make_gif(320, 240), 200, {"ok": True, "width": 320, "height": 240}),
        ("POST", "/v1/imagesize", make_jpeg(800, 600), 200, {"ok": True, "width": 800, "height": 600}),
        ("POST", "/v1/imagesize", b"not-an-image", 422, {"ok": False, "error": "invalid_image"}),
        ("POST", "/v1/netguard", b"127.0.0.1", 200, {"forbidden": True}),
        ("POST", "/v1/netguard", b"169.254.169.254", 200, {"forbidden": True}),
        ("POST", "/v1/netguard", b"::ffff:10.0.0.1", 200, {"forbidden": True}),
        ("POST", "/v1/netguard", b"8.8.8.8", 200, {"forbidden": False}),
        ("POST", "/v1/netguard", b"2001:4860:4860::8888%eth0", 200, {"forbidden": False}),
        ("POST", "/v1/netguard", b"not-an-ip", 200, {"forbidden": True}),
        ("POST", "/v1/fee-split", b"gcoin:1500000", 200, {"toFees": 1250000, "toRevenue": 250000}),
        ("POST", "/v1/fee-split", b"stable:1000000", 200, {"toFees": 800000, "toRevenue": 200000}),
        ("POST", "/v1/fee-split", b"demo:999999", 200, {"toFees": 999999, "toRevenue": 0}),
        ("POST", "/v1/fee-split", b"bad", 400, {"ok": False, "error": "bad_fee_split"}),
        ("GET", "/nope", b"", 404, {"ok": False, "error": "not_found"}),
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
