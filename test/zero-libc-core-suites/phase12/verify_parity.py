#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_source_compiler_core_harness.elf")

CMD_FRAME_CHECK = 1
CMD_UNICODE_LEN = 2
CMD_BOOL_CHECK = 3
CMD_SIG_CHECK = 4
CMD_LINK_CLOSURE = 5
CMD_LINK_CYCLE = 6

RC_OK = 0
RC_INVALID = 1
RC_SIG_MISMATCH = 2
RC_UNRESOLVED = 3
RC_CYCLE = 4
RC_BAD_OP = 5


def node_adj(edges, u):
    return (edges >> (4 * u)) & 0x0F


def dfs_cycle(edges, u, state):
    state[u] = 1
    adj = node_adj(edges, u)
    for v in range(4):
        if not (adj & (1 << v)):
            continue
        if state[v] == 1:
            return 1
        if state[v] == 0 and dfs_cycle(edges, v, state):
            return 1
    state[u] = 2
    return 0


def ref_step(op, a0, a1, a2):
    if op == CMD_FRAME_CHECK:
        if a0 > 0x0FFFFFFF or a1 > 0xFFFF:
            return (RC_INVALID, 0, 0, 0)
        exp = 16 + 4 * a0
        return (RC_OK if a2 == exp else RC_INVALID, exp, a1, 0)
    if op == CMD_UNICODE_LEN:
        if a0 > 0x10FFFF or (0xD800 <= a0 <= 0xDFFF):
            return (RC_INVALID, 0, 0, 0)
        u8 = 1 if a0 <= 0x7F else (2 if a0 <= 0x7FF else (3 if a0 <= 0xFFFF else 4))
        u16 = 1 if a0 <= 0xFFFF else 2
        return (RC_OK, u8, u16, 0)
    if op == CMD_BOOL_CHECK:
        if a0 > 1:
            return (RC_INVALID, 0, 0, 0)
        return (RC_OK, a0, 0, 0)
    if op == CMD_SIG_CHECK:
        da, dt = (a0 >> 32) & 0xFFFFFFFF, a0 & 0xFFFFFFFF
        ca, ct = (a1 >> 32) & 0xFFFFFFFF, a1 & 0xFFFFFFFF
        if da != ca or dt != ct:
            return (RC_SIG_MISMATCH, da ^ ca, dt ^ ct, 0)
        return (RC_OK, da, dt, 0)
    if op == CMD_LINK_CLOSURE:
        dm = a0 & 0x0F
        edges = a1 & 0xFFFF
        entry = a2
        if entry >= 4:
            return (RC_INVALID, 0, 0, 0)
        if not (dm & (1 << entry)):
            return (RC_UNRESOLVED, 1 << entry, 0, 0)
        reach = 1 << entry
        work = reach
        while work:
            nxt = 0
            for u in range(4):
                if not (work & (1 << u)):
                    continue
                adj = node_adj(edges, u)
                if adj & ~dm:
                    return (RC_UNRESOLVED, adj & ~dm, reach, 0)
                nxt |= (adj & ~reach)
            reach |= nxt
            work = nxt
        return (RC_OK, reach, bin(reach).count("1"), 0)
    if op == CMD_LINK_CYCLE:
        edges = a0 & 0xFFFF
        entry = a1
        if entry >= 4:
            return (RC_INVALID, 0, 0, 0)
        cyc = dfs_cycle(edges, entry, [0, 0, 0, 0])
        return (RC_CYCLE if cyc else RC_OK, cyc, 0, 0)
    return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    edges_ok = (1 << 1) | ((1 << 2) << 4)
    edges_cyc = (1 << 1) | ((1 << 0) << 4)
    edges_unres = (1 << 3)
    cmds = [
        (CMD_FRAME_CHECK, 0, 0, 16),
        (CMD_FRAME_CHECK, 10, 2, 56),
        (CMD_FRAME_CHECK, 10, 2, 57),
        (CMD_FRAME_CHECK, 0x10000000, 0, 16),
        (CMD_UNICODE_LEN, 0x41, 0, 0),
        (CMD_UNICODE_LEN, 0x041F, 0, 0),
        (CMD_UNICODE_LEN, 0x4E2D, 0, 0),
        (CMD_UNICODE_LEN, 0x1F600, 0, 0),
        (CMD_UNICODE_LEN, 0xD800, 0, 0),
        (CMD_UNICODE_LEN, 0x110000, 0, 0),
        (CMD_BOOL_CHECK, 0, 0, 0),
        (CMD_BOOL_CHECK, 1, 0, 0),
        (CMD_BOOL_CHECK, 0x100, 0, 0),
        (CMD_SIG_CHECK, (2 << 32) | 3, (2 << 32) | 3, 0),
        (CMD_SIG_CHECK, (2 << 32) | 3, (3 << 32) | 3, 0),
        (CMD_LINK_CLOSURE, 0x0F, edges_ok, 0),
        (CMD_LINK_CLOSURE, 0x07, edges_unres, 0),
        (CMD_LINK_CLOSURE, 0x00, 0, 0),
        (CMD_LINK_CYCLE, edges_ok, 0, 0),
        (CMD_LINK_CYCLE, edges_cyc, 0, 0),
        (99, 0, 0, 0),
    ]
    expected = [ref_step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Negative fail-closed tests
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    print(f"FULL_PARITY_PASS={len(cmds) + 3}/{len(cmds) + 3}")


if __name__ == "__main__":
    main()
