#!/usr/bin/env python3
"""Differential parity verifier for batch40 (verify-qr-login-link.mjs)."""
import os, re, subprocess
from urllib.parse import urlparse

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_qr_login_link.elf")
ORIGIN = "https://greenchat.globalsystem.cc"
PATH = "/auth/qr"
TOK_RE = re.compile(r"^[0-9a-f]{96}$", re.I)

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def norm(s):
    return s.lower() if TOK_RE.fullmatch(s) else None

def oracle_verified(raw):
    s = raw.strip()
    u = urlparse(s)
    if f"{u.scheme}://{u.netloc}" != ORIGIN or u.path != PATH or u.query != "":
        return None
    frag = "#" + u.fragment if u.fragment else ""
    if not frag.startswith("#token="):
        return None
    return norm(frag[len("#token="):])

def oracle_token(raw):
    s = raw.strip()
    d = norm(s)
    if d:
        return d
    v = oracle_verified(s)
    if v:
        return v
    u = urlparse(s)
    if u.scheme == "greenchat" and u.netloc == "auth" and u.query == "" and u.fragment == "":
        m = re.fullmatch(r"/qr/([0-9a-f]{96})/?", u.path, re.I)
        return norm(m.group(1)) if m else None
    if u.scheme in ("https", "http") and u.fragment.startswith("/auth/qr/"):
        m = re.fullmatch(r"/auth/qr/([0-9a-f]{96})(?:/?(?:\?.*)?)?", u.fragment, re.I)
        return norm(m.group(1)) if m else None
    return None

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    tok = "a1b2c3d4" * 12
    tok_u = tok.upper()
    cases = [
        tok, f"  {tok_u}  ", tok[:95], tok + "0", "z" + tok[1:],
        f"https://greenchat.globalsystem.cc/auth/qr#token={tok}",
        f"  https://greenchat.globalsystem.cc/auth/qr#token={tok_u}  ",
        f"https://greenchat.globalsystem.cc/auth/qr?x=1#token={tok}",
        f"https://evil.example/auth/qr#token={tok}",
        f"https://greenchat.globalsystem.cc/auth/other#token={tok}",
        f"https://greenchat.globalsystem.cc/auth/qr#tok={tok}",
        f"greenchat://auth/qr/{tok}",
        f"greenchat://auth/qr/{tok_u}/",
        f"greenchat://auth/qr/{tok}?a=1",
        f"greenchat://other/qr/{tok}",
        f"https://selfhosted.example.org/#/auth/qr/{tok}",
        f"https://selfhosted.example.org/#/auth/qr/{tok_u}/",
        f"http://localhost:8080/#/auth/qr/{tok}?from=cam",
        f"http://localhost:8080/#/auth/qr/{tok}/?from=cam",
        f"ftp://example.org/#/auth/qr/{tok}",
        "", "not-a-url",
    ]
    checked = 0
    for c in cases:
        r1 = run("--token", c)
        e1 = oracle_token(c) or "NULL"
        assert r1.returncode == 0 and r1.stdout.strip() == e1, (c, r1.stdout, e1)
        r2 = run("--verified", c)
        e2 = oracle_verified(c) or "NULL"
        assert r2.returncode == 0 and r2.stdout.strip() == e2, (c, r2.stdout, e2)
        checked += 2

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--token").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
