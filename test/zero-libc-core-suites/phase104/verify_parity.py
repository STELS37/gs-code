#!/usr/bin/env python3
"""Parity verifier for Phase 104 zero-libc ELF64 harness (test/native-state-maintenance.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_state_maintenance_harness.elf")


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

    # 2. reclaim plan parity
    rc, out, _ = run_elf("reclaim", "0x0f", "0x05", "0x02")
    check(rc == 0 and out == f"keep={0x07:016x} reclaim={0x08:016x}", "reclaim_pinned", f"got={out}")

    # 3. CAS publication winner/losers
    rc, out, _ = run_elf("cas", "35", "35", "0xabc", "0xabc")
    check(rc == 0 and out == "WINNER", "cas_winner", f"rc={rc} out={out}")

    rc, out, _ = run_elf("cas", "35", "36", "0xabc", "0xabc")
    check(rc == 3 and out == "STALE_REV", "cas_stale_rev", f"rc={rc} out={out}")

    rc, out, _ = run_elf("cas", "35", "35", "0xabc", "0xdef")
    check(rc == 4 and out == "HASH_MISMATCH", "cas_hash_mismatch", f"rc={rc} out={out}")

    # 4. interval disjointness
    rc, out, _ = run_elf("disjoint", "0", "10", "10", "25")
    check(rc == 0 and out == "DISJOINT", "disjoint_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("disjoint", "0", "11", "10", "25")
    check(rc == 7 and out == "OVERLAP", "disjoint_overlap", f"rc={rc} out={out}")

    # 5. frame integrity
    crc = fnv1a32(b"state-block-v1")
    rc, out, _ = run_elf("frame", "0x4753504b", hex(crc), "state-block-v1")
    check(rc == 0 and out == "OK", "frame_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("frame", "0xdeadbeef", hex(crc), "state-block-v1")
    check(rc == 5 and out == "BAD_MAGIC", "frame_bad_magic", f"rc={rc} out={out}")

    rc, out, _ = run_elf("frame", "0x4753504b", hex(crc ^ 1), "state-block-v1")
    check(rc == 6 and out == "BAD_CRC", "frame_bad_crc", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=104 suite=native-state-maintenance")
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
