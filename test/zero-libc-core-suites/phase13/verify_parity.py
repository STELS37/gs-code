#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_relation_inc_core_harness.elf")

CMD_ORDER_UPSERT = 1
CMD_ORDER_DELETE = 2
CMD_EXP_UPSERT = 3
CMD_EXP_DELETE = 4
CMD_QUERY_PROFIT = 5
CMD_PREVIEW_EXP = 6

RC_OK = 0
RC_NOT_FOUND = 1
RC_FULL = 2
RC_MISMATCH = 3
RC_BAD_OP = 4

MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def pack_ord(rev, completed):
    return (rev & 0x00FFFFFFFFFFFFFF) | ((1 << 56) if completed else 0)


def unpack_rev(a2):
    raw = a2 & 0x00FFFFFFFFFFFFFF
    if raw & 0x0080000000000000:
        raw |= 0xFF00000000000000
    return raw - (1 << 64) if raw >= (1 << 63) else raw


def s64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


class RefModel:
    def __init__(self):
        self.orders = {}
        self.exps = {}
        self.patches = 0

    def full(self, cust):
        p = 0
        m = 0
        for oid, (c, rev, comp) in self.orders.items():
            if not comp or c != cust:
                continue
            es = sum(amt for (_, (o, amt)) in self.exps.items() if o == oid)
            p += rev - es
            m += 1
        return p, m

    def step(self, op, a0, a1, a2):
        if op == CMD_ORDER_UPSERT:
            oid, cust = a0, a1
            comp = (a2 >> 56) & 1
            rev = unpack_rev(a2)
            if oid in self.orders:
                self.patches += 1 if self.orders[oid][2] else 0
            self.orders[oid] = (cust, rev, comp)
            if comp:
                self.patches += 1
            p, m = self.full(cust)
            return (RC_OK, self.patches, m, u64(p))
        if op == CMD_ORDER_DELETE:
            if a0 not in self.orders:
                return (RC_NOT_FOUND, 0, 0, 0)
            if self.orders[a0][2]:
                self.patches += 1
            del self.orders[a0]
            return (RC_OK, self.patches, 0, 0)
        if op == CMD_EXP_UPSERT:
            eid, oid, amt = a0, a1, s64(a2)
            if eid in self.exps:
                old_o = self.exps[eid][0]
                if old_o in self.orders and self.orders[old_o][2]:
                    self.patches += 1
            self.exps[eid] = (oid, amt)
            if oid in self.orders and self.orders[oid][2]:
                self.patches += 1
            return (RC_OK, self.patches, 0, 0)
        if op == CMD_EXP_DELETE:
            if a0 not in self.exps:
                return (RC_NOT_FOUND, 0, 0, 0)
            old_o = self.exps[a0][0]
            if old_o in self.orders and self.orders[old_o][2]:
                self.patches += 1
            del self.exps[a0]
            return (RC_OK, self.patches, 0, 0)
        if op == CMD_QUERY_PROFIT:
            p, m = self.full(a0)
            return (RC_OK, u64(p), u64(p), m)
        if op == CMD_PREVIEW_EXP:
            eid, oid, amt = a0, a1, s64(a2)
            delta = -amt
            if eid in self.exps and self.exps[eid][0] == oid:
                delta += self.exps[eid][1]
            out0 = 0
            if oid in self.orders and self.orders[oid][2]:
                p, _ = self.full(self.orders[oid][0])
                out0 = u64(p + delta)
            return (RC_OK, out0, self.patches, 0)
        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_ORDER_UPSERT, 1, 0, pack_ord(100, 1)),
        (CMD_ORDER_UPSERT, 2, 1, pack_ord(80, 1)),
        (CMD_EXP_UPSERT, 11, 1, 30),
        (CMD_EXP_UPSERT, 22, 2, 5),
        (CMD_PREVIEW_EXP, 11, 1, 40),
        (CMD_QUERY_PROFIT, 0, 0, 0),
        (CMD_EXP_UPSERT, 11, 2, 40),
        (CMD_QUERY_PROFIT, 0, 0, 0),
        (CMD_QUERY_PROFIT, 1, 0, 0),
        (CMD_ORDER_UPSERT, 2, 2, pack_ord(80, 1)),
        (CMD_QUERY_PROFIT, 1, 0, 0),
        (CMD_QUERY_PROFIT, 2, 0, 0),
        (CMD_ORDER_UPSERT, 1, 1, pack_ord(150, 1)),
        (CMD_EXP_UPSERT, 33, 1, 10),
        (CMD_QUERY_PROFIT, 1, 0, 0),
        (CMD_EXP_DELETE, 22, 0, 0),
        (CMD_EXP_DELETE, 11, 0, 0),
        (CMD_EXP_UPSERT, 44, 2, 0),
        (CMD_ORDER_DELETE, 2, 0, 0),
        (CMD_EXP_UPSERT, 11, 1, u64(-10)),
        (CMD_QUERY_PROFIT, 1, 0, 0),
        (CMD_ORDER_UPSERT, 1, 0, pack_ord(10, 0)),
        (CMD_QUERY_PROFIT, 0, 0, 0),
        (CMD_QUERY_PROFIT, 1, 0, 0),
        (99, 0, 0, 0),
    ]
    ref = RefModel()
    expected = [ref.step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Negative fail-closed tests
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    print(f"FULL_PARITY_PASS={len(cmds) + 3}/{len(cmds) + 3}")


if __name__ == "__main__":
    main()
