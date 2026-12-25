#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "native_proof_cache_core_harness.elf")


def run(*args):
    p = subprocess.run(
        [BIN, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def splitmix64(x):
    mask = (1 << 64) - 1
    x = (x + 0x9E3779B97F4A7C15) & mask
    x = ((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9) & mask
    x = ((x ^ (x >> 27)) * 0x94D049BB133111EB) & mask
    return (x ^ (x >> 31)) & mask


def ref_mac(key_id, sem_hash, st_code):
    h = splitmix64(key_id ^ 0xA5A5A5A55A5A5A5A)
    h = splitmix64(h ^ sem_hash)
    h = splitmix64(h ^ ((st_code * 0x517CC1B727220A95) & ((1 << 64) - 1)))
    return h


MAC_FAIL = ref_mac(42, 1001, 2)
MAC_PROVEN = ref_mac(42, 1001, 1)

CASES = [
    # Selftest
    (("--selftest",), 0, "SELFTEST_PASS native_proof_cache=8/8"),
    # Mode hardening
    (("cache_mode", "0700"), 0, "OK cache_mode secure=1 masked=0"),
    (("cache_mode", "0600"), 0, "OK cache_mode secure=1 masked=0"),
    (("cache_mode", "0644"), 1, "ERR=insecure_mode"),
    (("cache_mode", "0755"), 1, "ERR=insecure_mode"),
    (("cache_mode", "0710"), 1, "ERR=insecure_mode"),
    # Keyed MAC computation
    (("proof_mac", "42", "1001", "failed"), 0, f"OK proof_mac mac={MAC_FAIL}"),
    (("proof_mac", "42", "1001", "proven"), 0, f"OK proof_mac mac={MAC_PROVEN}"),
    (("proof_mac", "42", "1001", "bogus"), 1, "ERR=invalid_status"),
    # Row verification (valid + tampered status + lost/rotated key)
    (("verify_row", "42", "42", "1001", "failed", str(MAC_FAIL)), 0, "OK verify_row valid=1 status=failed"),
    (("verify_row", "42", "42", "1001", "proven", str(MAC_FAIL)), 1, "ERR=invalid_mac invalid=1"),
    (("verify_row", "99", "42", "1001", "failed", str(MAC_FAIL)), 1, "ERR=key_mismatch invalid=1"),
    # Cache step accounting
    (("cache_step", "first"), 0, "OK cache_step status=proven checked=4 reused=0 writes=4 hits=0 native=3 construction=1 external=0 solver=0"),
    (("cache_step", "second"), 0, "OK cache_step status=proven checked=0 reused=4 writes=0 hits=4 native=0 construction=0 external=0 solver=0"),
    (("cache_step", "debit_changed"), 0, "OK cache_step status=failed checked=2 reused=2 writes=2 hits=2 composition_reused=1 solver=0"),
    (("cache_step", "renamed"), 0, "OK cache_step status=failed checked=0 reused=4 writes=0 hits=4 solver=0"),
    (("cache_step", "unknown"), 1, "ERR=unknown_phase"),
    # Fallback status
    (("fallback_status", "0", "1"), 0, "OK fallback_status status=proven enabled=0 mode=fresh"),
    (("fallback_status", "1", "1"), 0, "OK fallback_status status=proven enabled=1 mode=cached"),
    (("fallback_status", "1", "0"), 0, "OK fallback_status status=unchecked enabled=1"),
    (("fallback_status", "0", "0"), 0, "OK fallback_status status=unchecked enabled=0"),
    # Partial invocation guard check
    (("guard_check", "1", "1"), 0, "OK guard_check status=proven semantic_reused=1"),
    (("guard_check", "0", "0"), 0, "OK guard_check status=proven semantic_reused=1"),
    (("guard_check", "0", "1"), 1, "ERR=call_precondition semantic_reused=0"),
    # Shared integer DAG scale
    (("dag_scale", "0"), 0, "OK dag_scale depth=0 scale=1"),
    (("dag_scale", "36"), 0, "OK dag_scale depth=36 scale=68719476736"),
    (("dag_scale", "62"), 0, f"OK dag_scale depth=62 scale={1 << 62}"),
    (("dag_scale", "63"), 1, "ERR=depth_overflow"),
]


def main():
    passed = 0
    for idx, (args, exp_rc, exp_out) in enumerate(CASES, 1):
        rc, out, err = run(*args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL [{idx}] args={args} got rc={rc} out={out!r} err={err!r} expected rc={exp_rc} out={exp_out!r}")
            sys.exit(1)
        passed += 1
    print(f"PARITY_PASS {passed}/{len(CASES)}")


if __name__ == "__main__":
    main()
