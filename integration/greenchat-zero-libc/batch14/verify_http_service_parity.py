#!/usr/bin/env python3
"""Differential HTTP/1.1 stdio parity + negative fail-closed suite for gs_greenchat_http_service.elf.

Mirrors the exact stdio HTTP/1.1 request/response checks from
integration/greenchat/verify-greenchat-http-service.mjs under env -i PATH="".
"""
import json
import os
import struct
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_http_service.elf")


def make_png(w, h):
    b = bytearray(24)
    b[0:8] = bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
    struct.pack_into(">I", b, 8, 13)
    b[12:16] = b"IHDR"
    struct.pack_into(">II", b, 16, w, h)
    return bytes(b)


def make_gif(w, h):
    b = bytearray(10)
    b[0:6] = b"GIF89a"
    struct.pack_into("<HH", b, 6, w, h)
    return bytes(b)


def make_jpeg(w, h):
    return bytes([
        0xFF, 0xD8, 0xFF, 0xC0, 0x00, 0x0B, 0x08,
        (h >> 8) & 0xFF, h & 0xFF,
        (w >> 8) & 0xFF, w & 0xFF,
        0x01, 0x01, 0x11, 0x00, 0xFF, 0xD9,
    ])


def send_http(method: str, target: str, body: bytes = b""):
    req = (
        f"{method} {target} HTTP/1.1\r\n"
        f"Host: 127.0.0.1\r\n"
        f"Content-Length: {len(body)}\r\n"
        f"Connection: close\r\n\r\n"
    ).encode("ascii") + body
    proc = subprocess.run([ELF], input=req, env={"PATH": ""}, capture_output=True, check=False)
    assert proc.returncode == 0, f"unexpected rc={proc.returncode} err={proc.stderr!r}"
    sep = proc.stdout.index(b"\r\n\r\n")
    head = proc.stdout[:sep].decode("ascii")
    status = int(head.split("\r\n", 1)[0].split(" ", 2)[1])
    raw_body = proc.stdout[sep + 4:].decode("utf-8")
    return status, json.loads(raw_body)


def main():
    passed = 0

    # 1. GET /health
    st, js = send_http("GET", "/health")
    assert st == 200 and js == {"ok": True, "service": "greenchat-native-guard", "runtime": "gs-elf"}
    passed += 1

    # 2. POST /v1/imagesize (PNG, GIF, JPEG, invalid)
    for body, exp_st, exp_js in [
        (make_png(1920, 1080), 200, {"ok": True, "width": 1920, "height": 1080}),
        (make_gif(320, 240), 200, {"ok": True, "width": 320, "height": 240}),
        (make_jpeg(800, 600), 200, {"ok": True, "width": 800, "height": 600}),
        (b"not-an-image", 422, {"ok": False, "error": "invalid_image"}),
        (make_png(0, 100), 422, {"ok": False, "error": "invalid_image"}),
        (b"", 422, {"ok": False, "error": "invalid_image"}),
    ]:
        st, js = send_http("POST", "/v1/imagesize", body)
        assert st == exp_st and js == exp_js, f"{st} {js}"
        passed += 1

    # 3. POST /v1/netguard (IPv4, IPv6, %zone, ::ffff:v4, fail-closed)
    for ip, exp in [
        ("127.0.0.1", True),
        ("169.254.169.254", True),
        ("10.0.0.5", True),
        ("192.168.1.1", True),
        ("::ffff:10.0.0.1", True),
        ("::ffff:8.8.8.8", False),
        ("::1", True),
        ("::", True),
        ("fc00::1", True),
        ("fe80::1%eth0", True),
        ("ff02::1", True),
        ("2001:db8::1", True),
        ("8.8.8.8", False),
        ("1.1.1.1", False),
        ("2001:4860:4860::8888%eth0", False),
        ("not-an-ip", True),
        ("", True),
    ]:
        st, js = send_http("POST", "/v1/netguard", ip.encode("utf-8"))
        assert st == 200 and js == {"forbidden": exp}, f"netguard({ip}) -> {st} {js}"
        passed += 1

    # 4. POST /v1/fee-split
    for body, exp_st, exp_js in [
        ("gcoin:1500000", 200, {"toFees": 1250000, "toRevenue": 250000}),
        ("gcoin:1", 200, {"toFees": 1, "toRevenue": 0}),
        ("stable:1000000", 200, {"toFees": 800000, "toRevenue": 200000}),
        ("demo:999999", 200, {"toFees": 999999, "toRevenue": 0}),
        ("bad", 400, {"ok": False, "error": "invalid_input"}),
        ("unknown:100", 400, {"ok": False, "error": "invalid_input"}),
        ("gcoin:-5", 400, {"ok": False, "error": "invalid_input"}),
    ]:
        st, js = send_http("POST", "/v1/fee-split", body.encode("utf-8"))
        assert st == exp_st and js == exp_js, f"fee-split({body}) -> {st} {js}"
        passed += 1

    # 5. 404 & malformed HTTP 400
    st, js = send_http("GET", "/nope")
    assert st == 404 and js == {"ok": False, "error": "not_found"}
    passed += 1

    st, js = send_http("POST", "/health")
    assert st == 404
    passed += 1

    proc = subprocess.run([ELF], input=b"GARBAGE_NO_CRLF", env={"PATH": ""}, capture_output=True, check=False)
    assert proc.returncode == 0 and proc.stdout.startswith(b"HTTP/1.1 400 Bad Request\r\n")
    passed += 1

    print(f"GREENCHAT_HTTP_SERVICE_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
