#!/usr/bin/env python3
"""Differential parity verifier for batch53 (verify-totp.mjs)."""
import base64, hashlib, hmac, os, struct, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_totp.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle_hotp(secret, counter):
    mac = hmac.new(secret, struct.pack(">Q", counter), hashlib.sha1).digest()
    off = mac[-1] & 0x0f
    bin_v = ((mac[off] & 0x7f) << 24) | (mac[off+1] << 16) | (mac[off+2] << 8) | mac[off+3]
    return f"{bin_v % 1000000:06d}"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    checked = 0
    # RFC 4648 Base32
    for plain, exp in [("", ""), ("f", "MY"), ("fo", "MZXQ"), ("foo", "MZXW6"), ("foob", "MZXW6YQ"), ("fooba", "MZXW6YTB"), ("foobar", "MZXW6YTBOI")]:
        res = run("--b32-enc", plain)
        assert res.returncode == 0 and res.stdout.strip() == exp, (plain, res.stdout, exp)
        checked += 1
    # RFC 4226 HOTP 0..9
    sec = b"12345678901234567890"
    sec_b32 = base64.b32encode(sec).decode("ascii")
    for c, exp in enumerate(["755224","287082","359152","969429","338314","254676","287922","162583","399871","520489"]):
        res = run("--totp", sec_b32, str(c * 30))
        assert res.returncode == 0 and res.stdout.strip() == exp
        checked += 1
    # RFC 6238 TOTP vectors
    for ts, exp in [(59,"287082"),(1111111109,"081804"),(1111111111,"050471"),(1234567890,"005924"),(2000000000,"279037"),(20000000000,"353130")]:
        res = run("--totp", sec_b32, str(ts))
        assert res.returncode == 0 and res.stdout.strip() == exp
        checked += 1
    # verify-step window & invalid
    ts = 1234567890
    ctr = ts // 30
    cur = oracle_hotp(sec, ctr)
    nxt = oracle_hotp(sec, ctr + 1)
    prv = oracle_hotp(sec, ctr - 1)
    for code, win, exp in [(cur, 1, str(ctr)), (f"  {cur}\t", 1, str(ctr)), (nxt, 1, str(ctr+1)), (prv, 1, str(ctr-1)), (nxt, 0, "NULL"), ("12345", 1, "NULL"), ("12345a", 1, "NULL")]:
        res = run("--verify-step", sec_b32, code, str(win), str(ts))
        assert res.returncode == 0 and res.stdout.strip() == exp, (code, win, res.stdout, exp)
        checked += 1
    assert run("--verify-step", "NOT_VALID!!!", "123456", "1", str(ts)).stdout.strip() == "ERR"; checked += 1
    assert run("--verify-step", "NOT_VALID!!!", "abc", "1", str(ts)).stdout.strip() == "NULL"; checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--totp", "JBSWY3DP").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
