#!/usr/bin/env python3
"""Parity verifier for Phase 110 zero-libc ELF64 harness (test/native-path.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_path_harness.elf")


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

    # 1. selftest (includes 891-point crossing & reversal identity grid)
    rc, out, err = run_elf("--selftest")
    check(rc == 0 and "SELFTEST=PASS tests=10/10" in out, "selftest", f"rc={rc} out={out!r} err={err!r}")

    # 2. crossing sign
    for a, b, y, exp in [(0, 4, 0, "1"), (0, 4, 4, "0"), (4, 0, 2, "-1"), (4, 0, 4, "0"), (-2, -2, -2, "0")]:
        rc, out, _ = run_elf("cross", str(a), str(b), str(y))
        check(rc == 0 and out == exp, f"cross_{a}_{b}_{y}", f"exp={exp} got={out}")

    # 3. fill rules
    rc, out, _ = run_elf("fill", "evenodd", "2")
    check(rc == 0 and out == "OUTSIDE", "fill_evenodd_2", f"got={out}")

    rc, out, _ = run_elf("fill", "evenodd", "-1")
    check(rc == 0 and out == "INSIDE", "fill_evenodd_neg1", f"got={out}")

    rc, out, _ = run_elf("fill", "nonzero", "2")
    check(rc == 0 and out == "INSIDE", "fill_nonzero_2", f"got={out}")

    rc, out, _ = run_elf("fill", "nonzero", "0")
    check(rc == 0 and out == "OUTSIDE", "fill_nonzero_0", f"got={out}")

    rc, out, _ = run_elf("fill", "bad", "1")
    check(rc == 3 and out == "BAD_RULE", "fill_bad_rule", f"rc={rc} out={out}")

    # 4. topology validation
    rc, out, _ = run_elf("topo", "MLLLZMLZ")
    check(rc == 0 and out == "VALID contours=2", "topo_valid_2", f"got={out}")

    rc, out, _ = run_elf("topo", "MZ")
    check(rc == 4 and out == "INVALID", "topo_empty_contour", f"rc={rc} out={out}")

    rc, out, _ = run_elf("topo", "ML")
    check(rc == 4 and out == "INVALID", "topo_unclosed", f"rc={rc} out={out}")

    # 5. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=110 suite=native-path")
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
