#!/usr/bin/env python3
"""Differential parity and negative fail-closed verification for native_object_ownership_gate.elf."""
import hashlib
import json
import os
import re
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_object_ownership_gate.elf")
DEFAULT_SEED = 1779033703


def run(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def rng_next(state):
    x = state & 0xFFFFFFFF
    x = (x ^ ((x << 13) & 0xFFFFFFFF)) & 0xFFFFFFFF
    x = (x ^ (x >> 17)) & 0xFFFFFFFF
    x = (x ^ ((x << 5) & 0xFFFFFFFF)) & 0xFFFFFFFF
    return x, x


def py_receipt(seed):
    s = seed
    s, r = rng_next(s)
    n = 2 + (r % 11)
    buf = bytearray(struct.pack("<I", n))
    for i in range(n):
        s, r = rng_next(s)
        frozen = r & 1
        s, val = rng_next(s)
        if i == 0:
            cc = 0
            children = []
        else:
            s, r = rng_next(s)
            cc = r % 3
            children = []
            for _ in range(cc):
                s, r = rng_next(s)
                children.append(r % i)
        buf += struct.pack("<III", frozen, val, cc)
        for ch in children:
            buf += struct.pack("<I", ch)
    return hashlib.sha256(buf).hexdigest()


def main():
    r0 = run([])
    assert r0.returncode == 0 and r0.stdout.startswith("PASS "), (r0.returncode, r0.stdout, r0.stderr)
    r1 = run(["--selftest"])
    assert r1.returncode == 0 and r1.stdout == r0.stdout
    r2 = run(["--json"])
    assert r2.returncode == 0
    js = json.loads(r2.stdout)
    assert js["ok"] is True and js["seed"] == DEFAULT_SEED and js["cases"] == 256
    assert js["vertices_checked"] > 0 and js["borrowed_rejected"] == js["vertices_checked"]

    # 1000-case bounded model parity
    r3 = run(["--run", str(DEFAULT_SEED), "1000"])
    assert r3.returncode == 0
    js3 = json.loads(r3.stdout)
    assert js3["ok"] is True and js3["cases"] == 1000
    assert js3["borrowed_rejected"] == js3["vertices_checked"]

    # Differential SHA-256 receipt parity vs Python reference
    seeds = [DEFAULT_SEED, 1, 42, 99991, 314159265]
    rec_ok = 0
    for seed in seeds:
        r = run(["--receipt", str(seed)])
        assert r.returncode == 0, (seed, r.returncode, r.stdout, r.stderr)
        got = r.stdout.strip()
        exp = py_receipt(seed)
        assert re.fullmatch(r"[0-9a-f]{64}", got) and got == exp, (seed, got, exp)
        rec_ok += 1

    # Negative CLI / domain fail-closed checks
    bad_cli = [
        ["--unknown"],
        ["--run", "0", "10"],
        ["--run", "123", "0"],
        ["--run", "123", "99999"],
        ["--receipt", "0"],
        ["--receipt", "notanumber"],
    ]
    neg_cli = 0
    for args in bad_cli:
        r = run(args)
        assert r.returncode == 2, (args, r.returncode, r.stdout, r.stderr)
        neg_cli += 1

    forbidden = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    assert not forbidden, forbidden

    print(
        f"SELFTEST_OK=3/3 MODEL_1000_OK=1/1 RECEIPT_PARITY={rec_ok}/{len(seeds)} "
        f"NEG_CLI_OK={neg_cli}/{len(bad_cli)} FORBIDDEN_FILES=0"
    )
    print(r3.stdout.strip())


if __name__ == "__main__":
    sys.exit(main() or 0)
