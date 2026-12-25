#!/usr/bin/env python3
"""Differential parity verifier for batch51 (verify-crypto-stream.mjs)."""
import hashlib, os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_crypto_stream.elf")

def run(data, *args):
    return subprocess.run([ELF, *args], input=data, env={"PATH": ""}, capture_output=True)

def main():
    r = run(b"", "--selftest")
    assert r.returncode == 0 and b"SELFTEST_OK=3/3" in r.stdout, r.stdout + r.stderr
    checked = 0
    for s in [
        "", "a", "abc",
        "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
        "a" * 55, "a" * 56, "a" * 63, "a" * 64, "a" * 65,
        "a" * 119, "a" * 120, "a" * 128,
        "GreenChat UTF-8 проверка кириллицы",
        "0123456789abcdef" * 640,
        "GS-CODE-STREAM-TEST-" * 512,
    ]:
        data = s.encode("utf-8")
        res = run(data, "--sha256-stdin")
        exp = hashlib.sha256(data).hexdigest()
        assert res.returncode == 0 and res.stdout.decode().strip() == exp, (len(data), res.stdout, exp)
        checked += 1
    for raw in [
        "a1b2c-3d4e5", "A1B2C-3D4E5", "  A1B2C - 3D4E5 \t\r\n ",
        "-----FFFFF-----00000-----", "9f8e7d6c5b",
        "  \n\t\v\f\r  DeAdB-eEf01  ", "", "---   ---",
        "01234-56789" * 20,
    ]:
        norm = re.sub(r"[\s-]", "", raw).lower().encode("utf-8")
        exp = hashlib.sha256(norm).hexdigest()
        res = run(raw.encode("utf-8"), "--backup-sha256-stdin")
        assert res.returncode == 0 and res.stdout.decode().strip() == exp, (raw, res.stdout, exp)
        checked += 1
    neg = 0
    assert run(b"").returncode == 2; neg += 1
    assert run(b"", "--bogus").returncode == 2; neg += 1
    assert run(b"", "--selftest", "extra").returncode == 0; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
