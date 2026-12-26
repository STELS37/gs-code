#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_certificate_core_harness.elf")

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

for n in [0, 1, 5, 10, 25]:
    s = sum(i * i for i in range(n))
    rhs = 0 if n == 0 else n * (n - 1) * (2 * n - 1)
    expect(("sum_sq", str(n)), 0, f"sum={s} lhs={6 * s} rhs={rhs} eq=1")

expect(("div_unsat", "2", "1"), 0, "status=unreachable")
expect(("div_unsat", "3", "2"), 0, "status=unreachable")
expect(("div_unsat", "3", "6"), 0, "status=satisfiable")
expect(("div_unsat", "0", "1"), 2, "")

expect(("call_safety", "0", "0"), 0, "status=call-safe")
expect(("call_safety", "1", "0"), 0, "status=call-safe")
expect(("call_safety", "-1", "0"), 0, "status=failed failure=call-precondition")

expect(("product_sign", "0", "0"), 0, "status=proven")
expect(("product_sign", "0", "-1"), 0, "status=rejected")

expect(("verify", "1", "3", "1", "1", "1"), 0, "status=verified")
expect(("verify", "0", "3", "1", "1", "1"), 0, "status=rejected")
expect(("verify", "1", "0", "1", "1", "1"), 0, "status=rejected")
expect(("verify", "1", "3", "0", "1", "1"), 0, "status=rejected")
expect(("verify", "1", "3", "1", "0", "1"), 0, "status=rejected")
expect(("verify", "1", "3", "1", "1", "0"), 0, "status=rejected")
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
