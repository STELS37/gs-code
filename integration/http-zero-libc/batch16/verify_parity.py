#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch16_validators.elf")
CLEAN_ENV = {"PATH": ""}

passed = 0
failed = 0

def run_elf(args, data=b""):
    return subprocess.run(
        [ELF] + args,
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=CLEAN_ENV,
    )

def parse_http(raw):
    head, body = raw.split(b"\r\n\r\n", 1)
    status_line = head.split(b"\r\n", 1)[0].decode("ascii")
    code = int(status_line.split(" ")[1])
    return code, body.decode("utf-8")

def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {name}: {detail}", file=sys.stderr)

# Synthetic valid image headers
png_hdr = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", 640, 480) + b"\x08\x02\x00\x00\x00"
gif_hdr = b"GIF89a" + struct.pack("<HH", 320, 200)
jpeg_hdr = b"\xff\xd8\xff\xc0" + struct.pack(">HBHH", 11, 8, 720, 1280) + b"\x03\x01\x11\x00"
vp8x_hdr = b"RIFF\x00\x00\x00\x00WEBPVP8X" + b"\x0a\x00\x00\x00" + b"\x00\x00\x00\x00" + struct.pack("<I", 199)[:3] + struct.pack("<I", 99)[:3]

# 1. All 11 greenchat-guard-hub.gs routes + 404 + 400 + 422
hub_cases = [
    ("GET", "/health", b"", 200, '{"ok":true,"service":"greenchat-guard-hub","version":2,"routes":11,"runtime":"gs-elf"}'),
    ("HEAD", "/health", b"", 200, ""),
    ("GET", "/nope", b"", 404, '{"ok":false,"error":"not_found"}'),
    ("POST", "/v1/imagesize", png_hdr, 200, '{"ok":true,"width":640,"height":480}'),
    ("POST", "/v1/imagesize", gif_hdr, 200, '{"ok":true,"width":320,"height":200}'),
    ("POST", "/v1/imagesize", jpeg_hdr, 200, '{"ok":true,"width":1280,"height":720}'),
    ("POST", "/v1/imagesize", vp8x_hdr, 200, '{"ok":true,"width":200,"height":100}'),
    ("POST", "/v1/imagesize", b"not-an-image", 422, '{"ok":false,"error":"invalid_image"}'),
    ("POST", "/v1/netguard", b"127.0.0.1", 200, '{"forbidden":true}'),
    ("POST", "/v1/netguard", b"::1", 200, '{"forbidden":true}'),
    ("POST", "/v1/netguard", b"::ffff:10.0.0.1", 200, '{"forbidden":true}'),
    ("POST", "/v1/netguard", b"8.8.8.8", 200, '{"forbidden":false}'),
    ("POST", "/v1/netguard", b"2001:4860:4860::8888", 200, '{"forbidden":false}'),
    ("POST", "/v1/netguard", b"bad-ip", 200, '{"forbidden":true}'),
    ("POST", "/v1/fee-split", b"gcoin:15000", 200, '{"toFees":12500,"toRevenue":2500}'),
    ("POST", "/v1/fee-split", b"stable:10000", 200, '{"toFees":8000,"toRevenue":2000}'),
    ("POST", "/v1/fee-split", b"demo:500", 200, '{"toFees":500,"toRevenue":0}'),
    ("POST", "/v1/fee-split", b"bad", 400, '{"ok":false,"error":"bad_request"}'),
    ("POST", "/v1/yield-eligibility", b"100:50:90:1:0", 200, '{"eligible":true,"tier":3,"reason":0}'),
    ("POST", "/v1/yield-eligibility", b"100:50:30:1:0", 200, '{"eligible":true,"tier":2,"reason":0}'),
    ("POST", "/v1/yield-eligibility", b"100:50:10:1:0", 200, '{"eligible":true,"tier":1,"reason":0}'),
    ("POST", "/v1/yield-eligibility", b"100:50:10:1:1", 200, '{"eligible":false,"tier":0,"reason":1}'),
    ("POST", "/v1/yield-eligibility", b"100:50:10:0:0", 200, '{"eligible":false,"tier":0,"reason":2}'),
    ("POST", "/v1/yield-eligibility", b"10:50:10:1:0", 200, '{"eligible":false,"tier":0,"reason":3}'),
    ("POST", "/v1/yield-eligibility", b"100:50:3:1:0", 200, '{"eligible":false,"tier":0,"reason":4}'),
    ("POST", "/v1/yield-eligibility", b"1:2:3", 400, '{"ok":false,"error":"bad_request"}'),
    ("POST", "/v1/evm-fees", b"10:50:5:100:10000", 200, '{"ok":true,"effectiveGasPrice":15,"maxCost":5000}'),
    ("POST", "/v1/evm-fees", b"10:50:5:100:4000", 200, '{"ok":false,"effectiveGasPrice":15,"maxCost":5000}'),
    ("POST", "/v1/evm-fees", b"50:10:5:100:0", 200, '{"ok":false,"effectiveGasPrice":0,"maxCost":0}'),
    ("POST", "/v1/economic-policy", b"1:1:1000:500", 200, '{"parSwap":true,"fee":0,"net":1000}'),
    ("POST", "/v1/economic-policy", b"1:0:1000:250", 200, '{"parSwap":false,"fee":25,"net":975}'),
    ("POST", "/v1/economic-policy", b"1:0:1000:10001", 400, '{"ok":false,"error":"bad_request"}'),
    ("POST", "/v1/social-media", b"1:1080:1920:5000:1024", 200, '{"ok":true,"aspectOk":true}'),
    ("POST", "/v1/social-media", b"2:100:3000:1000:1024", 200, '{"ok":false,"aspectOk":false}'),
    ("POST", "/v1/social-media", b"1:100:100:500:1024", 200, '{"ok":false,"aspectOk":true}'),
    ("POST", "/v1/conference-auth", b"https://meet.example/room|600", 200, '{"allowed":true,"ttlClamped":600}'),
    ("POST", "/v1/conference-auth", b"http://localhost:3000|5", 200, '{"allowed":true,"ttlClamped":30}'),
    ("POST", "/v1/conference-auth", b"http://127.0.0.1:8080|99999", 200, '{"allowed":true,"ttlClamped":3600}'),
    ("POST", "/v1/conference-auth", b"http://evil.example/x|60", 200, '{"allowed":false,"ttlClamped":60}'),
    ("POST", "/v1/conference-auth", b"missingpipe", 400, '{"ok":false,"error":"bad_request"}'),
    ("POST", "/v1/sanitize-text", b"hello\nworld", 200, '{"clean":true,"flagged":0,"len":11}'),
    ("POST", "/v1/sanitize-text", b"a\x00b\u202ec".encode("utf-8") if False else b"a\x00b\xe2\x80\xaec", 200, '{"clean":false,"flagged":2,"len":7}'),
    ("POST", "/v1/offgrid-key", b"key_01-ok|3600", 200, '{"valid":true}'),
    ("POST", "/v1/offgrid-key", b"short|3600", 200, '{"valid":false}'),
    ("POST", "/v1/offgrid-key", b"key_01-ok|59", 200, '{"valid":false}'),
    ("POST", "/v1/offgrid-key", b"bad$key|3600", 200, '{"valid":false}'),
    ("POST", "/v1/offgrid-key", b"nopipe", 400, '{"ok":false,"error":"bad_request"}'),
]
for i, (m, t, body, exp_code, exp_body) in enumerate(hub_cases):
    r = run_elf(["guard-hub-route", m, t], body)
    if r.returncode != 0:
        check(f"hub[{i}]", False, f"rc={r.returncode} err={r.stderr!r}")
        continue
    code, jbody = parse_http(r.stdout)
    check(f"hub[{i}] {m} {t}", code == exp_code and jbody == exp_body,
          f"got=({code}, {jbody!r}) exp=({exp_code}, {exp_body!r})")

# 2. greenchat-http-service.gs health
r = run_elf(["http-service-health"])
code, jbody = parse_http(r.stdout)
check("http-service-health", r.returncode == 0 and code == 200 and
      jbody == '{"ok":true,"service":"greenchat-native-guard","runtime":"gs-elf"}', f"got=({code}, {jbody!r})")

# 3. unread.gs mark_read cursor & targeted privacy
mr_cases = [
    ([100, 150, 0, 0, 1, 0, 0], "100 0"),
    ([200, 150, 0, 0, 1, 0, 0], "150 0"),
    ([50, 150, 1, 120, 1, 0, 0], "120 0"),
    ([50, 150, 1, 200, 1, 0, 0], "150 0"),
    ([10, 20, 0, 0, 0, 0, 0], "10 1"),
    ([10, 20, 0, 0, 1, 1, 0], "10 1"),
    ([10, 20, 0, 0, 1, 0, 1], "10 1"),
    ([9007199254740992, 100, 0, 0, 1, 0, 0], "-1 -1"),
]
for i, (args, exp) in enumerate(mr_cases):
    r = run_elf(["unread-mark-read-cursor"] + [str(x) for x in args])
    check(f"unread-mark-read[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"got={r.stdout!r} exp={exp!r}")

# 4. unread.gs badge inclusion-exclusion
badge_cases = [
    ([12, 5, 2, 3, 4], "12 6 4"),
    ([0, 0, 0, 2, 0], "0 2 0"),
    ([7, 3, 3, 3, 1], "7 3 1"),
]
for i, (args, exp) in enumerate(badge_cases):
    r = run_elf(["unread-badge"] + [str(x) for x in args])
    check(f"unread-badge[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"got={r.stdout!r} exp={exp!r}")

# 5. Negative fail-closed CLI tests
neg_cases = [
    ([], b""),
    (["unknown-cmd"], b""),
    (["guard-hub-route", "GET"], b""),
    (["http-service-health", "extra"], b""),
    (["unread-mark-read-cursor", "1", "2"], b""),
    (["unread-badge", "10", "1", "5", "0", "0"], b""),  # overlap > chats
    (["unread-badge", "a", "1", "0", "0", "0"], b""),
]
for i, (args, data) in enumerate(neg_cases):
    r = run_elf(args, data)
    check(f"neg[{i}]", r.returncode != 0, f"expected nonzero rc for {args}, got {r.returncode}")

total = passed + failed
print(f"PARITY_RESULT {passed}/{total} PASS (failed={failed})")
sys.exit(0 if failed == 0 else 1)
