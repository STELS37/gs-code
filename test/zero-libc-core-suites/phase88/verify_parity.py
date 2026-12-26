#!/usr/bin/env python3
import math, os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_tensor_wasm_residency_core_harness.elf")

def run(*args):
    p = subprocess.run(["env", "-i", "PATH=", ELF, *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()

def py_dedup(spec):
    seen = {}
    for item in spec.split(","):
        k, v = item.split(":")
        sz = int(v)
        if k in seen:
            assert seen[k] == sz
        else:
            seen[k] = sz
    return len(seen), sum(seen.values())

def py_plan(primary, cand, exp_rep):
    _, cb = py_dedup(cand)
    if exp_rep == 1:
        return "replicated", 0, cb, cb
    if primary == "-":
        return "shared", cb, 0, cb
    p_keys = {i.split(":")[0] for i in primary.split(",")}
    c_keys = {i.split(":")[0] for i in cand.split(",")}
    ov = len(p_keys & c_keys)
    if ov == len(c_keys):
        return "reuse", 0, 0, 0
    if ov == 0:
        return "shared", cb, 0, cb
    return "replicated", 0, cb, cb

checks = 0
passed = 0

rc, out = run("--selftest")
checks += 1
if rc == 0 and out == "SELFTEST_PASS 8/8":
    passed += 1
else:
    print(f"FAIL selftest: rc={rc} got={out!r}")

for spec in [
    "q:16,p:16,p:16",
    "a:8,b:8,c:8",
    "w:16,alias:16,w:16",
    "k:32",
]:
    u, b = py_dedup(spec)
    exp = f"unique={u} bytes={b} copy=0"
    rc, out = run("dedup", spec)
    checks += 1
    if rc == 0 and out == exp:
        passed += 1
    else:
        print(f"FAIL dedup {spec}: rc={rc} got={out!r} exp={exp!r}")

for prim, cand, er in [
    ("-", "w:16,w:16", 0),
    ("a:8,b:8", "a:8", 0),
    ("a:8,b:8", "a:8,c:8", 0),
    ("a:8,b:8", "b:8", 1),
    ("a:8,b:8", "x:12,y:4", 0),
    ("a:8,b:8", "a:8,b:8", 0),
]:
    d, up, rep, add = py_plan(prim, cand, er)
    exp = f"decision={d} upload={up} replica={rep} add={add}"
    rc, out = run("plan", prim, cand, str(er))
    checks += 1
    if rc == 0 and out == exp:
        passed += 1
    else:
        print(f"FAIL plan {prim} {cand} {er}: rc={rc} got={out!r} exp={exp!r}")

for res, par, scr in [
    (65536, 20, 160000),
    (65536, 16, 280000),
    (131072, 32, 1024),
    (65536, 32, 65504),
]:
    needed = par + scr
    after = res if needed <= res else ((needed + 65535) // 65536) * 65536
    exp = f"reserved={after} pages={after // 65536} grown={1 if after > res else 0} arenas=1"
    rc, out = run("grow", str(res), str(par), str(scr))
    checks += 1
    if rc == 0 and out == exp:
        passed += 1
    else:
        print(f"FAIL grow {res} {par} {scr}: rc={rc} got={out!r} exp={exp!r}")

for fmt, elems, gsz in [
    ("int4", 12, 4),
    ("int8", 64, 8),
    ("int4", 15, 4),
]:
    groups = math.ceil(elems / gsz)
    dense = elems * 4
    packed = (math.ceil(elems / 2) if fmt == "int4" else elems) + groups * 2
    exp = f"packed={packed} dense={dense} compact={1 if packed < dense else 0}"
    rc, out = run("pack", fmt, str(elems), str(gsz))
    checks += 1
    if rc == 0 and out == exp:
        passed += 1
    else:
        print(f"FAIL pack {fmt} {elems} {gsz}: rc={rc} got={out!r} exp={exp!r}")

rc, out = run("fork", "512", "2")
checks += 1
if rc == 0 and out.startswith("upload=0 copy=0 arenas=1 workspaces=2 params=512 hash="):
    passed += 1
else:
    print(f"FAIL fork: rc={rc} got={out!r}")

for bad in [("bad",), ("plan", "-", "a:8", "2"), ("pack", "fp16", "8", "4"), ("fork", "512", "0"), ("dedup", "a:8,a:16")]:
    rc, _ = run(*bad)
    checks += 1
    if rc == 2:
        passed += 1
    else:
        print(f"FAIL bad {bad}: rc={rc}")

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
