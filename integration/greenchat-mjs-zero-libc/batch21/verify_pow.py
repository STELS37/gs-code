#!/usr/bin/env python3
import hashlib, os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_pow.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def leading_zero_bits(digest):
    n = 0
    for b in digest:
        if b == 0:
            n += 8
        else:
            for bit in range(7, -1, -1):
                if b & (1 << bit):
                    return n
                n += 1
    return n

def ref_verify(salt, nonce, bits):
    if len(salt) != 16 or any(c not in "0123456789abcdef" for c in salt):
        return (0, None)
    if not (1 <= len(nonce) <= 64):
        return (0, None)
    if not (1 <= bits <= 256):
        return (0, None)
    d = hashlib.sha256(f"{salt}:{nonce}".encode("utf-8")).digest()
    lz = leading_zero_bits(d)
    return (1 if lz >= bits else 0, lz)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    parity = 0
    cases = [
        ("0000000000000000", "0", 1),
        ("0000000000000000", "0", 8),
        ("0123456789abcdef", "abc", 1),
        ("0123456789abcdef", "abc", 4),
        ("0123456789abcdef", "hello", 2),
        ("deadbeefcafebabe", "nonce123", 1),
        ("deadbeefcafebabe", "nonce123", 256),
        ("ffffffffffffffff", "x" * 64, 1),
        ("0123456789abcdef", "x" * 65, 1),
        ("0123456789abcdeF", "abc", 1),
        ("0123456789abcde", "abc", 1),
        ("0123456789abcdef", "abc", 0),
        ("0123456789abcdef", "abc", 257),
    ]
    for salt, nonce, bits in cases:
        ok, lz = ref_verify(salt, nonce, bits)
        exp = f"{ok} {'null' if lz is None else lz}"
        r = run("--verify", salt, nonce, str(bits))
        assert r.returncode == 0 and r.stdout.strip() == exp, (salt, nonce, bits, exp, r.stdout.strip())
        parity += 1
    # Also test a few found PoW solutions with >= 8 leading zero bits
    found = 0
    for i in range(5000):
        nonce = str(i)
        d = hashlib.sha256(f"abcdef0123456789:{nonce}".encode()).digest()
        lz = leading_zero_bits(d)
        if lz >= 8:
            for bits in (lz, lz + 1):
                ok, _ = ref_verify("abcdef0123456789", nonce, bits)
                exp = f"{ok} {lz}"
                r = run("--verify", "abcdef0123456789", nonce, str(bits))
                assert r.returncode == 0 and r.stdout.strip() == exp, (nonce, bits, exp, r.stdout.strip())
                parity += 1
            found += 1
            if found >= 3:
                break
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--verify", "0123456789abcdef", "abc", "notanint").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
