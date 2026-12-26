#!/usr/bin/env python3
"""Parity verifier for Phase 106 zero-libc ELF64 harness (test/native-journal-object-pages.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_journal_object_pages_harness.elf")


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

    # 2. page slicing (page_size=64)
    rc, out, _ = run_elf("page", "0", "321", "321")
    check(rc == 0 and out == "start=0 len=64 off=0 pages=6", "page_first", f"got={out}")

    rc, out, _ = run_elf("page", "64", "321", "321")
    check(rc == 0 and out == "start=64 len=64 off=0 pages=6", "page_boundary", f"got={out}")

    rc, out, _ = run_elf("page", "300", "321", "321")
    check(rc == 0 and out == "start=256 len=64 off=44 pages=6", "page_slice_300", f"got={out}")

    rc, out, _ = run_elf("page", "320", "321", "321")
    check(rc == 0 and out == "start=320 len=1 off=0 pages=6", "page_tail", f"got={out}")

    rc, out, _ = run_elf("page", "0", "0", "0")
    check(rc == 0 and out == "EMPTY", "page_empty", f"got={out}")

    rc, out, _ = run_elf("page", "0", "80", "81")
    check(rc == 3 and out == "HEADER_MISMATCH", "page_header_mismatch", f"rc={rc} out={out}")

    rc, out, _ = run_elf("page", "80", "80", "80")
    check(rc == 4 and out == "BAD_ORDINAL", "page_bad_ordinal", f"rc={rc} out={out}")

    # 3. magic & CRC verification
    crc = fnv1a32(b"obj-page-v1")
    jobj = f"0x{int.from_bytes(b'GSJOBJ01', 'big'):016x}"
    jpack = f"0x{int.from_bytes(b'GSJPACK2', 'big'):016x}"

    rc, out, _ = run_elf("magic", jobj, hex(crc), "obj-page-v1")
    check(rc == 0 and out == "GSJOBJ01", "magic_jobj01", f"rc={rc} out={out}")

    rc, out, _ = run_elf("magic", jpack, hex(crc), "obj-page-v1")
    check(rc == 0 and out == "GSJPACK2", "magic_jpack2", f"rc={rc} out={out}")

    rc, out, _ = run_elf("magic", "0xdeadbeef", hex(crc), "obj-page-v1")
    check(rc == 5 and out == "BAD_MAGIC", "magic_bad", f"rc={rc} out={out}")

    rc, out, _ = run_elf("magic", jpack, hex(crc ^ 1), "obj-page-v1")
    check(rc == 6 and out == "CORRUPT", "magic_corrupt", f"rc={rc} out={out}")

    # 4. streamed writer guards
    rc, out, _ = run_elf("stream", "321", "321")
    check(rc == 0 and out == "OK pages=6", "stream_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("stream", "2", "1")
    check(rc == 3 and out == "ENDED_EARLY", "stream_early", f"rc={rc} out={out}")

    rc, out, _ = run_elf("stream", "1", "2")
    check(rc == 4 and out == "TOO_MANY", "stream_too_many", f"rc={rc} out={out}")

    # 5. compaction CAS race
    rc, out, _ = run_elf("cas", "32", "32", "0xfeed", "0xfeed")
    check(rc == 0 and out == "ACCEPTED", "cas_accepted", f"rc={rc} out={out}")

    rc, out, _ = run_elf("cas", "32", "33", "0xfeed", "0xfeed")
    check(rc == 7 and out == "CONFLICT", "cas_conflict", f"rc={rc} out={out}")

    # 6. unknown cmd negative
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=106 suite=native-journal-object-pages")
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
