#!/usr/bin/env python3
"""Parity verifier for Phase 107 zero-libc ELF64 harness (test/native-material.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_material_harness.elf")


def run_elf(*args: str) -> tuple[int, str, str]:
    p = subprocess.run([ELF, *args], env={}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def ramp(a: int, b: int, t: int) -> int:
    return (a * (255 - t) + b * t + 127) // 255


def blend(src: int, dst: int, a: int) -> int:
    return (src * a + dst * (255 - a) + 127) // 255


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

    # 2. ramp parity
    for a, b, t in [(16, 254, 0), (16, 254, 128), (16, 254, 255), (32, 220, 128), (48, 186, 128)]:
        rc, out, _ = run_elf("ramp", str(a), str(b), str(t))
        exp = str(ramp(a, b, t))
        check(rc == 0 and out == exp, f"ramp_{a}_{b}_{t}", f"exp={exp} got={out}")

    # 3. blend parity
    for s, d, a in [(200, 40, 0), (200, 40, 255), (255, 0, 128), (0, 255, 128), (137, 137, 73)]:
        rc, out, _ = run_elf("blend", str(s), str(d), str(a))
        exp = str(blend(s, d, a))
        check(rc == 0 and out == exp, f"blend_{s}_{d}_{a}", f"exp={exp} got={out}")

    # 4. phase projection
    rc, out, _ = run_elf("phase", "5", "5", "5", "5", "10", "10")
    check(rc == 0 and out == "0", "phase_degenerate", f"got={out}")

    rc, out, _ = run_elf("phase", "10", "0", "20", "0", "15", "0")
    check(rc == 0 and out == "128", "phase_horiz_mid", f"got={out}")

    rc, out, _ = run_elf("phase", "0", "0", "0", "10", "0", "2")
    check(rc == 0 and out == "51", "phase_vert_20pct", f"got={out}")

    rc, out, _ = run_elf("phase", "0", "0", "10", "10", "5", "5")
    check(rc == 0 and out == "128", "phase_diag_mid", f"got={out}")

    # 5. clamping
    rc, out, _ = run_elf("clamp", "-999")
    check(rc == 0 and out == "0", "clamp_neg", f"got={out}")

    rc, out, _ = run_elf("clamp", "999")
    check(rc == 0 and out == "255", "clamp_over", f"got={out}")

    # 6. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=107 suite=native-material")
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
