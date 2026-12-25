#!/usr/bin/env python3
import hashlib
import json
import os
import re
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch14_validators.elf")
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

def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {name}: {detail}", file=sys.stderr)

# Reference implementations matching diag-redact.gs, crypto-stream.gs, reaction-policy-json.gs
JS_WS_RE = re.compile(r"[\x00-\x1f\x7f\t-\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+")
URL_RE = re.compile(r"\b(?:https?|wss?)://[^\s\"'<>]+", re.IGNORECASE)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
BLOB_RE = re.compile(r"[A-Za-z0-9+=_-]{25,}")
PHONE_RE = re.compile(r"(?<![A-Za-z0-9])\+\d(?:[\s().-]*\d){6,14}(?![A-Za-z0-9])|(?<![A-Za-z0-9])\d(?:[\s().-]*\d){6,14}(?![A-Za-z0-9])")
DIGITS_RE = re.compile(r"\d{7,}")

def ref_sanitize(s):
    return JS_WS_RE.sub(" ", s).strip()

def ref_mask(s):
    s = URL_RE.sub("<url>", s)
    s = EMAIL_RE.sub("e***@***", s)
    s = BLOB_RE.sub("<blob>", s)
    s = PHONE_RE.sub("#######", s)
    s = DIGITS_RE.sub("#######", s)
    return s

def ref_redact(s, max_chars):
    r = ref_mask(ref_sanitize(s))
    u16 = r.encode("utf-16-le")
    if len(u16) // 2 > max_chars:
        u16 = u16[: max_chars * 2]
        return u16.decode("utf-16-le", errors="surrogatepass")
    return r

def ref_backup_hash(raw):
    norm = bytes(
        (b + 32 if 65 <= b <= 90 else b)
        for b in raw
        if b not in (45, 32, 9, 10, 11, 12, 13)
    )
    return hashlib.sha256(norm).hexdigest()

# 1. diag-sanitize parity
san_cases = [
    "",
    "   \t\r\n  ",
    "hello\x00world\x1ftest\x7fend",
    "  a\u00a0b\u1680c\u2003d\u2028e\u3000f\ufeffg  ",
    "single",
    "  leading and\n\nmultiple   spaces\t ",
    "emoji \U0001f680  rocket",
    "ctrl\x01\x02\x03\x04ok",
]
for i, s in enumerate(san_cases):
    exp = ref_sanitize(s)
    r = run_elf(["diag-sanitize"], s.encode("utf-8"))
    check(f"diag-sanitize[{i}]", r.returncode == 0 and r.stdout.decode("utf-8") == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 2. diag-mask parity
mask_cases = [
    "",
    "plain diagnostic message",
    "visit https://example.com/a?b=1&c=2 now",
    "ws://localhost:8080/chat and WSS://api.test/v1",
    "foohttps://not-boundary.example/x",
    "HTTP://UPPER.EXAMPLE/p",
    "url 'https://quoted.example/a' \"wss://q2.example/b\" <http://q3.example>",
    "contact alice.bob+1@sub.example.com today",
    "not@anemail and bad@a.b and ok@ab.cd",
    "tok=" + "A" * 24,
    "tok=" + "A" * 25,
    "tok=" + "Ab0+=-_" * 6 + "!",
    "call +7 (921) 555-12-34 please",
    "local 123-456-7890 ok",
    "short 123-456 notphone",
    "alnum a1234567890b notphone",
    "digits 123456 ok 1234567 red",
    "mixed https://x.io user@x.io " + "z" * 30 + " +1-555-010-9999 987654321",
    "boundary +123456789012345 and 1234567890123456",
]
for i, s in enumerate(mask_cases):
    exp = ref_mask(s)
    r = run_elf(["diag-mask"], s.encode("utf-8"))
    check(f"diag-mask[{i}]", r.returncode == 0 and r.stdout.decode("utf-8") == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 3. diag-redact parity
redact_cases = [
    ("  hello\tworld  ", 5),
    ("  hello\tworld  ", 0),
    ("  https://a.b/c\nuser@d.ef\t123456789  ", 200),
    ("  https://a.b/c\nuser@d.ef\t123456789  ", 12),
    ("  " + "X" * 30 + " ok", 4),
    ("clean", 100),
]
for i, (s, mc) in enumerate(redact_cases):
    exp = ref_redact(s, mc)
    r = run_elf(["diag-redact", str(mc)], s.encode("utf-8"))
    check(f"diag-redact[{i}]", r.returncode == 0 and r.stdout.decode("utf-8") == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 4. sha256-hex parity (incl. empty, 55/56/63/64/65-byte boundaries, binary, multi-block)
sha_inputs = [
    b"",
    b"abc",
    b"a" * 55,
    b"a" * 56,
    b"a" * 63,
    b"a" * 64,
    b"a" * 65,
    b"0123456789" * 200,
    bytes(range(256)),
    b"\x00" * 129,
]
for i, data in enumerate(sha_inputs):
    exp = hashlib.sha256(data).hexdigest() + "\n"
    r = run_elf(["sha256-hex"], data)
    check(f"sha256-hex[{i}]", r.returncode == 0 and r.stdout.decode("ascii") == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 5. backup-code-hash parity
bc_inputs = [
    b"",
    b"ABCD-EFGH-1234",
    b"  ab cd\tef\r\n12-34  ",
    b"---   \t\n\r\x0b\x0c",
    b"ZZZ-000-aaa",
    b"X-Y-" * 50,
    b"\x00A-\x01B",
]
for i, data in enumerate(bc_inputs):
    exp = ref_backup_hash(data) + "\n"
    r = run_elf(["backup-code-hash"], data)
    check(f"backup-code-hash[{i}]", r.returncode == 0 and r.stdout.decode("ascii") == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 6. reaction-policy-json parity (fail-open, disabled truthiness, duplicate keys, allowed, escapes, surrogate pairs)
rp_cases = [
    ("{}", "\U0001f44d", "1"),
    ('{"disabled":true}', "\U0001f44d", "0"),
    ('{"disabled":false}', "\U0001f44d", "1"),
    ('{"disabled":null}', "\U0001f44d", "1"),
    ('{"disabled":0}', "\U0001f44d", "1"),
    ('{"disabled":0.0}', "\U0001f44d", "1"),
    ('{"disabled":0e5}', "\U0001f44d", "1"),
    ('{"disabled":1}', "\U0001f44d", "0"),
    ('{"disabled":0.5}', "\U0001f44d", "0"),
    ('{"disabled":""}', "\U0001f44d", "1"),
    ('{"disabled":"yes"}', "\U0001f44d", "0"),
    ('{"disabled":[]}', "\U0001f44d", "0"),
    ('{"disabled":{}}', "\U0001f44d", "0"),
    ('{"disabled":true,"disabled":false}', "\U0001f44d", "1"),
    ('{"disabled":false,"disabled":true}', "\U0001f44d", "0"),
    ('{"allowed":["\U0001f44d","\u2764\ufe0f"]}', "\U0001f44d", "1"),
    ('{"allowed":["\U0001f44d","\u2764\ufe0f"]}', "\U0001f680", "0"),
    ('{"allowed":["\\uD83D\\uDC4D"]}', "\U0001f44d", "1"),
    ('{"allowed":["\\uD83D\\uDC4D"]}', "\U0001f44e", "0"),
    ('{"allowed":[123,null,"ok"]}', "ok", "1"),
    ('{"allowed":[123,null,"ok"]}', "no", "0"),
    ('{"allowed":[]}', "ok", "0"),
    ('{"allowed":"not-array"}', "ok", "1"),
    ('{"allowed":["a"],"allowed":["b"]}', "a", "0"),
    ('{"allowed":["a"],"allowed":["b"]}', "b", "1"),
    ('{"disabled":true,"allowed":["ok"]}', "ok", "0"),
    # Fail-open malformed or non-object rows
    ("", "ok", "1"),
    ("not json", "ok", "1"),
    ("[1,2,3]", "ok", "1"),
    ('"string"', "ok", "1"),
    ("true", "ok", "1"),
    ("null", "ok", "1"),
    ('{"disabled":true} trailing', "ok", "1"),
    ('{"allowed":["a",}', "ok", "1"),
    # Escaped key name
    ('{"dis\\u0061bled":true}', "ok", "0"),
    ('{"\\u0061llowed":["x"]}', "y", "0"),
]
for i, (pol, emoji, exp) in enumerate(rp_cases):
    r = run_elf(["reaction-policy-json", emoji], pol.encode("utf-8"))
    check(f"reaction-policy-json[{i}]", r.returncode == 0 and r.stdout.decode("ascii") == exp + "\n",
          f"rc={r.returncode} got={r.stdout!r} exp={exp + chr(10)!r}")

# 7. Negative fail-closed CLI tests
neg_cases = [
    ([], b""),
    (["unknown-cmd"], b""),
    (["diag-sanitize", "extra"], b""),
    (["diag-mask", "extra"], b""),
    (["diag-redact"], b""),
    (["diag-redact", "-1"], b""),
    (["diag-redact", "abc"], b""),
    (["diag-redact", "10", "extra"], b""),
    (["sha256-hex", "extra"], b""),
    (["backup-code-hash", "extra"], b""),
    (["reaction-policy-json"], b"{}"),
    (["reaction-policy-json", "x", "extra"], b"{}"),
]
for i, (args, data) in enumerate(neg_cases):
    r = run_elf(args, data)
    check(f"neg[{i}]", r.returncode != 0, f"expected nonzero rc for {args}, got {r.returncode}")

total = passed + failed
print(f"PARITY_RESULT {passed}/{total} PASS (failed={failed})")
sys.exit(0 if failed == 0 else 1)
