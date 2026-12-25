#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for native_http1_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_http1_core_harness.elf")

ST_INCOMPLETE = 0
ST_OK = 1
ST_INVALID = 2
ST_OVERFLOW = 6

FIELDS = (
    "status", "consumed", "header_end", "body_len",
    "method_start", "method_len", "target_start", "target_len",
    "minor", "headers", "trailers", "has_length",
    "content_length", "has_transfer", "hosts", "body_hash",
)


def fnv32(data: bytes) -> int:
    if not data:
        return 0
    h = 2166136261
    for b in data:
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def req(headers, body=b"", method="POST", target="/echo", version="1.1"):
    hdr = "".join(f"{h}\r\n" for h in headers)
    return f"{method} {target} HTTP/{version}\r\n{hdr}\r\n".encode("latin1") + body


def chunked(parts, extensions=None, trailers=None):
    extensions = extensions or [""] * len(parts)
    trailers = trailers or []
    out = b""
    for i, part in enumerate(parts):
        ext = extensions[i] if i < len(extensions) else ""
        out += f"{len(part):x}{ext}\r\n".encode("latin1") + part + b"\r\n"
    out += b"0\r\n" + "".join(f"{t}\r\n" for t in trailers).encode("latin1") + b"\r\n"
    return out


def run(payload: bytes):
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 64, f"expected 64 bytes, got {len(p.stdout)}"
    vals = struct.unpack("<16I", p.stdout)
    return dict(zip(FIELDS, vals))


def main():
    passed = 0

    # 1. Valid framing cases
    c1 = req(["Host: local"], b"", "GET", "/")
    o = run(c1)
    assert o["status"] == ST_OK and o["consumed"] == len(c1) and o["hosts"] == 1 and o["minor"] == 1
    assert c1[o["method_start"]:o["method_start"] + o["method_len"]] == b"GET"
    assert c1[o["target_start"]:o["target_start"] + o["target_len"]] == b"/"
    passed += 1

    c2 = req(["Host: local", "Content-Length: 5"], b"hello")
    o = run(c2)
    assert o["status"] == ST_OK and o["body_len"] == 5 and o["body_hash"] == fnv32(b"hello")
    passed += 1

    c3 = req(["Host: local", "cOnTeNt-LeNgTh:\t0005 \t", "X-Any: \x80\xff"], b"hello", "PATCH", "/a?x=%00")
    o = run(c3)
    assert o["status"] == ST_OK and o["body_len"] == 5 and o["body_hash"] == fnv32(b"hello")
    passed += 1

    bin_body = bytes([0, 128, 255, 13])
    c4 = req(["Content-Length: 4"], bin_body, "POST", "/binary", "1.0")
    o = run(c4)
    assert o["status"] == ST_OK and o["minor"] == 0 and o["hosts"] == 0 and o["body_hash"] == fnv32(bin_body)
    passed += 1

    c5 = req(["Host: local", "Transfer-Encoding: ChUnKeD"], chunked([b"he", b"llo"]))
    o = run(c5)
    assert o["status"] == ST_OK and o["consumed"] == len(c5) and o["body_hash"] == fnv32(b"hello")
    passed += 1

    cb = bytes([0, 13, 10, 255]) + b"tail"
    c6 = req(["Host: local", "Transfer-Encoding: chunked"], chunked(
        [bytes([0, 13, 10, 255]), b"tail"],
        extensions=[";a=token;other=\"quoted\"", ";flag"],
        trailers=["X-Receipt: exact"],
    ))
    o = run(c6)
    assert o["status"] == ST_OK and o["trailers"] == 1 and o["body_hash"] == fnv32(cb)
    passed += 1

    # Pipelining preserves exact first boundary
    pipe = c2 + b"GET /next HTTP/1.1\r\nHost: next\r\n\r\n"
    o = run(pipe)
    assert o["status"] == ST_OK and o["consumed"] == len(c2) and o["body_hash"] == fnv32(b"hello")
    passed += 1

    # Leading empty CRLF lines
    lead = b"\r\n\r\n" + c1
    o = run(lead)
    assert o["status"] == ST_OK and o["method_start"] == 4
    passed += 1

    # Identical Content-Length values accepted
    for h in [
        ["Content-Length: 5, 05,0005"],
        ["Content-Length: 5", "Content-Length:\t5"],
        ["Content-Length: 0000000000000000000000005"],
    ]:
        o = run(req(["Host: local"] + h, b"hello"))
        assert o["status"] == ST_OK and o["content_length"] == 5 and o["body_hash"] == fnv32(b"hello")
        passed += 1

    # 2. Ambiguous / invalid Content-Length rejected (fail-closed)
    for bad_cl in ["5,6", "5,", "+5", "-1", "5 5", "0x5", "", "\t", ",5", "5.0"]:
        o = run(req(["Host: local", "Content-Length: " + bad_cl], b"hello"))
        assert o["status"] == ST_INVALID and o["consumed"] == 0 and o["body_len"] == 0, bad_cl
        passed += 1

    # Conflicting duplicate Content-Length
    o = run(req(["Host: local", "Content-Length: 5", "Content-Length: 6"], b"hello!"))
    assert o["status"] == ST_INVALID and o["consumed"] == 0
    passed += 1

    # Overflow Content-Length
    for ov in ["4294967296", "99999999999999999999"]:
        o = run(req(["Host: local", "Content-Length: " + ov]))
        assert o["status"] == ST_OVERFLOW and o["consumed"] == 0, ov
        passed += 1

    # 3. Malformed framing & headers rejected
    invalids = [
        b"GET / HTTP/1.1\r\n\r\n",
        b"GET / HTTP/1.1\nHost: x\n\n",
        b"GET / HTTP/1.1\rXHost: x\r\n\r\n",
        b"GET / HTTP/1.1\r\nHost : x\r\n\r\n",
        b"GET / HTTP/1.1\r\n Host: x\r\n\r\n",
        b"GET / HTTP/1.1\r\nHost:x\r\n\tcontinuation\r\n\r\n",
        b"GET / HTTP/1.2\r\nHost:x\r\n\r\n",
        b"GET / HTTP/1.10\r\nHost:x\r\n\r\n",
        b"GET  / HTTP/1.1\r\nHost:x\r\n\r\n",
        b"GE(T / HTTP/1.1\r\nHost:x\r\n\r\n",
        b"GET / HTTP/1.1\r\nHost:x\r\nHost:y\r\n\r\n",
        b"GET / HTTP/1.1\r\nHost:x\r\nX:\x00\r\n\r\n",
        b"GET / HTTP/1.1\r\nHost:x\r\nX:\x7f\r\n\r\n",
    ]
    for inv in invalids:
        o = run(inv)
        assert o["status"] == ST_INVALID and o["consumed"] == 0 and o["body_len"] == 0, inv
        passed += 1

    # Invalid Transfer-Encoding values & CL+TE smuggling
    for te in ["chunked,chunked", "chunked, gzip", "", "identity", "chunked;bad=1"]:
        o = run(req(["Host: local", "Transfer-Encoding: " + te]))
        assert o["status"] == ST_INVALID and o["consumed"] == 0, te
        passed += 1

    o = run(req(["Host: local", "Content-Length: 5", "Transfer-Encoding: chunked"], b"hello"))
    assert o["status"] == ST_INVALID and o["consumed"] == 0
    passed += 1

    # Incomplete request
    o = run(b"GET / HTTP/1.1\r\nHost: local\r\n")
    assert o["status"] == ST_INCOMPLETE and o["consumed"] == 0
    passed += 1

    # Protocol fail-closed checks
    p_empty = subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""})
    assert p_empty.returncode == 3
    p_argv = subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""})
    assert p_argv.returncode == 4
    passed += 2

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
