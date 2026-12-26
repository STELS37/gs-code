#!/usr/bin/env python3
"""Parity verifier for Phase 115 zero-libc ELF64 harness (test/native-zero-dependency-audit.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_zero_dependency_audit_harness.elf")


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

    # 2. static import classification
    rc, out, _ = run_elf("dep", "node:fs")
    check(rc == 0 and out == "BUILTIN", "dep_builtin", f"rc={rc} out={out}")

    rc, out, _ = run_elf("dep", "../src/native-language.mjs")
    check(rc == 0 and out == "LOCAL", "dep_local", f"rc={rc} out={out}")

    rc, out, _ = run_elf("dep", "zod")
    check(rc == 3 and out == "EXTERNAL", "dep_external_zod", f"rc={rc} out={out}")

    rc, out, _ = run_elf("dep", "z3-solver")
    check(rc == 3 and out == "EXTERNAL", "dep_external_z3", f"rc={rc} out={out}")

    # 3. ELF header sanity
    rc, out, _ = run_elf("elf", "0x7f454c46", "200")
    check(rc == 0 and out == "VALID_ELF", "elf_valid", f"rc={rc} out={out}")

    rc, out, _ = run_elf("elf", "0x7f454c46", "176")
    check(rc == 4 and out == "TOO_SMALL", "elf_too_small", f"rc={rc} out={out}")

    rc, out, _ = run_elf("elf", "0xdeadbeef", "4096")
    check(rc == 5 and out == "BAD_ELF", "elf_bad_magic", f"rc={rc} out={out}")

    # 4. bootstrap fixed point
    rc, out, _ = run_elf("fixedpoint", "0xabc123", "0xabc123")
    check(rc == 0 and out == "FIXED_POINT_OK", "fp_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("fixedpoint", "0xabc123", "0xabc124")
    check(rc == 6 and out == "DRIFT", "fp_drift", f"rc={rc} out={out}")

    # 5. verdict coverage mask
    rc, out, _ = run_elf("verdicts", "0x3ff")
    check(rc == 0 and out == "COMPLETE 10/10", "verdicts_complete", f"rc={rc} out={out}")

    rc, out, _ = run_elf("verdicts", "0x1ff")
    check(rc == 7 and out == "INCOMPLETE 9/10", "verdicts_incomplete", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=115 suite=native-zero-dependency-audit")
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
