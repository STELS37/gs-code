#!/usr/bin/env python3
"""Parity verifier for Phase 114 zero-libc ELF64 harness (test/native-relations.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_relations_harness.elf")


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

    # 2. profit join+group
    rc, out, _ = run_elf("profit", "1", "1", "20", "9")
    check(rc == 0 and out == "INCLUDED profit=11", "profit_initial_a", f"got={out}")

    rc, out, _ = run_elf("profit", "1", "1", "30", "6")
    check(rc == 0 and out == "INCLUDED profit=24", "profit_b", f"got={out}")

    rc, out, _ = run_elf("profit", "1", "1", "100", "37")
    check(rc == 0 and out == "INCLUDED profit=63", "profit_mcp", f"got={out}")

    rc, out, _ = run_elf("profit", "0", "1", "50", "10")
    check(rc == 0 and out == "EXCLUDED", "profit_pending_excluded", f"got={out}")

    # 3. read-set filter
    rc, out, _ = run_elf("readset", "1", "1", "0", "0")
    check(rc == 0 and out == "SKIP", "readset_skip", f"got={out}")

    rc, out, _ = run_elf("readset", "1", "1", "0", "5")
    check(rc == 0 and out == "EVAL", "readset_eval", f"got={out}")

    # 4. zero-sum membership delta
    rc, out, _ = run_elf("group", "0", "1", "0", "1")
    check(rc == 0 and out == "PRESENT sum=0 n=2", "group_present_zero_sum", f"got={out}")

    rc, out, _ = run_elf("group", "0", "1", "0", "-1")
    check(rc == 0 and out == "EMPTY sum=0 n=0", "group_empty", f"got={out}")

    # 5. apply checks
    rc, out, _ = run_elf("apply", "1", "1", "1")
    check(rc == 0 and out == "OK", "apply_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("apply", "0", "1", "1")
    check(rc == 3 and out == "REV_CONFLICT", "apply_rev_conflict", f"rc={rc} out={out}")

    rc, out, _ = run_elf("apply", "1", "1", "0")
    check(rc == 4 and out == "INVALID_INT", "apply_invalid_int", f"rc={rc} out={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=114 suite=native-relations")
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
