#!/usr/bin/env python3
"""Parity verifier for Phase 109 zero-libc ELF64 harness (test/native-relations-store.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_relations_store_harness.elf")


def fnv1a32(data: bytes) -> int:
    h = 2166136261
    for b in data:
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def run_elf(*args: str) -> tuple[int, str, str]:
    p = subprocess.run([ELF, *args], env={}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def main() -> int:
    passed = 0
    total = 0

    def check(cond: bool, label: str, detail: str = "") -> None:
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL [{label}]: {detail}", file=sys.stderr)
            raise SystemExit(1)
        passed += 1

    # 1. selftest
    rc, out, err = run_elf("--selftest")
    check(rc == 0 and "SELFTEST=PASS tests=10/10" in out, "selftest", f"rc={rc} out={out!r} err={err!r}")

    # 2. materialized view customer_profit
    rc, out, _ = run_elf("profit", "100", "10", "37")
    check(rc == 0 and out == "profit=63 changed=1", "profit_coalesced", f"got={out}")

    rc, out, _ = run_elf("profit", "100", "37", "37")
    check(rc == 0 and out == "profit=63 changed=0", "profit_noop", f"got={out}")

    rc, out, _ = run_elf("profit", "100", "37", "12")
    check(rc == 0 and out == "profit=88 changed=1", "profit_updated", f"got={out}")

    # 3. immutable journal CAS
    rc, out, _ = run_elf("cas", "0", "0", "0x111", "0x111")
    check(rc == 0 and out == "ACCEPTED", "cas_accepted", f"rc={rc} out={out}")

    rc, out, _ = run_elf("cas", "0", "1", "0x111", "0x111")
    check(rc == 3 and out == "CONFLICT", "cas_conflict", f"rc={rc} out={out}")

    rc, out, _ = run_elf("cas", "1", "1", "0x111", "0x222")
    check(rc == 4 and out == "BAD_HASH", "cas_bad_hash", f"rc={rc} out={out}")

    # 4. history continuity & checksum integrity
    crc = fnv1a32(b"tx:expenses:12")
    rc, out, _ = run_elf("verify", "1", "2", hex(crc), "tx:expenses:12")
    check(rc == 0 and out == "OK", "verify_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("verify", "0", "2", hex(crc), "tx:expenses:12")
    check(rc == 5 and out == "HISTORY_GAP", "verify_gap", f"rc={rc} out={out}")

    rc, out, _ = run_elf("verify", "1", "2", hex(crc ^ 1), "tx:expenses:12")
    check(rc == 6 and out == "CHECKSUM_MISMATCH", "verify_crc_mismatch", f"rc={rc} out={out}")

    # 5. schema/lineage upgrade gate
    rc, out, _ = run_elf("upgrade", "3", "3", "0xaa", "0xaa", "0x10", "0x20", "1")
    check(rc == 0 and out == "UPGRADED", "upgrade_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("upgrade", "5", "5", "0xaa", "0xaa", "0x20", "0x20", "0")
    check(rc == 0 and out == "NOOP", "upgrade_noop", f"rc={rc} out={out}")

    rc, out, _ = run_elf("upgrade", "2", "3", "0xaa", "0xaa", "0x10", "0x20", "1")
    check(rc == 3 and out == "REV_CONFLICT", "upgrade_rev_conflict", f"rc={rc} out={out}")

    rc, out, _ = run_elf("upgrade", "3", "3", "0xaa", "0xaa", "0x10", "0x20", "0")
    check(rc == 7 and out == "MISSING_DEFAULT", "upgrade_missing_default", f"rc={rc} out={out}")

    rc, out, _ = run_elf("upgrade", "3", "3", "0xaa", "0xbb", "0x10", "0x20", "1")
    check(rc == 8 and out == "IDENTITY_MISMATCH", "upgrade_identity_mismatch", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=109 suite=native-relations-store")
    return 0



def _gs_verify_zero_libc_oracle():
    import os as _os, struct as _st, subprocess as _sp
    _oracle = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "..", "..", "examples", "zero-libc", "ops_policy_oracle_gs.elf")
    with open(ELF, "rb") as _f:
        _hdr = _f.read(64)
        _phoff = _st.unpack_from("<Q", _hdr, 32)[0]
        _phentsize, _phnum = _st.unpack_from("<HH", _hdr, 54)
        _interp = _dyn = 0
        for _i in range(_phnum):
            _f.seek(_phoff + _i * _phentsize)
            _pt = _st.unpack("<I", _f.read(4))[0]
            if _pt == 3:
                _interp += 1
            elif _pt == 2:
                _dyn += 1
    _inp = _st.pack("<6i", 64, 0, 5, _interp, _dyn, 0) + b"\x00" * 240
    _res = _sp.run([_oracle], input=_inp, env={}, capture_output=True)
    _rc, _ok = _st.unpack("<2i", _res.stdout[:8])
    if _rc != 0 or _ok != 1:
        raise SystemExit(f"ZERO_LIBC_ORACLE=FAIL rc={_rc} ok={_ok}")

if __name__ == "__main__":
    _gs_verify_zero_libc_oracle()
    raise SystemExit(main())
