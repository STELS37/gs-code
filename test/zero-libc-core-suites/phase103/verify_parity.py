#!/usr/bin/env python3
"""Parity verifier for Phase 103 zero-libc ELF64 harness (test/native-tensor-portfolio.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_tensor_portfolio_harness.elf")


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

    # 2. batch dedup parity
    rc, out, _ = run_elf("dedup", "8", "16", "32", "101", "101", "202")
    check(rc == 0 and out == "unique=2 reuses=1 elim=4096", "dedup_batch", f"got={out}")

    rc, out, _ = run_elf("dedup", "8", "16", "32", "1", "2", "3")
    check(rc == 0 and out == "unique=3 reuses=0 elim=0", "dedup_unique", f"got={out}")

    # 3. lease accounting
    rc, out, _ = run_elf("lease", "4194304", "0", "65536", "32768")
    check(rc == 0 and out == "OK pinned=32768", "lease_partial_return", f"rc={rc} out={out}")

    rc, out, _ = run_elf("lease", "4194304", "32768", "0", "32768")
    check(rc == 0 and out == "OK pinned=0", "lease_release_zero", f"rc={rc} out={out}")

    rc, out, _ = run_elf("lease", "1024", "900", "200", "0")
    check(rc == 3 and out == "OVER_CAPACITY", "lease_over_cap", f"rc={rc} out={out}")

    rc, out, _ = run_elf("lease", "1024", "100", "0", "200")
    check(rc == 4 and out == "UNDERFLOW", "lease_underflow", f"rc={rc} out={out}")

    # 4. route ranking under pressure
    rc, out, _ = run_elf("route", "65536", "1048576", "40", "12", "25")
    check(rc == 0 and out == "MEMO", "route_memo", f"rc={rc} out={out}")

    rc, out, _ = run_elf("route", "65536", "32768", "40", "12", "25")
    check(rc == 0 and out == "BASELINE", "route_baseline_mem", f"rc={rc} out={out}")

    rc, out, _ = run_elf("route", "65536", "1048576", "95", "12", "25")
    check(rc == 0 and out == "DEFER", "route_defer_cpu", f"rc={rc} out={out}")

    # 5. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=103 suite=native-tensor-portfolio")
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
