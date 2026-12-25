#!/usr/bin/env python3
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_offgrid_keys.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_kid(s):
    return 1 if len(s) == 43 and re.fullmatch(r"[A-Za-z0-9_-]{43}", s) else 0

def ref_b64(s):
    if not (1 <= len(s) <= 512) or len(s) % 4 != 0:
        return 0
    if not re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", s):
        return 0
    if set(s) == {"="}:
        return 0
    return 1

def ref_bind(has_b, sender_uid, bind_uid, sender_kid, bind_kid, revoked, wiped, has_refresh, refresh_exp, created_at, expires_at):
    if not has_b:
        return "DEVICE_KEY_UNREGISTERED"
    if sender_uid != bind_uid or sender_kid != bind_kid:
        return "DEVICE_KEY_MISMATCH"
    if revoked or wiped:
        return "DEVICE_SESSION_REVOKED"
    if not has_refresh or refresh_exp <= created_at:
        return "DEVICE_SESSION_EXPIRED"
    if expires_at > refresh_exp:
        return "DEVICE_SESSION_EXPIRED"
    return "OK"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=8/8" in r.stdout, r.stdout + r.stderr
    parity = 0
    kid_good = "A" * 43
    for s in [kid_good, "a_-" + "0" * 40, "A" * 42, "A" * 44, "A" * 42 + "+"]:
        r = run("--kid", s)
        assert r.returncode == 0 and r.stdout.strip() == str(ref_kid(s)), (s, r.stdout.strip())
        parity += 1
    for s in ["AAAA", "AAA=", "AA==", "A===", "====", "AAA", "AA+/", "AA-/", "A" * 512, "A" * 516]:
        r = run("--b64", s)
        assert r.returncode == 0 and r.stdout.strip() == str(ref_b64(s)), (s, r.stdout.strip())
        parity += 1
    k2 = "B" * 43
    bind_cases = [
        (0, 1, 1, kid_good, kid_good, 0, 0, 0, 0, 10, 20),
        (1, 1, 2, kid_good, kid_good, 0, 0, 0, 0, 10, 20),
        (1, 1, 1, kid_good, k2, 0, 0, 0, 0, 10, 20),
        (1, 1, 1, kid_good, kid_good, 1, 0, 0, 0, 10, 20),
        (1, 1, 1, kid_good, kid_good, 0, 1, 0, 0, 10, 20),
        (1, 1, 1, kid_good, kid_good, 0, 0, 1, 15, 10, 20),
        (1, 1, 1, kid_good, kid_good, 0, 0, 1, 25, 10, 20),
        (1, 1, 1, kid_good, kid_good, 0, 0, 0, 0, 10, 20),
    ]
    for c in bind_cases:
        exp = ref_bind(*c)
        r = run("--bind", *[str(x) for x in c])
        assert r.returncode == 0 and r.stdout.strip() == exp, (c, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--kid").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
