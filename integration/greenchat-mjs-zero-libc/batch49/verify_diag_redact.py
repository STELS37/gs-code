#!/usr/bin/env python3
"""Differential parity verifier for batch49 (verify-diag-redact.mjs)."""
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_diag_redact.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True)
    p.stdout = p.stdout.decode("utf-8")
    p.stderr = p.stderr.decode("utf-8")
    return p

CTRL_RE = re.compile(r"[\x00-\x1f\x7f]")
URL_RE = re.compile(r"\b(?:https?|wss?)://[^\s\"'<>]+", re.I)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
BLOB_RE = re.compile(r"[A-Za-z0-9+=_-]{25,}")
PHONE_RE = re.compile(r"(?<![A-Za-z0-9])\+?\d(?:[\s().-]*\d){6,14}(?![A-Za-z0-9])")
DIGITS_RE = re.compile(r"\d{7,}")

def oracle_san(s):
    return re.sub(r"\s+", " ", CTRL_RE.sub(" ", s)).strip()

def oracle_mask(s):
    s = URL_RE.sub("<url>", s)
    s = EMAIL_RE.sub("e***@***", s)
    s = BLOB_RE.sub("<blob>", s)
    s = PHONE_RE.sub("#######", s)
    s = DIGITS_RE.sub("#######", s)
    return s

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    samples = [
        "",
        "   \t\r\n\x07\x1f\x7f   ",
        "Simple error message",
        "  line1\r\n\tline2\x7f  ",
        "Failed fetching https://api.greenchat.cc/v1/users?token=secret123&a=1 now",
        "WS disconnect WSS://relay.example.com:8443/ws/chat/99887766!",
        "Not a url: foohttps://example.com/path",
        'Quoted "http://a.b/c" and <ws://x.y/z> and \'https://k.m/n\'',
        "Contact alice.smith+tag@sub.example.co.uk or bob_99@test.io for help",
        "Not email: @example.com or a@b.c or user@domain.123",
        "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9_abcdef0123456789==",
        "Short token abcdefghijklmnopqrstuvwx (24 chars) vs abcdefghijklmnopqrstuvwxy (25 chars)",
        "Call +1 (650) 555-0199 or +7 999 123-45-67 or 8(800)555.35.35",
        "Order 123456 (6 digits ok) vs 1234567 (7 digits masked) vs 1234567890123456 (16 digits)",
        "Alnum guard: id1234567890 and 1234567890abc",
        "Mixed: user alice@test.org hit https://evil.tld/x?k=1 with +1-202-555-0142 and token ABCDEFGHIJKLMNOPQRSTUVWXYZ012345 and id 987654321",
        "Repeated urls: http://a.io http://b.io ws://c.io wss://d.io",
        "Email with trailing dot: user@example.com. and user@sub.domain.org123",
        "Phone boundary: (+1 415 555 2671) and foo+14155552671bar",
    ]
    checked = 0
    for s in samples:
        res = run("--sanitize", s)
        exp = oracle_san(s)
        assert res.returncode == 0 and res.stdout[:-1] == exp, ("san", s, res.stdout, exp)
        checked += 1
        res = run("--mask", s)
        exp = oracle_mask(s)
        assert res.returncode == 0 and res.stdout[:-1] == exp, ("mask", s, res.stdout, exp)
        checked += 1
        for mc in (0, 10, 32, 300):
            res = run("--redact", str(mc), s)
            exp = oracle_mask(oracle_san(s))[:mc]
            assert res.returncode == 0 and res.stdout[:-1] == exp, ("redact", mc, s, res.stdout, exp)
            checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--redact", "bad", "x").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
