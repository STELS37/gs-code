#!/usr/bin/env python3
"""Parity verifier for Phase 100 zero-libc ELF64 harness (test/native-components.test.mjs)."""
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_components_harness.elf")
MASK64 = (1 << 64) - 1


def fnv1a_bytes(h: int, data: bytes) -> int:
    for b in data:
        h ^= b
        h = (h * 1099511628211) & MASK64
    return h


def ref_canon_hash(contract: str, dep1: int, dep2: int) -> str:
    lo, hi = (dep1, dep2) if dep1 <= dep2 else (dep2, dep1)
    h = 14695981039346656037
    h = fnv1a_bytes(h, b"gs.component.v1|")
    h = fnv1a_bytes(h, contract.encode("utf-8"))
    h = fnv1a_bytes(h, b"|")
    h = fnv1a_bytes(h, struct.pack("<Q", lo))
    h = fnv1a_bytes(h, struct.pack("<Q", hi))
    return f"{h:016x}"


def run_elf(*args: str) -> tuple[int, str, str]:
    p = subprocess.run([ELF, *args], env={}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def main() -> int:
    passed = 0
    total = 0

    def check(cond: bool, label: str, detail: str = "") -> None:
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL [{label}]: {detail}", file=sys.stderr)
            raise SystemExit(1)
        passed += 1

    # 1. selftest
    rc, out, err = run_elf("--selftest")
    check(rc == 0 and "SELFTEST=PASS tests=12/12" in out, "selftest", f"rc={rc} out={out!r} err={err!r}")

    # 2. canon_hash order invariance
    e1 = ref_canon_hash("fn(i64)->i64", 0x1111, 0x2222)
    rc, out1, _ = run_elf("canon_hash", "fn(i64)->i64", "0x1111", "0x2222")
    check(rc == 0 and out1 == e1, "canon_hash_1", f"{out1} != {e1}")
    rc, out2, _ = run_elf("canon_hash", "fn(i64)->i64", "0x2222", "0x1111")
    check(rc == 0 and out2 == e1, "canon_hash_order_invariant", f"{out2} != {e1}")

    # 3. canon_hash distinguishes contract
    e2 = ref_canon_hash("fn(i64,i64)->i64", 0x1111, 0x2222)
    rc, out3, _ = run_elf("canon_hash", "fn(i64,i64)->i64", "0x1111", "0x2222")
    check(rc == 0 and out3 == e2 and out3 != out1, "canon_hash_contract_diff", f"{out3}")

    # 4. merge_decl exact reuse / add / conflict
    rc, out, _ = run_elf("merge_decl", "0xaa", f"0x{e1}", "0xbb", f"0x{e1}")
    check(rc == 0 and out == "REUSE", "merge_reuse_renamed", f"rc={rc} out={out}")
    rc, out, _ = run_elf("merge_decl", "0xaa", f"0x{e1}", "0xbb", f"0x{e2}")
    check(rc == 0 and out == "ADD", "merge_add_independent", f"rc={rc} out={out}")
    rc, out, _ = run_elf("merge_decl", "0xaa", f"0x{e1}", "0xaa", f"0x{e2}")
    check(rc == 3 and out == "CONFLICT", "merge_conflict_fail_closed", f"rc={rc} out={out}")

    # 5. link_check ok / stale / mismatch
    rc, out, _ = run_elf("link_check", "7", "7", f"0x{e1}", f"0x{e1}")
    check(rc == 0 and out == "LINK_OK", "link_ok", f"rc={rc} out={out}")
    rc, out, _ = run_elf("link_check", "7", "8", f"0x{e1}", f"0x{e1}")
    check(rc == 4 and out == "STALE_DECL", "link_stale_decl", f"rc={rc} out={out}")
    rc, out, _ = run_elf("link_check", "7", "7", f"0x{e1}", f"0x{e2}")
    check(rc == 5 and out == "CONTRACT_MISMATCH", "link_contract_mismatch", f"rc={rc} out={out}")

    # 6. graph_closure omits unrelated declarations
    rc, out, _ = run_elf("graph_closure", "0", "0x2", "0x4", "0x0", "0x10", "0x0")
    check(rc == 0 and out == f"{0x07:016x}", "graph_closure_portable", f"rc={rc} out={out}")
    rc, out, _ = run_elf("graph_closure", "3", "0x2", "0x4", "0x0", "0x10", "0x0")
    check(rc == 0 and out == f"{0x18:016x}", "graph_closure_other_root", f"rc={rc} out={out}")

    # 7. negative unknown command fail-closed
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=100 suite=native-components")
    return 0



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

if __name__ == "__main__":
    _gs_verify_zero_libc_oracle()
    raise SystemExit(main())
