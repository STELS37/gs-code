#!/usr/bin/env python3
"""Parity verifier for Phase 113 zero-libc ELF64 harness (test/native-relations-constraints.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_relations_constraints_harness.elf")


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
    check(rc == 0 and "SELFTEST=PASS tests=10/10" in out, "selftest", f"rc={rc} out={out!r} err={err!r}")

    # 2. FK & assert-empty invariants
    rc, out, _ = run_elf("fk", "0", "0", "0")
    check(rc == 3 and out == "REF_VIOLATED", "fk_missing", f"rc={rc} out={out}")

    rc, out, _ = run_elf("fk", "1", "1", "0")
    check(rc == 4 and out == "ASSERT_EMPTY_VIOLATED", "fk_closed_undone", f"rc={rc} out={out}")

    rc, out, _ = run_elf("fk", "1", "1", "1")
    check(rc == 0 and out == "OK", "fk_ok", f"rc={rc} out={out}")

    # 3. claim action
    rc, out, _ = run_elf("claim", "1", "0", "0", "1", "0")
    check(rc == 0 and out == "OK ver=1 changed=1", "claim_acquire", f"rc={rc} out={out}")

    rc, out, _ = run_elf("claim", "1", "0", "1", "1", "1")
    check(rc == 0 and out == "OK ver=1 changed=0", "claim_idempotent", f"rc={rc} out={out}")

    rc, out, _ = run_elf("claim", "1", "0", "1", "2", "1")
    check(rc == 7 and out == "OCCUPIED", "claim_occupied", f"rc={rc} out={out}")

    # 4. finish action
    rc, out, _ = run_elf("finish", "1", "0", "1", "1", "1", "0", "0")
    check(rc == 0 and out == "OK ver=2 replayed=0", "finish_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("finish", "1", "1", "0", "1", "2", "1", "1")
    check(rc == 0 and out == "OK ver=2 replayed=1", "finish_replay", f"rc={rc} out={out}")

    rc, out, _ = run_elf("finish", "1", "1", "0", "1", "2", "1", "0")
    check(rc == 8 and out == "RECEIPT_CONFLICT", "finish_conflict", f"rc={rc} out={out}")

    rc, out, _ = run_elf("finish", "1", "0", "1", "2", "1", "0", "0")
    check(rc == 9 and out == "NOT_OWNER", "finish_not_owner", f"rc={rc} out={out}")

    # 5. post-state total guard
    rc, out, _ = run_elf("total", "2", "2")
    check(rc == 0 and out == "OK", "total_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("total", "3", "2")
    check(rc == 10 and out == "CANDIDATE_TOTAL_INVALID", "total_invalid", f"rc={rc} out={out}")

    # 6. observation guard
    rc, out, _ = run_elf("observe", "1", "0")
    check(rc == 0 and out == "OK", "observe_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("observe", "0", "0")
    check(rc == 11 and out == "NOT_READ_ONLY", "observe_not_ro", f"rc={rc} out={out}")

    rc, out, _ = run_elf("observe", "1", "1")
    check(rc == 12 and out == "CYCLIC_OBS", "observe_cyclic", f"rc={rc} out={out}")

    # 7. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=113 suite=native-relations-constraints")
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
