#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for shared_capture_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "shared_capture_core_harness.elf")

NUM_MODS = 3
MODE_DEP_FRAGS = 1
MODE_PERSISTED = 2

CMD_RESET = 1
CMD_SET_SRC = 2
CMD_CAPTURE = 3
CMD_EXTERNAL_PUBLISH = 4
CMD_REPLACE_RECEIPT = 5
CMD_GET_PINNED = 6

RC_OK = 0
RC_OOB = 1
RC_CAPTURE_FAIL = 2
RC_BAD_OP = 3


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
    src = [0] * NUM_MODS
    ast = [0] * NUM_MODS
    frag = [0] * NUM_MODS
    prev_src = [0] * NUM_MODS
    res_valid = False
    res_receipt = 0
    store_root = 0
    store_receipt = 0
    pinned = 0
    out = []

    for cmd, a0, a1, a2 in frames:
        a0, a1 = u64(a0), u64(a1)
        if cmd == CMD_RESET:
            src = [0] * NUM_MODS
            ast = [0] * NUM_MODS
            frag = [0] * NUM_MODS
            prev_src = [0] * NUM_MODS
            res_valid = False
            res_receipt = store_root = store_receipt = pinned = 0
            out.append((RC_OK, 0, 0, 0))
        elif cmd == CMD_SET_SRC:
            if a0 >= NUM_MODS:
                out.append((RC_OOB, 0, 0, 0))
            else:
                src[a0] = a1
                out.append((RC_OK, a1, 0, 0))
        elif cmd == CMD_EXTERNAL_PUBLISH:
            store_root, store_receipt = a0, a1
            out.append((RC_OK, store_root, store_receipt, 0))
        elif cmd == CMD_REPLACE_RECEIPT:
            store_receipt = a0
            out.append((RC_OK, store_root, store_receipt, 0))
        elif cmd == CMD_GET_PINNED:
            out.append((RC_OK, pinned, store_root, store_receipt))
        elif cmd == CMD_CAPTURE:
            if a0 != 0:
                res_valid = False
                out.append((RC_CAPTURE_FAIL, pinned, 0, 0))
                continue
            can_reuse = res_valid and (res_receipt == store_receipt)
            mode = MODE_DEP_FRAGS if can_reuse else MODE_PERSISTED
            parsed = reused_ast = reused_frags = 0
            dirty = []
            for i in range(NUM_MODS):
                d = (not can_reuse) or (ast[i] != src[i])
                dirty.append(d)
                if d:
                    parsed += 1
                else:
                    reused_ast += 1
            a_changed = prev_src[0] != src[0]
            new_frag = [0] * NUM_MODS
            for i in range(NUM_MODS):
                inv = dirty[i] or (i == 1 and a_changed) or (not can_reuse)
                if inv:
                    fh = 14695981039346656037
                    fh = fnv64_mix(fh, i)
                    fh = fnv64_mix(fh, src[i])
                    if i == 1:
                        fh = fnv64_mix(fh, src[0])
                    new_frag[i] = fh
                else:
                    new_frag[i] = frag[i]
                    reused_frags += 1
            root = 14695981039346656037
            for i in range(NUM_MODS):
                root = fnv64_mix(root, new_frag[i])
                ast[i] = src[i]
                frag[i] = new_frag[i]
                prev_src[i] = src[i]
            receipt = fnv64_mix(fnv64_mix(14695981039346656037, root), mode)
            store_root = pinned = root
            store_receipt = res_receipt = receipt
            res_valid = True
            stats = parsed | (reused_ast << 8) | (reused_frags << 16) | (mode << 24)
            out.append((RC_OK, root, receipt, stats))
        else:
            out.append((RC_BAD_OP, 0, 0, 0))
    return out


def main():
    frames = [
        (CMD_RESET, 0, 0, 0),
        (CMD_SET_SRC, 0, 1001, 0),
        (CMD_SET_SRC, 1, 2002, 0),
        (CMD_SET_SRC, 2, 3003, 0),
        (CMD_SET_SRC, 3, 9999, 0),  # RC_OOB
        (CMD_CAPTURE, 0, 0, 0),  # cold initial
        (CMD_SET_SRC, 1, 2099, 0),
        (CMD_CAPTURE, 0, 0, 0),  # edit dependent b -> parsed=1, reused_ast=2, reused_frags=2
        (CMD_SET_SRC, 0, 1099, 0),
        (CMD_CAPTURE, 0, 0, 0),  # edit callee a -> parsed=1, reused_ast=2, reused_frags=1
        (CMD_EXTERNAL_PUBLISH, 0xAAAA1111, 0xBBBB2222, 0),
        (CMD_SET_SRC, 2, 3099, 0),
        (CMD_CAPTURE, 0, 0, 0),  # external publish invalidates resident -> persisted full reparse
        (CMD_REPLACE_RECEIPT, 0xDEADBEEF, 0, 0),
        (CMD_SET_SRC, 2, 3199, 0),
        (CMD_CAPTURE, 0, 0, 0),  # replaced receipt cannot relabel resident -> persisted full reparse
        (CMD_CAPTURE, 1, 0, 0),  # failed capture preserves pinned root, drops resident
        (CMD_GET_PINNED, 0, 0, 0),
        (CMD_CAPTURE, 0, 0, 0),  # post-failure capture reparses all 3
        (99, 0, 0, 0),  # RC_BAD_OP
    ]
    got = run_batch(frames)
    exp = oracle_eval(frames)
    assert got == exp, f"mismatch:\n  got={got}\n  exp={exp}"
    passed = len(frames)

    # Protocol fail-closed checks
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 13, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bad"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4
    passed += 3

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
