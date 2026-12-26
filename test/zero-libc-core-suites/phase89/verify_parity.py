#!/usr/bin/env python3
import base64, os, re, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_greenchat_slices_core_harness.elf")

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

for raw, d, mn, mx, exp in [
    ("42", "10", "1", "100", "page=42"),
    ("0", "10", "1", "100", "page=1"),
    ("999", "10", "1", "100", "page=100"),
    ("abc", "10", "1", "100", "page=10"),
]:
    expect(("page", raw, d, mn, mx), 0, exp)

for ip, exp in [
    ("127.0.0.1", "forbidden=1"),
    ("10.0.0.1", "forbidden=1"),
    ("169.254.169.254", "forbidden=1"),
    ("172.16.0.5", "forbidden=1"),
    ("192.168.1.1", "forbidden=1"),
    ("8.8.8.8", "forbidden=0"),
    ("1.1.1.1", "forbidden=0"),
    ("1.2.3.999", "forbidden=1"),
]:
    expect(("netguard", ip), 0, exp)

for asset, amt, exp in [
    ("gcoin", 1500000, "class=gcoin toFees=1250000 toRevenue=250000 conserved=1"),
    ("gfiat", 1000000, "class=stable toFees=800000 toRevenue=200000 conserved=1"),
    ("demo", 500, "class=demo toFees=500 toRevenue=0 conserved=1"),
]:
    expect(("fee", asset, str(amt)), 0, exp)

expect(("gusd", "1000000000000", "1050000000000", "1000000000", "1000500000", "10", "300", "100", "75"), 0, "healthy=1 reason=ok")
expect(("gusd", "1000000000000", "1050000000000", "980000000", "980000000", "10", "300", "100", "75"), 0, "healthy=0 reason=stable_depeg")
expect(("gusd", "1000000000000", "900000000000", "1000000000", "1000000000", "10", "300", "100", "75"), 0, "healthy=0 reason=reserve_shortfall")
expect(("gusd", "1000000000000", "1050000000000", "1000000000", "1000000000", "301", "300", "100", "75"), 0, "healthy=0 reason=stale_oracle")
expect(("gusd", "1000000000000", "1050000000000", "1000000000", "1008000000", "10", "300", "100", "75"), 0, "healthy=0 reason=oracle_divergence")

for s in ["Order 123456 vs 1234567", "no digits", "pin=9876543210!"]:
    exp = re.sub(r"\d{7,}", "#######", s)
    expect(("redact", s), 0, exp)

expect(("int64", "9223372036854775807"), 0, "ok=1 val=9223372036854775807")
expect(("int64", "9223372036854775808"), 2, "ok=0")

for s in ["12345678901234567890", "foo"]:
    exp = base64.b32encode(s.encode("ascii")).decode("ascii").rstrip("=")
    expect(("base32", s), 0, exp)

expect(("bad",), 2, "")
expect(("fee", "unknown", "100"), 2, "")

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
