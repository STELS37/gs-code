#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for native_model_source_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_model_source_core_harness.elf")

MAX_BINDINGS = 32
MAX_LOCALES = 3
MAX_SCOPES = 7

CMD_RESET = 1
CMD_DEFINE = 2
CMD_SET_ALIAS = 3
CMD_PROJECT = 4
CMD_CANONICALIZE = 5
CMD_SEMHASH = 6
CMD_FILTER_LOCALE = 7

RC_OK = 0
RC_OOB = 1
RC_DUP_ID = 2
RC_NOT_FOUND = 3
RC_BAD_SCOPE = 4
RC_BAD_LOCALE = 5
RC_ALIAS_COLLISION = 6
RC_BINDING_MISMATCH = 7
RC_BAD_OP = 8


def u64(v: int) -> int:
    return v & 0xFFFFFFFFFFFFFFFF


def fnv64_mix(h: int, v: int) -> int:
    v = u64(v)
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return h


def run_batch(frames):
    payload = b"".join(struct.pack("<QQQQ", c, u64(a0), u64(a1), u64(a2)) for c, a0, a1, a2 in frames)
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 32 * len(frames), f"len mismatch {len(p.stdout)} != {32 * len(frames)}"
    return [struct.unpack("<QQQQ", p.stdout[i * 32:(i + 1) * 32]) for i in range(len(frames))]


def oracle_eval(frames):
    bindings = []
    out = []

    def find(idh):
        for i, b in enumerate(bindings):
            if b["id"] == idh:
                return i
        return -1

    for cmd, a0, a1, a2 in frames:
        a0, a1, a2 = u64(a0), u64(a1), u64(a2)
        if cmd == CMD_RESET:
            bindings = []
            out.append((RC_OK, 0, 0, 0))
        elif cmd == CMD_DEFINE:
            if not (1 <= a2 <= MAX_SCOPES):
                out.append((RC_BAD_SCOPE, 0, 0, 0))
            elif find(a0) >= 0:
                out.append((RC_DUP_ID, 0, 0, 0))
            elif len(bindings) >= MAX_BINDINGS:
                out.append((RC_OOB, 0, 0, 0))
            else:
                idx = len(bindings)
                bindings.append({"id": a0, "orig": a1, "scope": a2, "alias": {}, })
                out.append((RC_OK, idx, 0, 0))
        elif cmd == CMD_SET_ALIAS:
            if not (1 <= a2 <= MAX_LOCALES):
                out.append((RC_BAD_LOCALE, 0, 0, 0))
            else:
                idx = find(a0)
                if idx < 0:
                    out.append((RC_NOT_FOUND, 0, 0, 0))
                elif any(i != idx and b["alias"].get(a2) == a1 for i, b in enumerate(bindings)):
                    out.append((RC_ALIAS_COLLISION, 0, 0, 0))
                else:
                    bindings[idx]["alias"][a2] = a1
                    out.append((RC_OK, a1, 0, 0))
        elif cmd == CMD_PROJECT:
            if not (1 <= a1 <= MAX_LOCALES):
                out.append((RC_BAD_LOCALE, 0, 0, 0))
            else:
                idx = find(a0)
                if idx < 0:
                    out.append((RC_NOT_FOUND, 0, 0, 0))
                else:
                    b = bindings[idx]
                    out.append((RC_OK, b["alias"].get(a1, b["orig"]), b["scope"], 0))
        elif cmd == CMD_CANONICALIZE:
            if not (1 <= a2 <= MAX_LOCALES):
                out.append((RC_BAD_LOCALE, 0, 0, 0))
            else:
                idx = find(a0)
                if idx < 0:
                    out.append((RC_NOT_FOUND, 0, 0, 0))
                else:
                    b = bindings[idx]
                    exp_label = b["alias"].get(a2, b["orig"])
                    if a1 != exp_label:
                        out.append((RC_BINDING_MISMATCH, 0, 0, 0))
                    else:
                        out.append((RC_OK, b["orig"], 0, 0))
        elif cmd == CMD_SEMHASH:
            h = 14695981039346656037
            for b in bindings:
                h = fnv64_mix(h, b["id"])
                h = fnv64_mix(h, b["orig"])
                h = fnv64_mix(h, b["scope"])
            out.append((RC_OK, h, len(bindings), 0))
        elif cmd == CMD_FILTER_LOCALE:
            if not (1 <= a0 <= MAX_LOCALES):
                out.append((RC_BAD_LOCALE, 0, 0, 0))
            else:
                out.append((RC_OK, sum(1 for b in bindings if a0 in b["alias"]), 0, 0))
        else:
            out.append((RC_BAD_OP, 0, 0, 0))
    return out


def main():
    frames = [
        (CMD_RESET, 0, 0, 0),
        (CMD_DEFINE, 100, 0x5555, 1),   # state:field:value
        (CMD_DEFINE, 200, 0x5555, 2),   # state:operation:assign:parameter:value
        (CMD_DEFINE, 300, 0x7777, 3),   # relation:accounts:field:amount
        (CMD_DEFINE, 400, 0x7777, 3),   # relation:expenses:field:amount
        (CMD_DEFINE, 500, 0x7777, 4),   # relation-action:debit:parameter:amount
        (CMD_DEFINE, 100, 0x5555, 1),   # RC_DUP_ID
        (CMD_DEFINE, 600, 0x8888, 9),   # RC_BAD_SCOPE
        (CMD_SEMHASH, 0, 0, 0),         # baseline semantic hash
        (CMD_SET_ALIAS, 100, 0xA101, 1),  # ru
        (CMD_SET_ALIAS, 200, 0xA101, 1),  # RC_ALIAS_COLLISION
        (CMD_SET_ALIAS, 200, 0xA102, 1),  # ru
        (CMD_SET_ALIAS, 300, 0xB201, 2),  # zh
        (CMD_SET_ALIAS, 400, 0xB202, 2),  # zh
        (CMD_SET_ALIAS, 500, 0xB203, 2),  # zh
        (CMD_SET_ALIAS, 100, 0xC301, 3),  # ar
        (CMD_SET_ALIAS, 999, 0x1, 1),     # RC_NOT_FOUND
        (CMD_SET_ALIAS, 100, 0x1, 4),     # RC_BAD_LOCALE
        (CMD_SEMHASH, 0, 0, 0),           # semantic hash unchanged by aliases
        (CMD_PROJECT, 100, 1, 0),
        (CMD_PROJECT, 300, 1, 0),         # fallback to orig_hash when unaliased in locale 1
        (CMD_PROJECT, 300, 2, 0),
        (CMD_CANONICALIZE, 200, 0xA102, 1),
        (CMD_CANONICALIZE, 200, 0xA101, 1),  # RC_BINDING_MISMATCH
        (CMD_CANONICALIZE, 400, 0xB201, 2),  # RC_BINDING_MISMATCH (right.余额 vs right.费用)
        (CMD_FILTER_LOCALE, 1, 0, 0),
        (CMD_FILTER_LOCALE, 2, 0, 0),
        (CMD_FILTER_LOCALE, 3, 0, 0),
        (CMD_FILTER_LOCALE, 5, 0, 0),     # RC_BAD_LOCALE
        (99, 0, 0, 0),                    # RC_BAD_OP
    ]
    got = run_batch(frames)
    exp = oracle_eval(frames)
    assert got == exp, f"mismatch:\n  got={got}\n  exp={exp}"
    passed = len(frames)

    # Verify semantic hash invariance across aliases
    h_before = got[8]
    h_after = got[18]
    assert h_before == h_after, f"semhash drifted: {h_before} != {h_after}"

    # Protocol fail-closed checks
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 11, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4
    passed += 3

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
