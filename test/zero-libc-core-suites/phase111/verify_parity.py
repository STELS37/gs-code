#!/usr/bin/env python3
"""Parity verifier for Phase 111 zero-libc ELF64 harness (test/native-crypto.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_crypto_harness.elf")


def run_elf(*args: str) -> tuple[int, str, str]:
    p = subprocess.run([ELF, *args], env={}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def u32(x: int) -> int:
    return x & 0xFFFFFFFF


def rotl_pair(a: int, b: int, c: int) -> int:
    x = u32(a) | (u32(b) << 32)
    k = c % 64
    return u32(((x << k) | (x >> (64 - k))) if k else x)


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

    # 2. word primitives parity
    cases = [
        ("u32", -1, 0, "4294967295"),
        ("u32_and", 0xFF0F, 0x0FFF, str(0x0F0F)),
        ("u32_or", 0xF000, 0x00F0, str(0xF0F0)),
        ("u32_xor", 2147483648, 2147483648, "0"),
        ("u32_shl", 1, 31, "2147483648"),
        ("u32_shr", 2147483648, 31, "1"),
        ("u32_rotl", 1, 31, "2147483648"),
        ("u32_rotr", -2147483648, -1, "1"),
        ("u32_add", 4294967295, 1, "0"),
        ("u32_sub", 0, 1, "4294967295"),
        ("u32_mul", 4294967295, 4294967295, "1"),
        ("u32_mul_hi", 4294967295, 4294967295, "4294967294"),
    ]
    for op, a, b, exp in cases:
        rc, out, _ = run_elf("op", op, str(a), str(b))
        check(rc == 0 and out == exp, f"op_{op}", f"exp={exp} got={out}")

    # 3. pair rotation parity
    for a, b, c in [(1, 2147483648, 1), (1, 2147483648, -63), (3, 7, 32), (3, 7, 0)]:
        rc, out, _ = run_elf("pair", str(a), str(b), str(c))
        exp = str(rotl_pair(a, b, c))
        check(rc == 0 and out == exp, f"pair_{a}_{b}_{c}", f"exp={exp} got={out}")

    # 4. negative unknown op / cmd
    rc, out, _ = run_elf("op", "nope", "1", "2")
    check(rc == 3 and out == "BAD_OP", "bad_op", f"rc={rc} out={out}")

    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=111 suite=native-crypto")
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
