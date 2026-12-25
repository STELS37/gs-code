#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_totp.elf.

Compares the standalone zero-libc ELF64 binary (invoked with env -i PATH="")
against Python stdlib RFC 4648 / RFC 4226 / RFC 6238 reference implementations
matching /srv/projects/green_chat/server/src/core/totp.ts.
"""
import base64
import hashlib
import hmac
import json
import os
import random
import struct
import subprocess
import urllib.parse

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_totp.elf")
PERIOD_SEC = 30


def py_hotp(secret: bytes, counter: int) -> str:
    msg = struct.pack(">Q", counter)
    mac = hmac.new(secret, msg, hashlib.sha1).digest()
    off = mac[-1] & 0x0F
    code = (
        ((mac[off] & 0x7F) << 24)
        | ((mac[off + 1] & 0xFF) << 16)
        | ((mac[off + 2] & 0xFF) << 8)
        | (mac[off + 3] & 0xFF)
    ) % 1_000_000
    return f"{code:06d}"


def py_b32_decode(s: str) -> bytes:
    clean = "".join(s.split()).upper().rstrip("=")
    pad = "=" * ((8 - len(clean) % 8) % 8)
    return base64.b32decode(clean + pad, casefold=False)


def py_verify_step(secret_b32: str, code: str, window: int, at_sec: int):
    t = code.strip()
    if len(t) != 6 or not t.isdigit():
        return None
    sec = py_b32_decode(secret_b32)
    base = at_sec // PERIOD_SEC
    for i in range(window, -window - 1, -1):
        s = base + i
        if s < 0:
            continue
        if hmac.compare_digest(py_hotp(sec, s), t):
            return s
    return None


def run_elf(args: list):
    proc = subprocess.run([ELF] + args, env={"PATH": ""}, capture_output=True, text=True, check=False)
    try:
        obj = json.loads(proc.stdout.strip())
    except Exception as exc:
        raise AssertionError(f"invalid JSON (rc={proc.returncode}): {proc.stdout!r} err={proc.stderr!r}") from exc
    return proc.returncode, obj


def main():
    passed = 0

    # 1. RFC 4226 Appendix D HOTP vectors (counters 0..9)
    rfc_b32 = base64.b32encode(b"12345678901234567890").decode("ascii")
    rfc_hotp = [
        "755224", "287082", "359152", "969429", "338314",
        "254676", "287922", "162583", "399871", "520489",
    ]
    for c, exp in enumerate(rfc_hotp):
        rc, out = run_elf(["--hotp", rfc_b32, str(c)])
        assert rc == 0 and out["ok"] is True and out["code"] == exp and out["counter"] == c
        passed += 1

    # 2. RFC 6238 Appendix B TOTP SHA-1 vectors
    rfc_totp = [
        (59, "287082"),
        (1111111109, "081804"),
        (1111111111, "050471"),
        (1234567890, "005924"),
        (2000000000, "279037"),
        (20000000000, "353130"),
    ]
    for ts, exp in rfc_totp:
        rc, out = run_elf(["--code", rfc_b32, str(ts)])
        assert rc == 0 and out["ok"] is True and out["code"] == exp and out["step"] == ts // 30
        rc, vout = run_elf(["--verify-step", rfc_b32, exp, "1", str(ts)])
        assert rc == 0 and vout["ok"] is True and vout["step"] == ts // 30
        passed += 2

    # 3. Base32 decode parity (case-insensitive, padding, whitespace)
    for s in [
        "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
        "gezd gnbv gy3t qojq\tgezd gnbv gy3t qojq====",
        "JBSWY3DPEHPK3PXP",
        "MFRGGZDFMZTWQ2LK",
    ]:
        exp_hex = py_b32_decode(s).hex()
        rc, out = run_elf(["--b32-decode", s])
        assert rc == 0 and out["ok"] is True and out["hex"] == exp_hex
        passed += 1

    # 4. Deterministic fuzz: 80 random secrets/timestamps/windows (verify-step + code)
    rng = random.Random(0x7079B11C)
    for _ in range(80):
        raw_len = rng.choice([10, 16, 20, 32])
        raw = bytes(rng.randrange(256) for _ in range(raw_len))
        b32 = base64.b32encode(raw).decode("ascii").rstrip("=")
        ts = rng.randint(0, 2_500_000_000)
        win = rng.randint(0, 3)
        exp_code = py_hotp(raw, ts // PERIOD_SEC)
        rc, cout = run_elf(["--code", b32, str(ts)])
        assert rc == 0 and cout["code"] == exp_code
        # Test exact window hit (shifted by random delta in [-win, win])
        delta = rng.randint(-win, win)
        target_step = max(0, (ts // PERIOD_SEC) + delta)
        target_code = py_hotp(raw, target_step)
        exp_step = py_verify_step(b32, target_code, win, ts)
        rc, vout = run_elf(["--verify-step", b32, target_code, str(win), str(ts)])
        assert rc == 0 and vout["ok"] is True and vout["step"] == exp_step
        passed += 1

    # 5. otpauth:// URL parity
    issuer = "GreenChat"
    account = "alice@greenchat.io"
    rc, uout = run_elf(["--otpauth", issuer, account, rfc_b32])
    exp_label = urllib.parse.quote(f"{issuer}:{account}", safe="")
    exp_params = urllib.parse.urlencode({
        "secret": rfc_b32,
        "issuer": issuer,
        "algorithm": "SHA1",
        "digits": "6",
        "period": "30",
    })
    assert rc == 0 and uout["ok"] is True and uout["url"] == f"otpauth://totp/{exp_label}?{exp_params}"
    passed += 1

    # 6. Negative fail-closed tests
    neg_cases = [
        ("missing_cmd", []),
        ("unknown_cmd", ["--nope"]),
        ("bad_b32", ["--b32-decode", "INVALID!189"]),
        ("bad_b32_verify", ["--verify-step", "BAD*01", "123456", "1", "1000"]),
        ("short_code", ["--verify-step", rfc_b32, "12345", "1", "59"]),
        ("alpha_code", ["--verify-step", rfc_b32, "12345a", "1", "59"]),
        ("wrong_code", ["--verify-step", rfc_b32, "000000", "1", "59"]),
        ("out_of_window", ["--verify-step", rfc_b32, "359152", "0", "59"]),
        ("neg_timestamp", ["--code", rfc_b32, "-1"]),
        ("bad_window", ["--verify-step", rfc_b32, "287082", "11", "59"]),
        ("neg_counter", ["--hotp", rfc_b32, "-5"]),
    ]
    for label, args in neg_cases:
        rc, out = run_elf(args)
        assert rc != 0 and out["ok"] is False, f"negative case {label} unexpectedly passed: {rc} {out}"
        passed += 1

    print(f"GREENCHAT_TOTP_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
