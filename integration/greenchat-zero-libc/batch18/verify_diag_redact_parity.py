#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_greenchat_diag_redact.elf."""
import json
import os
import re
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_diag_redact.elf")

URL_RE = re.compile(r"\b(?:https?|wss?)://[^\s\"'<>]+", re.IGNORECASE)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
BLOB_RE = re.compile(r"[A-Za-z0-9+=_-]{25,}")
PHONE_RE = re.compile(r"(?<![A-Za-z0-9])\+?[\d](?:[\s().-]*\d){6,14}(?![A-Za-z0-9])")
DIGITS_RE = re.compile(r"\d{7,}")


def run_elf(args):
    return subprocess.run([ELF] + args, text=True, capture_output=True, env={}, timeout=10)


def ref_sanitize(s):
    s = re.sub(r"[\x00-\x1f\x7f\s]+", " ", s)
    return s.strip()


def ref_mask(s):
    s = URL_RE.sub("<url>", s)
    s = EMAIL_RE.sub("e***@***", s)
    s = BLOB_RE.sub("<blob>", s)
    s = PHONE_RE.sub("#######", s)
    s = DIGITS_RE.sub("#######", s)
    return s


def main():
    passed = 0
    total = 0

    def check(cond, msg):
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL: {msg}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    # 1. --selftest
    r = run_elf(["--selftest"])
    check(r.returncode == 0 and json.loads(r.stdout) == {"ok": True, "selftest": 6}, f"selftest: {r.stdout}")

    # 2. --sanitize
    san_cases = [
        "",
        "   ",
        "hello world",
        "  hi\t\n  there  ",
        "a\x07b\x1fc\x7fd",
        "\t\r\nfoo   bar\t\tbaz\n",
    ]
    for s in san_cases:
        exp = ref_sanitize(s)
        r = run_elf(["--sanitize", s])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == {"status": 0, "text": exp}, f"sanitize {s!r}: got={got} exp={exp!r}")

    # 3. --mask
    mask_cases = [
        "plain diagnostic message",
        "visit https://example.com/a?b=1 now",
        "ws://localhost:8080/chat and WSS://api.greenchat.io/v1",
        "noturlfoohttps://example.com",
        "quoted \"http://a.b/c\" ok",
        "mail alice.bob+1@sub.example.org!",
        "bad a@b or a@b.c",
        "tok ABCDEFGHIJKLMNOPQRSTUVWXYZ0123",
        "short 123456789012345678901234",  # 24 chars -> NOT blob, IS digits
        "call +1 (555) 123-4567 ok",
        "shortnum 123-456 ok",
        "id 123456789 end",
        "6dig 123456 ok",
        "mix https://x.io u@dom.com +44-20-7946-0958 ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    ]
    for s in mask_cases:
        exp = ref_mask(s)
        r = run_elf(["--mask", s])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == {"status": 0, "text": exp}, f"mask {s!r}: got={got} exp={exp!r}")

    # 4. --redact with truncation
    redact_cases = [
        ("  mail bob@example.com at https://a.b/c  ", 100),
        ("  mail bob@example.com at https://a.b/c  ", 12),
        ("  call +1 555 123 4567\n\ttoken ABCDEFGHIJKLMNOPQRSTUVWXYZ  ", 20),
        ("hello", 0),
    ]
    for s, mx in redact_cases:
        exp = ref_mask(ref_sanitize(s))[:mx]
        r = run_elf(["--redact", s, str(mx)])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == {"status": 0, "text": exp}, f"redact {s!r}/{mx}: got={got} exp={exp!r}")

    # 5. Negative fail-closed tests
    for args in [
        [],
        ["--unknown"],
        ["--sanitize"],
        ["--mask"],
        ["--redact", "hi"],
        ["--redact", "hi", "notanumber"],
        ["--redact", "hi", "-1"],
    ]:
        r = run_elf(args)
        got = json.loads(r.stdout)
        check(r.returncode == 1 and got["status"] == 2, f"neg {args}: rc={r.returncode} out={r.stdout}")

    print(f"GREENCHAT_DIAG_REDACT_PARITY_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
