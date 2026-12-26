#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_relation_demand_core_harness.elf")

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

expect(("profit", "0", "A"), 0, "revenue=150 cost=45 profit=105 orders=2")
expect(("profit", "0", "B"), 0, "revenue=80 cost=7 profit=73 orders=1")
expect(("profit", "0", "M"), 0, "row=null")
expect(("profit", "1", "A"), 0, "row=null")
expect(("profit", "1", "B"), 0, "revenue=191 cost=32 profit=159 orders=2")
expect(("profit", "1", "M"), 0, "row=null")
expect(("profit", "2", "A"), 2, "")

expect(("join", "2", "5"), 0, "sum=7 product=4")
expect(("join", "4", "6"), 0, "sum=10 product=16")
expect(("join", "3", "6"), 0, "sum=9 product=9")

expect(("rev", "0", "0"), 0, "ok=1")
expect(("rev", "1", "1"), 0, "ok=1")
expect(("rev", "0", "1"), 2, "ok=0 error=revision-conflict")

expect(("budget", "120", "1000"), 0, "fallbacks=0 derivedRows=0")
expect(("budget", "999", "1000"), 0, "fallbacks=0 derivedRows=0")
expect(("budget", "1000", "1000"), 0, "fallbacks=1 derivedRows=0")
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
