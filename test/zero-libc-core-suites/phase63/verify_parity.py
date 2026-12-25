#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 63 native_postgres_integration_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_postgres_integration_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_postgres_integration=8/8"),
        (["enc_query", "SELECT 1"], 0, "bytes=14 hex=510000000d53454c454354203100"),
        (["enc_ctl", "terminate"], 0, "bytes=5 hex=5800000004"),
        (["enc_ctl", "sync"], 0, "bytes=5 hex=5300000004"),
        (["enc_ctl", "flush"], 0, "bytes=5 hex=4800000004"),
        (["enc_ctl", "bad"], 2, "ERR=bad_op"),
        # ReadyForQuery('Z', len=5, 'I'=73)
        (["decode_hex", "5a0000000549"], 0, "status=1 tag=Z len=5 detail=73 consumed=6"),
        # ReadyForQuery('Z', len=5, 'T'=84)
        (["decode_hex", "5a0000000554"], 0, "status=1 tag=Z len=5 detail=84 consumed=6"),
        # AuthenticationSASLContinue('R', len=8, detail=11)
        (["decode_hex", "52000000080000000b"], 0, "status=1 tag=R len=8 detail=11 consumed=9"),
        # AuthenticationSASLFinal('R', len=8, detail=12)
        (["decode_hex", "52000000080000000c"], 0, "status=1 tag=R len=8 detail=12 consumed=9"),
        # ErrorResponse('E', SQLSTATE=28P01)
        (["decode_hex", "450000000c4332385030310000"], 0, "status=1 tag=E len=12 detail=0 sqlstate=28P01 consumed=13"),
        # Partial frame (need more bytes)
        (["decode_hex", "5a000000"], 0, "status=0 consumed=4"),
        (["decode_hex", "5a00000005"], 0, "status=0 consumed=5"),
        # Invalid frame length < 4
        (["decode_hex", "5a00000003"], 2, "status=2 ERR=invalid_frame_length"),
        # Bad hex
        (["decode_hex", "zz"], 2, "ERR=bad_hex"),
        # SCRAM finish
        (["scram_finish", "v=abc123", "v=abc123"], 0, "status=1 stage=3 secretsZeroed=1"),
        (["scram_finish", "v=abc123", "v=abc124"], 8, "status=8 stage=2 secretsZeroed=0"),
        # CLI fail-closed
        (["unknown"], 2, "ERR=unknown_cmd"),
        ([], 2, "ERR=missing_cmd"),
    ]

    passed = 0
    for args, exp_rc, exp_out in cases:
        rc, out = run(args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL args={args} got=({rc}, {out!r}) exp=({exp_rc}, {exp_out!r})")
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cases)}")


if __name__ == "__main__":
    main()
