#!/usr/bin/env python3
import os, re, subprocess
from urllib.parse import urlparse

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_conference_auth.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_url(raw, kind):
    try:
        u = urlparse(raw)
        if not u.scheme or not u.hostname: return 0
        if u.username or u.password: return 0
        h = u.hostname.lower()
        if raw.split("://", 1)[1].split("/", 1)[0].startswith("[::1]"):
            loop = True
        else:
            loop = (h == "localhost" or h.endswith(".localhost") or bool(re.fullmatch(r"127(?:\.\d{1,3}){3}", h)))
        if kind == "media":
            return 1 if (u.scheme == "wss" or (u.scheme == "ws" and loop)) else 0
        return 1 if (u.scheme == "https" or (u.scheme == "http" and loop)) else 0
    except Exception:
        return 0

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    urls = [
        "wss://sfu.greenchat.cc/rtc", "ws://sfu.greenchat.cc/rtc", "ws://localhost:7880",
        "ws://sub.localhost:7880", "ws://LOCALHOST:7880", "ws://notlocalhost:7880",
        "ws://127.0.0.1:7880", "ws://127.255.0.1:7880", "ws://127.0.0.1.2:7880",
        "ws://127.0.1:7880", "ws://[::1]:7880", "ws://[::2]:7880",
        "wss://user:pass@sfu.greenchat.cc/rtc", "wss://user@sfu.greenchat.cc/rtc",
        "https://sfu.greenchat.cc", "http://sfu.greenchat.cc", "http://localhost:7880",
        "http://api.localhost:7880", "http://127.0.0.1:7880", "http://[::1]:7880",
        "http://user:pass@localhost:7880", "ftp://localhost:7880", "not-a-url", "",
    ]
    parity = 0
    for kind in ("media", "api"):
        for u in urls:
            r = run("--url", u, kind)
            assert r.returncode == 0
            exp = str(ref_url(u, kind))
            assert r.stdout.strip() == exp, (u, kind, r.stdout.strip(), exp)
            parity += 1
    for has, now, ttl in [(1, 1700000000, 120), (1, 1700000000, 5), (1, 1700000000, 30),
                          (1, 1700000000, 900), (1, 1700000000, 901), (0, 1700000000, 120)]:
        r = run("--token", str(has), str(now), str(ttl))
        assert r.returncode == 0
        eff = max(30, ttl)
        if has and eff <= 900:
            exp = f"1 {now - 5} {now + eff}"
        else:
            exp = "0"
        assert r.stdout.strip() == exp, (has, now, ttl, r.stdout.strip(), exp)
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--token", "bad", "1", "2").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
