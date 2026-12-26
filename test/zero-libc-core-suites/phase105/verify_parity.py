#!/usr/bin/env python3
"""Parity verifier for Phase 105 zero-libc ELF64 harness (test/evolution-knowledge-exchange.test.mjs)."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "evolution_knowledge_exchange_harness.elf")


def fnv1a64(data: bytes) -> int:
    h = 14695981039346656037
    for b in data:
        h ^= b
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return h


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

    # 2. sync strategies (cold scan, stable warm, merkle delta)
    rc, out, _ = run_elf("strategy", "0", "0xaaa1", "0", "70")
    check(rc == 0 and out == "SCAN recv=70 checked=70 reqs=2", "cold_scan", f"got={out}")

    rc, out, _ = run_elf("strategy", "0xaaa1", "0xaaa1", "70", "70")
    check(rc == 0 and out == "STABLE recv=0 checked=0 reqs=1", "warm_stable", f"got={out}")

    rc, out, _ = run_elf("strategy", "0xaaa1", "0xbbb2", "70", "71")
    check(rc == 0 and out == "MERKLE recv=1 checked=1 reqs=2", "merkle_delta", f"got={out}")

    # 3. hash parity
    canon = "v1|x:int,k:int|add|mul|params:9|mul:int:2"
    exp_h = f"0x{fnv1a64(canon.encode()):016x}"
    rc, out, _ = run_elf("hash", canon)
    check(rc == 0 and out == exp_h, "hash_parity", f"expected={exp_h} got={out}")

    # 4. scope & forged identity verification
    rc, out, _ = run_elf("verify", "learned", exp_h, canon)
    check(rc == 0 and out == "OK", "verify_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("verify", "proposal", exp_h, canon)
    check(rc == 3 and out == "SCOPE_REJECT", "verify_scope_reject", f"rc={rc} out={out}")

    rc, out, _ = run_elf("verify", "learned", exp_h, "v1|x:int,k:int|add|add|params:9|mul:int:2")
    check(rc == 4 and out == "FORGED_ID", "verify_forged_id", f"rc={rc} out={out}")

    # 5. review / retention / explicit recall state machine
    rc, out, _ = run_elf("review", "1", "discard")
    check(rc == 0 and out == "OK next=2", "review_discard", f"rc={rc} out={out}")

    rc, out, _ = run_elf("review", "2", "sync")
    check(rc == 3 and out == "SUPPRESSED", "review_discard_suppresses_sync", f"rc={rc} out={out}")

    rc, out, _ = run_elf("review", "2", "retain")
    check(rc == 0 and out == "OK next=3", "review_retain", f"rc={rc} out={out}")

    rc, out, _ = run_elf("review", "3", "get")
    check(rc == 5 and out == "FORGOTTEN_ERR", "review_forgotten_get", f"rc={rc} out={out}")

    rc, out, _ = run_elf("review", "3", "recall")
    check(rc == 0 and out == "OK next=1", "review_recall", f"rc={rc} out={out}")

    # 6. multi-peer pull resilience
    rc, out, _ = run_elf("peer", "0x02", "0x01")
    check(rc == 0 and out == "RECEIVED ok=1 fail=1", "peer_partial_ok", f"rc={rc} out={out}")

    rc, out, _ = run_elf("peer", "0x00", "0x03")
    check(rc == 5 and out == "ALL_FAILED ok=0 fail=2", "peer_all_failed", f"rc={rc} out={out}")

    # 7. negative unknown cmd
    rc, _, _ = run_elf("nope")
    check(rc == 1, "unknown_cmd_rc1", f"rc={rc}")

    print(f"PARITY=PASS checks={passed}/{total} env=empty phase=105 suite=evolution-knowledge-exchange")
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
