#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "evolution_component_core_harness.elf")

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

expect(("iterate", "2", "0"), 0, "result=0")
expect(("iterate", "2", "1000000000000"), 0, "result=2000000000000")
expect(("iterate", "3", "7"), 0, "result=21")
expect(("iterate", "2", "-1"), 2, "error=precondition")

expect(("compose", "2", "1", "3", "0"), 0, "result=2")
expect(("compose", "2", "1", "3", "10"), 0, "result=52")
expect(("compose", "2", "1", "3", "-5"), 2, "error=precondition")

expect(("dedup", "2", "2", "1", "2", "2", "1"), 0, "status=reused inserted=0 checks=0 records=1")
expect(("dedup", "2", "2", "1", "2", "3", "1"), 0, "status=recorded inserted=1 checks=1 records=2")
expect(("dedup", "2", "2", "1", "2", "2", "0"), 0, "status=recorded inserted=1 checks=1 records=2")

expect(("link", "8", "3", "1"), 0, "naive=8 linked=3 preexisting=1 saved=5")
expect(("link", "4", "2", "0"), 0, "naive=4 linked=2 preexisting=0 saved=2")
expect(("link", "2", "5", "0"), 2, "")

expect(("domain", "1", "0"), 0, "partial=1 match=chained")
expect(("domain", "1", "1"), 0, "partial=0 match=algorithm")
expect(("domain", "0", "0"), 0, "partial=0 match=algorithm")

expect(("clean", "0", "0", "0"), 0, "clean=1")
expect(("clean", "1", "0", "0"), 2, "clean=0")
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
