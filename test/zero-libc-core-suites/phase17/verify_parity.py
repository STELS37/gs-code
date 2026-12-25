#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_computation_core_harness.elf")

OP_ADD = 1
OP_MUL = 2
OP_SUB = 3
OP_LT = 4
OP_LE = 5
OP_CAT = 6

CMD_ADD_FN = 1
CMD_RESOLVE_IMPL = 2
CMD_STATS = 3
CMD_EVAL_FN = 4
CMD_CHECK_FP = 5
CMD_FORGE_OP = 6

RC_OK = 0
RC_NOT_FOUND = 1
RC_FULL = 2
RC_BAD_ARG = 3
RC_PARTIAL_EXCLUDED = 4
RC_BAD_FINGERPRINT = 5
RC_BAD_OP = 6

MASK64 = 0xFFFFFFFFFFFFFFFF


def u64(v):
    return v & MASK64


def s64(v):
    v &= MASK64
    return v - (1 << 64) if v >= (1 << 63) else v


def fnv1a_mix(h, v):
    for i in range(8):
        h ^= (v >> (8 * i)) & 0xFF
        h = (h * 1099511628211) & MASK64
    return h


def pack_spec(op, sig, lhs, rhs):
    return (op << 32) | (sig << 16) | (lhs << 8) | rhs


def canon_key(op, sig, lhs, rhs):
    a, b = lhs, rhs
    if op in (OP_ADD, OP_MUL) and a > b:
        a, b = b, a
    h = 14695981039346656037
    for x in (op, sig, a, b):
        h = fnv1a_mix(h, x)
    return h


def calc_fp(op, sig, lhs, rhs, total):
    h = 0xCBF29CE484222325
    for x in (op, sig, lhs, rhs, total):
        h = fnv1a_mix(h, x)
    return h


class RefModel:
    def __init__(self):
        self.fns = []
        self.impl_count = 0

    def step(self, cmd, a0, a1, a2):
        if cmd == CMD_ADD_FN:
            op = (a0 >> 32) & 0xFFFFFFFF
            sig = (a0 >> 16) & 0xFFFF
            lhs = (a0 >> 8) & 0xFF
            rhs = a0 & 0xFF
            total = (a1 >> 8) & 1
            cok = a1 & 1
            if op < OP_ADD or op > OP_CAT:
                return (RC_BAD_ARG, 0, 0, 0)
            exp_fp = calc_fp(op, sig, lhs, rhs, total)
            if a2 != 0 and a2 != exp_fp:
                return (RC_BAD_FINGERPRINT, 0, 0, 0)
            fid = len(self.fns)
            if not total:
                impl_id = self.impl_count
                self.impl_count += 1
                self.fns.append({
                    "op": op, "sig": sig, "lhs": lhs, "rhs": rhs,
                    "total": total, "cok": cok, "key": 0, "fp": exp_fp,
                    "impl": impl_id, "shared": 0,
                })
                return (RC_PARTIAL_EXCLUDED, fid, 0, MASK64)
            key = canon_key(op, sig, lhs, rhs)
            found = None
            for i, f in enumerate(self.fns):
                if f["total"] and f["key"] == key:
                    found = i
                    break
            if found is not None:
                impl_id = self.fns[found]["impl"]
                shared = 1
                self.fns[found]["shared"] = 1
            else:
                impl_id = self.impl_count
                self.impl_count += 1
                shared = 0
            self.fns.append({
                "op": op, "sig": sig, "lhs": lhs, "rhs": rhs,
                "total": total, "cok": cok, "key": key, "fp": exp_fp,
                "impl": impl_id, "shared": shared,
            })
            return (RC_OK, fid, key, impl_id)

        if cmd == CMD_RESOLVE_IMPL:
            if a0 >= len(self.fns):
                return (RC_NOT_FOUND, 0, 0, 0)
            f = self.fns[a0]
            if calc_fp(f["op"], f["sig"], f["lhs"], f["rhs"], f["total"]) != f["fp"]:
                return (RC_BAD_FINGERPRINT, 0, 0, 0)
            return (RC_OK, f["impl"], f["key"], f["shared"])

        if cmd == CMD_STATS:
            shared_cnt = sum(1 for f in self.fns if f["shared"])
            return (RC_OK, len(self.fns), self.impl_count, shared_cnt)

        if cmd == CMD_EVAL_FN:
            if a0 >= len(self.fns):
                return (RC_NOT_FOUND, 0, 0, 0)
            f = self.fns[a0]
            if calc_fp(f["op"], f["sig"], f["lhs"], f["rhs"], f["total"]) != f["fp"]:
                return (RC_BAD_FINGERPRINT, 0, 0, 0)
            args = [s64(a1), s64(a2)]
            v0, v1 = args[f["lhs"] & 1], args[f["rhs"] & 1]
            op = f["op"]
            if op == OP_ADD:
                res = v0 + v1
            elif op == OP_MUL:
                res = v0 * v1
            elif op == OP_SUB:
                res = v0 - v1
            elif op == OP_LT:
                res = 1 if v0 < v1 else 0
            elif op == OP_LE:
                res = 1 if v0 <= v1 else 0
            else:
                res = (v0 << 32) | (v1 & 0xFFFFFFFF)
            return (RC_OK, u64(res), f["impl"], f["cok"])

        if cmd == CMD_CHECK_FP:
            if a0 >= len(self.fns):
                return (RC_NOT_FOUND, 0, 0, 0)
            f = self.fns[a0]
            actual = calc_fp(f["op"], f["sig"], f["lhs"], f["rhs"], f["total"])
            match = 1 if (actual == f["fp"] and (a1 == 0 or actual == a1)) else 0
            return (RC_OK if match else RC_BAD_FINGERPRINT, actual, match, 0)

        if cmd == CMD_FORGE_OP:
            if a0 >= len(self.fns):
                return (RC_NOT_FOUND, 0, 0, 0)
            self.fns[a0]["op"] = a1 & 0xFFFFFFFF
            return (RC_OK, a0, 0, 0)

        return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_ADD_FN, pack_spec(OP_ADD, 0, 0, 1), 0x101, 0),    # fn 0: x+y, total, ok
        (CMD_ADD_FN, pack_spec(OP_ADD, 0, 1, 0), 0x100, 0),    # fn 1: y+x (shares impl with 0, cok=0)
        (CMD_ADD_FN, pack_spec(OP_MUL, 0, 0, 1), 0x101, 0),    # fn 2: x*y
        (CMD_ADD_FN, pack_spec(OP_MUL, 0, 1, 0), 0x101, 0),    # fn 3: y*x (shares impl with 2)
        (CMD_ADD_FN, pack_spec(OP_SUB, 0, 0, 1), 0x101, 0),    # fn 4: x-y
        (CMD_ADD_FN, pack_spec(OP_SUB, 0, 1, 0), 0x101, 0),    # fn 5: y-x (distinct)
        (CMD_ADD_FN, pack_spec(OP_LT, 0, 0, 1), 0x101, 0),     # fn 6: x<y
        (CMD_ADD_FN, pack_spec(OP_LE, 0, 0, 1), 0x101, 0),     # fn 7: x<=y (distinct)
        (CMD_ADD_FN, pack_spec(OP_ADD, 1, 0, 1), 0x101, 0),    # fn 8: distinct sig
        (CMD_ADD_FN, pack_spec(OP_ADD, 0, 0, 1), 0x001, 0),    # fn 9: partial (excluded)
        (CMD_ADD_FN, pack_spec(OP_ADD, 0, 0, 1), 0x101, 0xBAD),# bad forged fingerprint
        (CMD_ADD_FN, pack_spec(99, 0, 0, 1), 0x101, 0),        # bad op
        (CMD_RESOLVE_IMPL, 0, 0, 0),
        (CMD_RESOLVE_IMPL, 1, 0, 0),
        (CMD_RESOLVE_IMPL, 99, 0, 0),
        (CMD_EVAL_FN, 1, 7, 5),
        (CMD_EVAL_FN, 4, 9, 2),
        (CMD_EVAL_FN, 5, 9, 2),
        (CMD_EVAL_FN, 6, 3, 3),
        (CMD_EVAL_FN, 7, 3, 3),
        (CMD_STATS, 0, 0, 0),
        (CMD_CHECK_FP, 0, 0, 0),
        (CMD_FORGE_OP, 0, OP_MUL, 0),
        (CMD_CHECK_FP, 0, 0, 0),
        (CMD_RESOLVE_IMPL, 0, 0, 0),
        (CMD_EVAL_FN, 0, 2, 3),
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
