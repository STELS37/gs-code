#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_websocket_core_harness.elf")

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

expect(("decode", "818537fa213d7f9f4d5158", "0", "16"), 0, "event=1 consumed=11 len=5 hex=48656c6c6f")
expect(("decode", "818537fa213d7f9f4d5158", "0", "4"), 0, "event=1009 consumed=0 len=0")
expect(("decode", "810548656c6c6f", "0", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "810548656c6c6f", "1", "16"), 0, "event=1 consumed=7 len=5 hex=48656c6c6f")
expect(("decode", "818537fa213d7f9f4d5158", "1", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "8300", "1", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "9100", "1", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "0900", "1", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "82ff8000000000000000", "0", "16"), 0, "event=1002 consumed=0 len=0")
expect(("decode", "8103eda080", "1", "16"), 0, "event=1007 consumed=0 len=0")
expect(("decode", "89026f6b", "1", "16"), 0, "event=9 consumed=4 len=2 hex=6f6b")
expect(("decode", "81", "1", "16"), 0, "event=0 consumed=0 len=0")

for plen, masked in [(0, 0), (5, 1), (126, 0), (126, 1), (65536, 1)]:
    ext = 0 if plen < 126 else (2 if plen <= 65535 else 8)
    expect(("frame_len", str(plen), str(masked)), 0, f"wire={2 + ext + (4 if masked else 0) + plen}")

expect(("utf8", "48656c6c6f"), 0, "valid=1")
expect(("utf8", "eda080"), 0, "valid=0")
expect(("utf8", "f09f8c8d"), 0, "valid=1")
expect(("utf8", "c0af"), 0, "valid=0")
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
