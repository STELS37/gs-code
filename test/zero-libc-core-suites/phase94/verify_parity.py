#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_arithmetic_economy_core_harness.elf")

def run(*args):
    p = subprocess.run(["env", "-i", "PATH=", ELF, *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()

def py_knapsack(spec, budget):
    items = [(int(c), int(b)) for c, b in (tok.split(":") for tok in spec.split(","))]
    best = (0, 0, 0)
    for mask in range(1, 1 << len(items)):
        sc = sn = 0
        ok = True
        for i, (c, b) in enumerate(items):
            if mask & (1 << i):
                if b <= c or sc + c > budget:
                    ok = False
                    break
                sc += c
                sn += b - c
        if ok and (sn > best[0] or (sn == best[0] and sc < best[1])):
            best = (sn, sc, mask)
    return best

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

for spec, budget in [
    ("6:19,5:15,5:15,1:1,11:1000", 10),
    ("6:19,5:15", 0),
    ("6:19,5:15,5:15", 6),
    ("2:2,3:1,4:10", 10),
    ("3:10,4:12,5:14,2:9,7:20", 9),
    ("1:5,2:6,3:7,4:8,5:9,6:10,7:11,8:30", 12),
]:
    net, cost, mask = py_knapsack(spec, budget)
    expect(("portfolio", spec, str(budget)), 0, f"method=exact-frontier net={net} cost={cost} mask={mask}")

for x, y, k in [(12, 7, 5), (-5, 3, 7), (1000, 999, 0), (0, 10, -3)]:
    v = (x - y) * (x + y) + k
    expect(("diff_squares", str(x), str(y), str(k)), 0, f"lhs={v} rhs={v} eq=1")

expect(("admit", "9000", "1000"), 0, "admit=1 threshold=9000")
expect(("admit", "8500", "1000"), 0, "admit=1 threshold=9000")
expect(("admit", "9001", "1000"), 0, "admit=0 threshold=9000")
expect(("admit", "9000", "10000"), 2, "")

expect(("footprint", "0", "5", "0", "7"), 0, "same=1")
expect(("footprint", "0", "5", "0", "8"), 0, "same=0")
expect(("footprint", "1", "7", "0", "7"), 0, "same=0")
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
