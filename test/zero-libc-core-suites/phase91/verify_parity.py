#!/usr/bin/env python3
import os, subprocess, sys, zlib

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_compression_core_harness.elf")

def run(*args):
    p = subprocess.run(["env", "-i", "PATH=", ELF, *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()

def bitrev(v, n):
    out = 0
    for i in range(n):
        out = (out << 1) | ((v >> i) & 1)
    return out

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

for s in ["", "123456789", "Wikipedia", "gs-code-compression-phase91"]:
    b = s.encode("ascii")
    expect(("crc32", s), 0, f"0x{zlib.crc32(b) & 0xffffffff:08x}")
    expect(("adler32", s), 0, f"0x{zlib.adler32(b) & 0xffffffff:08x}")

# Incremental partition invariance
p1, p2 = b"1234", b"56789"
c1 = zlib.crc32(p1) & 0xffffffff
expect(("crc32", p2.decode(), str(c1)), 0, f"0x{zlib.crc32(p1 + p2) & 0xffffffff:08x}")
a1 = zlib.adler32(b"Wiki") & 0xffffffff
expect(("adler32", "pedia", str(a1)), 0, f"0x{zlib.adler32(b'Wikipedia') & 0xffffffff:08x}")

for n in [0, 1234, 65535]:
    expect(("stored", str(n)), 0, f"len={n} nlen={65535 - n} valid=1")
expect(("stored", "65536"), 2, "")

for s in ["", "ABC", "truncation boundary"]:
    b = s.encode("ascii")
    expect(("gzip_trailer", s), 0, f"crc=0x{zlib.crc32(b) & 0xffffffff:08x} isize={len(b)}")

for sym, hl, hc in [(0, 8, 48), (144, 9, 400), (256, 7, 0), (285, 8, 197)]:
    expect(("huff", str(sym)), 0, f"len={hl} code={hc} rev={bitrev(hc, hl)}")
expect(("huff", "288"), 2, "")

expect(("bitrev", "22", "5"), 0, "rev=13")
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
