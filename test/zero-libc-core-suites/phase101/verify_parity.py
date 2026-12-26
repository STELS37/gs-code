#!/usr/bin/env python3
"""Parity verifier for Phase 101 zero-libc ELF64 harness (test/native-dns-storage-wire-parity.test.mjs)."""
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_dns_storage_wire_parity_harness.elf")


def ref_dns_query(qid: int, host: str, qtype: int) -> str:
    hdr = struct.pack(">HHHHHH", qid, 0x0100, 1, 0, 0, 0)
    labels = b""
    h = host.rstrip(".")
    if h:
        for part in h.split("."):
            b = part.encode("ascii")
            labels += bytes([len(b)]) + b
    labels += b"\x00"
    return (hdr + labels + struct.pack(">HH", qtype, 1)).hex()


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

    # 2. dns_query wire parity
    for qid, host, qtype in [(0x1234, "example.com", 1), (0xbeef, "a.b.c.", 28), (0x0042, ".", 16)]:
        exp = ref_dns_query(qid, host, qtype)
        rc, out, _ = run_elf("dns_query", str(qid), host, str(qtype))
        check(rc == 0 and out == exp, f"dns_query_{host}", f"rc={rc} got={out} exp={exp}")

    # 3. dns_validate positive & malformed packets
    valid_pkt = ref_dns_query(0x1234, "example.com", 1)
    rc, out, _ = run_elf("dns_validate", valid_pkt)
    check(rc == 0 and out == "OK", "dns_validate_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("dns_validate", "123401000001")
    check(rc == 3 and out == "INVALID", "dns_validate_truncated", f"rc={rc} out={out}")

    loop_pkt = "123401000001000000000000c00c00010001"
    rc, out, _ = run_elf("dns_validate", loop_pkt)
    check(rc == 7 and out == "INVALID", "dns_validate_ptr_loop", f"rc={rc} out={out}")

    # 4. gsrp_geom parity
    rc, out, _ = run_elf("gsrp_geom", "4096", "64", "32", "100")
    check(rc == 0 and out == "OK free=832", "gsrp_valid_4096", f"rc={rc} out={out}")

    rc, out, _ = run_elf("gsrp_geom", "1000", "64", "32", "10")
    check(rc == 3 and out == "INVALID", "gsrp_unaligned", f"rc={rc} out={out}")

    rc, out, _ = run_elf("gsrp_geom", "512", "64", "64", "10")
    check(rc == 7 and out == "INVALID", "gsrp_overflow", f"rc={rc} out={out}")

    # 5. negative unknown command fail-closed
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=101 suite=native-dns-storage-wire-parity")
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
