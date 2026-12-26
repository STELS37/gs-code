#!/usr/bin/env python3
"""Parity verifier for Phase 108 zero-libc ELF64 harness (test/evolution-generalize.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "evolution_generalize_harness.elf")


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

    # 2. joint relative repair
    rc, out, _ = run_elf("joint", "20", "30", "40", "3", "5", "7")
    check(rc == 0 and out == "23,35,47", "joint_deltas", f"got={out}")

    rc, out, _ = run_elf("joint", "0", "-5", "10", "3", "5", "-2")
    check(rc == 0 and out == "3,0,8", "joint_signed", f"got={out}")

    # 3. positional argument binding
    rc, out, _ = run_elf("bind", "2", "2", "9", "4")
    check(rc == 0 and out == "13", "bind_ok", f"got={out}")

    rc, out, _ = run_elf("bind", "2", "3", "9", "4")
    check(rc == 3 and out == "ARITY_MISMATCH", "bind_arity_mismatch", f"rc={rc} out={out}")

    # 4. contract & affected-caller gate
    rc, out, _ = run_elf("contract", "35", "10", "0")
    check(rc == 0 and out == "PROVEN", "contract_proven", f"rc={rc} out={out}")

    rc, out, _ = run_elf("contract", "8", "10", "0")
    check(rc == 4 and out == "CONTRACT_FAIL", "contract_fail", f"rc={rc} out={out}")

    rc, out, _ = run_elf("contract", "35", "10", "1")
    check(rc == 5 and out == "CALLER_BREAK", "contract_caller_break", f"rc={rc} out={out}")

    # 5. coupled fragment transplant guard
    rc, out, _ = run_elf("coupled", "0", "5", "3", "8")
    check(rc == 6 and out == "SAMPLE_REJECTED", "coupled_isolated_reject", f"rc={rc} out={out}")

    rc, out, _ = run_elf("coupled", "1", "5", "3", "8")
    check(rc == 0 and out == "COUPLED_OK", "coupled_joint_ok", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=108 suite=evolution-generalize")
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
