#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_visual_composition_core_harness.elf")

def run(*args):
    p = subprocess.run(["env", "-i", "PATH=", ELF, *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()

checks = 0
passed = 0

def expect(args, exp_rc, exp_out):
    global checks, passed
    checks += 1
    rc, out = run(*args)
    if rc == exp_rc and out == exp_out:
        passed += 1
    else:
        print(f"FAIL {args}: rc={rc} got={out!r} exp={exp_rc}/{exp_out!r}")

expect(("--selftest",), 0, "SELFTEST_PASS 8/8")

for w in [3, 4, 5, 99, 100, 101, 159]:
    a = (w + 1) // 3
    b = w - a
    expect(("split3", str(w)), 0, f"status=placed a_x=0 a_w={a} b_x={a} b_w={b}")

expect(("coupled", "300", "20"), 0, "status=placed a_x=40 a_y=14 a_w=60 a_h=20 b_x=80 b_y=10 b_w=220 b_h=20")
expect(("coupled", "80", "20"), 0, "status=unresolved")

expect(("center", "400"), 0, "status=placed a_x=110 a_w=80 b_x=210 b_w=80")
expect(("center", "200"), 0, "status=placed a_x=10 a_w=80 b_x=110 b_w=80")
expect(("center", "170"), 0, "status=unresolved")

expect(("fixed", "100"), 0, "status=placed a_x=0 a_w=100")
expect(("fixed", "101"), 0, "status=unresolved")

expect(("clip", "20", "10"), 0, "status=unresolved")
expect(("clip", "10", "20"), 0, "status=placed")

expect(("interval", "100", "100", "100"), 0, "match=1")
expect(("interval", "100", "100", "99"), 0, "match=0")
expect(("interval", "200", "100", "150"), 2, "")
expect(("bad",), 2, "")

print(f"PARITY_RESULT={passed}/{checks}")
sys.exit(0 if passed == checks else 1)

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

_gs_verify_zero_libc_oracle()
