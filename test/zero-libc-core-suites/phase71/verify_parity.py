#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_binary_store_core_harness.elf")


def run(args):
    p = subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )
    return p.returncode, p.stdout.strip()


def check(name, args, exp_rc, exp_out):
    rc, out = run(args)
    if rc != exp_rc or out != exp_out:
        print(f"FAIL {name}: rc={rc} (exp {exp_rc}) out={out!r} (exp {exp_out!r})")
        return False
    return True


def main():
    cases = [
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_binary_store=8/8"),
        # 1. HTTP byte-range resolution
        ("range_explicit", ["range", "2097152", "12345", "67890"], 0,
         "PASS start=12345 length=55546 partial=1"),
        ("range_suffix", ["range", "2097152", "-1", "513"], 0,
         "PASS start=2096639 length=513 partial=1"),
        ("range_clamp", ["range", "10", "5", "999999"], 0,
         "PASS start=5 length=5 partial=1"),
        ("range_open", ["range", "10", "5", "-1"], 0,
         "PASS start=5 length=5 partial=1"),
        ("range_full", ["range", "10", "-1", "-1"], 0,
         "PASS start=0 length=10 partial=0"),
        ("range_suffix_zero", ["range", "10", "-1", "0"], 2, "ERR=range_not_satisfiable"),
        ("range_oob", ["range", "10", "10", "-1"], 2, "ERR=range_not_satisfiable"),
        ("range_empty", ["range", "0", "0", "0"], 2, "ERR=range_not_satisfiable"),
        ("range_inv", ["range", "10", "7", "3"], 2, "ERR=range_not_satisfiable"),
        # 2. Publication admission
        ("put_ok", ["put_check", "1024", "4096", "1", "1"], 0, "PASS status=accepted"),
        ("put_cap", ["put_check", "200", "100", "1", "1"], 2, "ERR=capacity"),
        ("put_hash", ["put_check", "100", "200", "0", "1"], 2, "ERR=checksum_mismatch"),
        ("put_size", ["put_check", "100", "200", "1", "0"], 2, "ERR=size_mismatch"),
        # 3. Encrypted envelope layout
        ("enc_empty", ["enc_layout", "0", "65536"], 0, "PASS blocks=0 encoded=120"),
        ("enc_4blk", ["enc_layout", "262144", "65536"], 0, "PASS blocks=4 encoded=262328"),
        ("enc_partial_blk", ["enc_layout", "65537", "65536"], 0, "PASS blocks=2 encoded=65689"),
        # 4. Block-span mapping
        ("span_cross", ["block_span", "262144", "65536", "65530", "16"], 0, "PASS first=0 last=1"),
        ("span_mid", ["block_span", "262144", "65536", "131070", "65541"], 0, "PASS first=1 last=3"),
        ("span_oob", ["block_span", "100", "64", "80", "30"], 2, "ERR=bad_args"),
        # 5. Auth checks
        ("auth_ok", ["auth_check", "1", "1", "1"], 0, "PASS status=verified"),
        ("auth_profile", ["auth_check", "1", "1", "0"], 2, "ERR=profile_mismatch"),
        ("auth_header", ["auth_check", "0", "1", "1"], 2, "ERR=header_auth_failed"),
        ("auth_block", ["auth_check", "1", "0", "1"], 2, "ERR=block_auth_failed"),
        # CLI negative checks
        ("missing_cmd", [], 2, "ERR=missing_cmd"),
        ("unknown_cmd", ["invalid"], 2, "ERR=unknown_cmd"),
    ]

    ok = 0
    for name, args, exp_rc, exp_out in cases:
        if check(name, args, exp_rc, exp_out):
            ok += 1
    total = len(cases)
    print(f"PARITY_PASS {ok}/{total}")
    return 0 if ok == total else 1


if __name__ == "__main__":
    sys.exit(main())
