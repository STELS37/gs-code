#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for native_primary_directory_core_harness.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_primary_directory_core_harness.elf")

PAGE_WIDTH = 128
DIR_CAP = 256
SAFE = 9007199254740991

CMD_WIDTH = 1
CMD_SLOT = 2
CMD_PAGE_RESET = 3
CMD_PAGE_SET = 4
CMD_PAGE_GET = 5
CMD_PATCH_SET = 6
CMD_PAGE_APPLY = 7
CMD_DIR_RESET = 8
CMD_DIR_PUT = 9
CMD_DIR_GET = 10
CMD_DIR_DEL = 11
CMD_DIR_SIZE = 12

RC_OK = 0
RC_OOB = 1
RC_OCCUPIED = 2
RC_NOT_FOUND = 3
RC_BAD_OP = 4


def u64(v: int) -> int:
    return v & 0xFFFFFFFFFFFFFFFF


def i64(v: int) -> int:
    v &= 0xFFFFFFFFFFFFFFFF
    return v - 0x10000000000000000 if v >= 0x8000000000000000 else v


def slot(v: int) -> int:
    return ((i64(v) % PAGE_WIDTH) + PAGE_WIDTH) % PAGE_WIDTH


def fnv1a_keys(keys):
    h = 14695981039346656037
    for k in keys:
        ku = u64(k)
        for b in range(8):
            h ^= (ku >> (8 * b)) & 0xFF
            h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return h


def run_batch(frames):
    payload = b"".join(struct.pack("<QQQQ", c, u64(a0), u64(a1), u64(a2)) for c, a0, a1, a2 in frames)
    p = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert p.returncode == 0, f"expected rc=0, got {p.returncode}, stderr={p.stderr!r}"
    assert len(p.stdout) == 32 * len(frames), f"len mismatch {len(p.stdout)} != {32 * len(frames)}"
    return [struct.unpack("<QQQQ", p.stdout[i * 32:(i + 1) * 32]) for i in range(len(frames))]


def oracle_eval(frames):
    page = [0] * PAGE_WIDTH
    pslots = [0] * PAGE_WIDTH
    pvals = [0] * PAGE_WIDTH
    d_keys = []
    d_addrs = []
    out = []
    for cmd, a0, a1, a2 in frames:
        a0, a1, a2 = u64(a0), u64(a1), u64(a2)
        if cmd == CMD_WIDTH:
            out.append((RC_OK, PAGE_WIDTH, 0, 0))
        elif cmd == CMD_SLOT:
            out.append((RC_OK, slot(a0), 0, 0))
        elif cmd == CMD_PAGE_RESET:
            page = [0] * PAGE_WIDTH
            pslots = [0] * PAGE_WIDTH
            pvals = [0] * PAGE_WIDTH
            out.append((RC_OK, 0, 0, 0))
        elif cmd == CMD_PAGE_SET:
            if a0 >= PAGE_WIDTH:
                out.append((RC_OOB, 0, 0, 0))
            else:
                page[a0] = a1 & 0xFFFFFFFF
                out.append((RC_OK, page[a0], 0, 0))
        elif cmd == CMD_PAGE_GET:
            out.append((RC_OK, page[slot(a0)], 0, 0))
        elif cmd == CMD_PATCH_SET:
            if a0 >= PAGE_WIDTH:
                out.append((RC_OOB, 0, 0, 0))
            else:
                pslots[a0] = a1 & 0xFFFFFFFF
                pvals[a0] = a2 & 0xFFFFFFFF
                out.append((RC_OK, a0, 0, 0))
        elif cmd == CMD_PAGE_APPLY:
            if a0 > PAGE_WIDTH:
                out.append((RC_OOB, 0, 0, 0))
            else:
                applied = 0
                for j in range(a0):
                    if pslots[j] < PAGE_WIDTH:
                        page[pslots[j]] = pvals[j]
                        applied += 1
                out.append((RC_OK, applied, 0, 0))
        elif cmd == CMD_DIR_RESET:
            d_keys, d_addrs = [], []
            out.append((RC_OK, 0, 0, 0))
        elif cmd == CMD_DIR_PUT:
            k = i64(a0)
            addr = a1
            found = None
            conflict = False
            for idx, dk in enumerate(d_keys):
                if dk == k:
                    found = idx
                elif d_addrs[idx] == addr:
                    conflict = True
                    break
            if conflict:
                out.append((RC_OCCUPIED, 0, 0, 0))
            elif found is not None:
                d_addrs[found] = addr
                out.append((RC_OK, len(d_keys), fnv1a_keys(d_keys), 0))
            elif len(d_keys) >= DIR_CAP:
                out.append((RC_OOB, 0, 0, 0))
            else:
                d_keys.append(k)
                d_addrs.append(addr)
                out.append((RC_OK, len(d_keys), fnv1a_keys(d_keys), 0))
        elif cmd == CMD_DIR_GET:
            k = i64(a0)
            if k in d_keys:
                out.append((RC_OK, d_addrs[d_keys.index(k)], 0, 0))
            else:
                out.append((RC_NOT_FOUND, 0, 0, 0))
        elif cmd == CMD_DIR_DEL:
            k = i64(a0)
            if k in d_keys:
                idx = d_keys.index(k)
                del d_keys[idx]
                del d_addrs[idx]
                out.append((RC_OK, len(d_keys), fnv1a_keys(d_keys), 0))
            else:
                out.append((RC_NOT_FOUND, 0, 0, 0))
        elif cmd == CMD_DIR_SIZE:
            out.append((RC_OK, len(d_keys), fnv1a_keys(d_keys), 0))
        else:
            out.append((RC_BAD_OP, 0, 0, 0))
    return out


def check_batch(name, frames):
    got = run_batch(frames)
    exp = oracle_eval(frames)
    assert got == exp, f"{name} mismatch:\n  got={got}\n  exp={exp}"


def main():
    passed = 0

    # 1. Width + Euclidean signed mod 128 boundary sweep
    slot_frames = [(CMD_WIDTH, 0, 0, 0)]
    for v in [-SAFE, -129, -128, -1, 0, 1, 127, 128, 255, SAFE, -1000000000000, 1000000000000]:
        slot_frames.append((CMD_SLOT, v, 0, 0))
    check_batch("width_and_signed_slots", slot_frames)
    passed += len(slot_frames)

    # 2. Page set/get + batched patch (including out-of-range ignored slot & OOB rejects)
    page_frames = [
        (CMD_PAGE_RESET, 0, 0, 0),
        (CMD_PAGE_SET, 0, 0xDEADBEEF, 0),
        (CMD_PAGE_SET, 127, 123456789, 0),
        (CMD_PAGE_SET, 128, 1, 0),  # RC_OOB
        (CMD_PAGE_GET, -128, 0, 0),
        (CMD_PAGE_GET, -1, 0, 0),
        (CMD_PATCH_SET, 0, 5, 111),
        (CMD_PATCH_SET, 1, 130, 222),  # ignored slot >= 128
        (CMD_PATCH_SET, 2, 127, 333),
        (CMD_PATCH_SET, 128, 0, 0),  # RC_OOB
        (CMD_PAGE_APPLY, 3, 0, 0),
        (CMD_PAGE_GET, 5, 0, 0),
        (CMD_PAGE_GET, 255, 0, 0),
        (CMD_PAGE_APPLY, 129, 0, 0),  # RC_OOB
    ]
    check_batch("page_batch_patch", page_frames)
    passed += len(page_frames)

    # 3. Adaptive integer directory: >uint32 physical coordinates, stable order, slot reuse, negative checks
    dir_frames = [
        (CMD_DIR_RESET, 0, 0, 0),
        (CMD_DIR_PUT, -256, (1 << 32) + 1, 0),
        (CMD_DIR_PUT, 0, (1 << 32) + 2, 0),
        (CMD_DIR_PUT, 10000000000000000, SAFE, 0),
        (CMD_DIR_PUT, 42, (1 << 32) + 2, 0),  # RC_OCCUPIED
        (CMD_DIR_PUT, 0, (1 << 32) + 99, 0),  # update keeps order
        (CMD_DIR_GET, -256, 0, 0),
        (CMD_DIR_GET, 0, 0, 0),
        (CMD_DIR_GET, 10000000000000000, 0, 0),
        (CMD_DIR_GET, 9999, 0, 0),  # RC_NOT_FOUND
        (CMD_DIR_DEL, 0, 0, 0),
        (CMD_DIR_PUT, 100000, (1 << 32) + 99, 0),  # reuse freed address
        (CMD_DIR_DEL, 777, 0, 0),  # RC_NOT_FOUND
        (CMD_DIR_SIZE, 0, 0, 0),
        (99, 0, 0, 0),  # RC_BAD_OP
    ]
    check_batch("adaptive_directory", dir_frames)
    passed += len(dir_frames)

    # 4. Protocol fail-closed checks
    p_empty = subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""})
    assert p_empty.returncode == 3, f"empty stdin rc={p_empty.returncode}"
    p_trunc = subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""})
    assert p_trunc.returncode == 3, f"trunc stdin rc={p_trunc.returncode}"
    p_argv = subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""})
    assert p_argv.returncode == 4, f"bad argv rc={p_argv.returncode}"
    passed += 3

    print(f"FULL_PARITY_PASS {passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
