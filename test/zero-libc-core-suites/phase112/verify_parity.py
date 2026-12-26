#!/usr/bin/env python3
"""Parity verifier for Phase 112 zero-libc ELF64 harness (native-postgres-scram)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_postgres_scram_harness.elf")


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

    # 2. mechanism selection
    rc, out, _ = run_elf("mech", "1", "1", "0")
    check(rc == 0 and out == "SCRAM_SHA256_PLUS", "mech_plus", f"rc={rc} out={out}")

    rc, out, _ = run_elf("mech", "0", "1", "0")
    check(rc == 0 and out == "SCRAM_SHA256", "mech_plain", f"rc={rc} out={out}")

    rc, out, _ = run_elf("mech", "0", "1", "1")
    check(rc == 3 and out == "PLUS_REQUIRED", "mech_plus_required", f"rc={rc} out={out}")

    rc, out, _ = run_elf("mech", "0", "0", "0")
    check(rc == 4 and out == "NO_MECH", "mech_none", f"rc={rc} out={out}")

    # 3. auth final verification
    rc, out, _ = run_elf("auth", "1", "0")
    check(rc == 0 and out == "AUTH_OK", "auth_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("auth", "1", "1")
    check(rc == 5 and out == "TERMINAL_FAIL", "auth_terminal_fail", f"rc={rc} out={out}")

    rc, out, _ = run_elf("auth", "0", "0")
    check(rc == 6 and out == "UNVERIFIED", "auth_unverified", f"rc={rc} out={out}")

    # 4. constant-time server signature compare
    sig = "v=6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4="
    bad = "v=6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G5="
    rc, out, _ = run_elf("sig", sig, sig)
    check(rc == 0 and out == "SIG_OK", "sig_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("sig", sig, bad)
    check(rc == 7 and out == "SIG_MISMATCH", "sig_mismatch", f"rc={rc} out={out}")

    # 5. channel binding downgrade guard
    rc, out, _ = run_elf("bind", "1", "1", "1")
    check(rc == 0 and out == "BIND_OK", "bind_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("bind", "1", "0", "1")
    check(rc == 8 and out == "DOWNGRADE", "bind_downgrade", f"rc={rc} out={out}")

    rc, out, _ = run_elf("bind", "1", "1", "0")
    check(rc == 9 and out == "BIND_MISMATCH", "bind_mismatch", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=112 suite=native-postgres-scram")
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
