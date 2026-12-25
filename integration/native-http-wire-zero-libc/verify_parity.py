#!/usr/bin/env python3
"""Differential parity & fail-closed tests for gs_http1_wire_codec.elf."""
import base64
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_http1_wire_codec.elf")

passed = 0
failed = 0

def run_elf(args, data: bytes):
    return subprocess.run(
        [ELF, *args],
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=10,
    )

def check(name: str, ok: bool, detail: str = ""):
    global passed, failed
    if ok:
        passed += 1
    else:
        failed += 1
        print(f"FAIL: {name}: {detail}", file=sys.stderr)

def b64u_py(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")

binary_fixture = "GS native transport: Русский 中文 🌍\x00".encode("utf-8") + bytes(range(256))
for i, sample in enumerate([
    b"", b"a", b"ab", b"abc", b"abcd", b"abcde",
    b"\x00", b"\xff", b"\xfe\xff", b"\xfb\xff\xbf",
    binary_fixture,
]):
    exp = b64u_py(sample).encode("ascii")
    r_enc = run_elf(["b64url-encode"], sample)
    check(f"b64url_enc_{i}", r_enc.returncode == 0 and r_enc.stdout == exp, f"rc={r_enc.returncode} got={r_enc.stdout!r}")
    r_dec = run_elf(["b64url-decode"], exp)
    check(f"b64url_dec_{i}", r_dec.returncode == 0 and r_dec.stdout == sample, f"rc={r_dec.returncode}")

r1 = run_elf(["b64url-encode"], binary_fixture)
r2 = run_elf(["b64url-encode"], binary_fixture)
check("det_b64url_encode", r1.returncode == 0 and r1.stdout == r2.stdout, "non-deterministic stdout")

for name, bad in [
    ("b64u_bad_len_1", b"a"),
    ("b64u_bad_len_5", b"abcde"),
    ("b64u_bad_pad", b"YQ=="),
    ("b64u_bad_plus", b"ab+d"),
    ("b64u_bad_slash", b"ab/d"),
    ("b64u_bad_non_canonical_2", b"AB"),
    ("b64u_bad_non_canonical_3", b"ABB"),
]:
    r = run_elf(["b64url-decode"], bad)
    check(name, r.returncode == 20, f"expected 20 got {r.returncode}")

req_fixed = (
    b"POST /encode?format=base64url HTTP/1.1\r\n"
    b"Host: 127.0.0.1\r\n"
    b"Content-Type: application/octet-stream\r\n"
    + f"Content-Length: {len(binary_fixture)}\r\n\r\n".encode("ascii")
    + binary_fixture
)
rf = run_elf(["parse-http1"], req_fixed)
jf = json.loads(rf.stdout.decode("utf-8"))
check("http1_fixed_binary", rf.returncode == 0 and jf["status"] == "ok" and jf["body_bytes"] == len(binary_fixture) and jf["body_b64url"] == b64u_py(binary_fixture) and jf["close"] == 0 and jf["chunked"] == 0 and jf["consumed"] == len(req_fixed), repr(jf))

req_empty = b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 0\r\n\r\n"
re_ = run_elf(["parse-http1"], req_empty)
je = json.loads(re_.stdout.decode("utf-8"))
check("http1_empty_body", re_.returncode == 0 and je["body_bytes"] == 0 and je["body_b64url"] == "" and je["consumed"] == len(req_empty), repr(je))

one = b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1\r\n\r\na"
two = b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1\r\nConnection: close\r\n\r\nb"
rp1 = run_elf(["parse-http1"], one + two)
jp1 = json.loads(rp1.stdout.decode("utf-8"))
check("http1_pipeline_1", rp1.returncode == 0 and jp1["consumed"] == len(one) and jp1["close"] == 0 and jp1["body_b64url"] == "YQ", repr(jp1))
rp2 = run_elf(["parse-http1"], (one + two)[jp1["consumed"]:])
jp2 = json.loads(rp2.stdout.decode("utf-8"))
check("http1_pipeline_2", rp2.returncode == 0 and jp2["consumed"] == len(two) and jp2["close"] == 1 and jp2["body_b64url"] == "Yg", repr(jp2))

p1, p2, p3 = binary_fixture[:1], binary_fixture[1:17], binary_fixture[17:]
req_chunked = (
    b"POST /encode?format=base64url HTTP/1.1\r\n"
    b"Host: 127.0.0.1\r\n"
    b"Transfer-Encoding: chunked\r\n"
    b"Trailer: X-Checksum\r\n\r\n"
    + f"{len(p1):x};ext=1\r\n".encode("ascii") + p1 + b"\r\n"
    + f"{len(p2):x}\r\n".encode("ascii") + p2 + b"\r\n"
    + f"{len(p3):x}\r\n".encode("ascii") + p3 + b"\r\n"
    + b"0\r\nX-Checksum: fixture\r\n\r\n"
)
rc_ = run_elf(["parse-http1"], req_chunked)
jc = json.loads(rc_.stdout.decode("utf-8"))
check("http1_chunked_trailers", rc_.returncode == 0 and jc["chunked"] == 1 and jc["trailers"] == 1 and jc["body_bytes"] == len(binary_fixture) and jc["body_b64url"] == b64u_py(binary_fixture) and jc["consumed"] == len(req_chunked), repr(jc))

req_dup_same = b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\nContent-Length: 2\r\n\r\nhi"
rd = run_elf(["parse-http1"], req_dup_same)
jd = json.loads(rd.stdout.decode("utf-8"))
check("http1_dup_cl_same", rd.returncode == 0 and jd["body_bytes"] == 2, repr(jd))

rc2 = run_elf(["parse-http1"], req_chunked)
check("det_parse_http1", rc_.stdout == rc2.stdout, "non-deterministic parse-http1")

neg_cases = [
    ("smuggle_cl_and_te", b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n", 10),
    ("smuggle_conflicting_cl", b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1\r\nContent-Length: 2\r\n\r\nab", 10),
    ("missing_host_11", b"GET / HTTP/1.1\r\n\r\n", 11),
    ("incomplete_headers", b"GET / HTTP/1.1\r\nHost: x\r\n", 2),
    ("incomplete_body", b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nab", 2),
    ("incomplete_chunk", b"POST / HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nab", 2),
    ("bad_chunk_hex", b"POST / HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n\r\n", 12),
    ("bad_chunk_term", b"POST / HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n1\r\nab0\r\n\r\n", 12),
    ("unsupported_te", b"POST / HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: gzip\r\n\r\n", 12),
    ("bare_lf_reqline", b"GET / HTTP/1.1\nHost: x\r\n\r\n", 13),
    ("space_before_colon", b"GET / HTTP/1.1\r\nHost : x\r\n\r\n", 13),
    ("bad_version", b"GET / HTTP/2.0\r\nHost: x\r\n\r\n", 13),
    ("bad_method", b"G(T / HTTP/1.1\r\nHost: x\r\n\r\n", 13),
    ("bad_cl_sign", b"POST / HTTP/1.1\r\nHost: x\r\nContent-Length: +1\r\n\r\na", 13),
    ("unknown_subcmd", b"", 1),
]
for name, payload, expected_rc in neg_cases:
    args = ["bogus"] if name == "unknown_subcmd" else ["parse-http1"]
    r = run_elf(args, payload)
    check(name, r.returncode == expected_rc, f"expected {expected_rc} got {r.returncode} out={r.stdout!r}")

print(f"PARITY_RESULT passed={passed} failed={failed} DET=true")
sys.exit(0 if failed == 0 else 1)
