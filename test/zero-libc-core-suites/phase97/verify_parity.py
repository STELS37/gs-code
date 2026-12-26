#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_persistent_sequence_core_harness.elf")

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

expect(("edge", "10000", "7000", "0"), 0, "edge=7000")
expect(("edge", "10000", "7000", "1"), 0, "edge=2999")
expect(("edge", "2048", "129", "0"), 0, "edge=129")
expect(("edge", "10", "10", "0"), 2, "")

expect(("sharing", "2048", "128", "1"), 0, "copied=128 reused=1920")
expect(("sharing", "2048", "128", "0"), 0, "copied=0 reused=2048")
expect(("sharing", "64", "128", "1"), 0, "copied=64 reused=0")

expect(("bound", "2048", "-4096", "-3096"), 0, "idx=1000")
expect(("bound", "2048", "2147483648", "2147484648"), 0, "idx=1000")
expect(("bound", "2048", "9007199254730000", "9007199254731000"), 0, "idx=1000")
expect(("bound", "2048", "0", "-5"), 0, "idx=0")
expect(("bound", "2048", "0", "9999"), 0, "idx=2048")

expect(("safe_int", "9007199254740991"), 0, "ok=1")
expect(("safe_int", "-9007199254740991"), 0, "ok=1")
expect(("safe_int", "9007199254740992"), 2, "ok=0")

expect(("splice", "8192", "100", "3", "5"), 0, "len=8194")
expect(("splice", "8192", "8190", "5", "1"), 2, "")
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
