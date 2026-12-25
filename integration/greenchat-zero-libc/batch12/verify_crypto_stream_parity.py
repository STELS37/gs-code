#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_crypto_stream.elf.

Compares the standalone zero-libc ELF64 binary (invoked with env -i PATH="")
against Python stdlib hashlib matching server/src/core/crypto.ts and
integration/greenchat/verify-crypto-stream.mjs.
"""
import hashlib
import json
import os
import random
import re
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_crypto_stream.elf")


def norm_backup(raw: str) -> str:
    return re.sub(r"[\s-]", "", raw).lower()


def run_elf(args: list, stdin_bytes: bytes = None):
    proc = subprocess.run(
        [ELF] + args,
        input=stdin_bytes,
        env={"PATH": ""},
        capture_output=True,
        check=False,
    )
    out = json.loads(proc.stdout.decode("utf-8").strip())
    return proc.returncode, out


def main():
    passed = 0

    # 1. FIPS 180-4 + block-boundary + UTF-8 + 10KB + 100KB stream parity
    sha_cases = [
        b"",
        b"a",
        b"abc",
        b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
        b"a" * 55,
        b"a" * 56,
        b"a" * 63,
        b"a" * 64,
        b"a" * 65,
        b"a" * 119,
        b"a" * 120,
        b"a" * 128,
        "GreenChat UTF-8 multi-byte payload — проверка кириллицы".encode("utf-8"),
        b"0123456789abcdef" * 640,
        b"GS-CODE-STREAM-TEST-" * 5120,
    ]
    for data in sha_cases:
        exp = hashlib.sha256(data).hexdigest()
        rc, out = run_elf(["--sha256"], stdin_bytes=data)
        assert rc == 0 and out["ok"] is True and out["sha256"] == exp and out["bytes"] == len(data)
        passed += 1

    # 2. One-shot gs_sha256 (--sha256-arg) parity
    for s in ["", "a", "abc", "a" * 55, "a" * 56, "a" * 128, "hello-world"]:
        exp = hashlib.sha256(s.encode("utf-8")).hexdigest()
        rc, out = run_elf(["--sha256-arg", s])
        assert rc == 0 and out["ok"] is True and out["sha256"] == exp and out["bytes"] == len(s)
        passed += 1

    # 3. Deterministic fuzz: 80 random lengths (0..9000 bytes)
    rng = random.Random(0xC297057A)
    for _ in range(80):
        ln = rng.randint(0, 9000)
        data = rng.randbytes(ln)
        exp = hashlib.sha256(data).hexdigest()
        rc, out = run_elf(["--sha256"], stdin_bytes=data)
        assert rc == 0 and out["ok"] is True and out["sha256"] == exp and out["bytes"] == ln
        passed += 1

    # 4. normalizeBackupCode + SHA-256 parity
    backup_cases = [
        "ABCDE-12345",
        "  ab cd e - 12 34 5 \t\n",
        "-----",
        "",
        "Ff00Aa-99BbCc",
        "01234-56789\r\n",
        "A-B-C-D-E-F-0-1-2-3",
        "   " + ("X-" * 50) + "Y",
    ]
    for raw in backup_cases:
        nb = norm_backup(raw)
        exp = hashlib.sha256(nb.encode("utf-8")).hexdigest()
        rc, out = run_elf(["--backup-hash"], stdin_bytes=raw.encode("utf-8"))
        assert rc == 0 and out["ok"] is True and out["sha256"] == exp and out["norm_bytes"] == len(nb)
        rc2, out2 = run_elf(["--backup-hash-arg", raw])
        assert rc2 == 0 and out2["ok"] is True and out2["sha256"] == exp and out2["norm_bytes"] == len(nb)
        passed += 2

    # 5. s2 password format validation
    valid_s2 = "s2:" + ("a1" * 16) + ":" + ("0f" * 64)
    rc, out = run_elf(["--verify-s2-format", valid_s2])
    assert rc == 0 and out["ok"] is True
    passed += 1

    # 6. Negative fail-closed cases
    neg_cases = [
        ("missing_cmd", []),
        ("unknown_cmd", ["--bogus"]),
        ("sha_arg_missing", ["--sha256-arg"]),
        ("backup_arg_missing", ["--backup-hash-arg"]),
        ("s2_wrong_prefix", ["--verify-s2-format", "s1:" + ("aa" * 16) + ":" + ("ff" * 64)]),
        ("s2_empty_salt", ["--verify-s2-format", "s2::" + ("ff" * 64)]),
        ("s2_odd_salt", ["--verify-s2-format", "s2:abc:" + ("ff" * 64)]),
        ("s2_short_hash", ["--verify-s2-format", "s2:aa:" + ("ff" * 63)]),
        ("s2_non_hex", ["--verify-s2-format", "s2:zz:" + ("ff" * 64)]),
        ("s2_extra_colon", ["--verify-s2-format", valid_s2 + ":extra"]),
    ]
    for label, args in neg_cases:
        rc, out = run_elf(args)
        assert rc != 0 and out["ok"] is False, f"neg {label} passed unexpectedly: {rc} {out}"
        passed += 1

    print(f"GREENCHAT_CRYPTO_STREAM_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
