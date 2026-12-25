#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_formula_wire_checker.elf")


def run_elf(args, data=None):
    proc = subprocess.run(
        [ELF, *args],
        input=data,
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    return proc.returncode, proc.stdout.decode().strip(), proc.stderr.decode().strip()


def pack_i32s(vals):
    return struct.pack("<" + "i" * len(vals), *vals)


def make_frame(width, nodes, edges, atoms, branches, trace, b_count, max_rows=0, budget=100, version=1, reserved=0, root=None):
    n = len(nodes)
    e = len(edges)
    k = len(atoms)
    c = len(branches)
    t = len(trace)
    if root is None:
        root = n - 1
    hdr = [version, width, n, e, b_count, root, k, c, t, max_rows, budget, reserved]
    flat = list(hdr)
    for nd in nodes:
        flat.extend(nd)
    flat.extend(edges)
    for at in atoms:
        flat.extend(at)
    for br in branches:
        flat.extend(br)
    for tr in trace:
        flat.extend(tr)
    return pack_i32s(flat)


def make_responses(payloads):
    out = bytearray()
    for status, payload in payloads:
        out.extend(struct.pack("<QQ", status, len(payload)))
        out.extend(payload)
    return bytes(out)


def main():
    passed = 0
    total = 0

    def check(cond, desc):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {desc}", file=sys.stderr)

    # 1. Selftest
    rc, out, err = run_elf(["--selftest"])
    check(rc == 0 and out == '{"selftest_pass":8,"selftest_total":8}', f"selftest rc={rc} out={out} err={err}")

    # 2. Valid frames (positive)
    # 2a. Minimal bool literal
    f = make_frame(0, [(0, 1, 0, 0)], [], [], [], [], 0)
    rc, out, _ = run_elf(["--decode-frame", "-"], f)
    check(rc == 0 and out == '{"status":1,"nodes":1,"edges":0,"atoms":0,"bools":0,"branches":0,"steps":0}', f"min_bool rc={rc} out={out}")

    # 2b. Full DAG: bool(true), b0, le(x0 - 2 <= 0), not(b0), and(b0, le), or(not(b0), and) + 1 branch with d & e steps
    nodes = [
        (0, 1, 0, 0),  # 0: bool true
        (1, 0, 0, 0),  # 1: b0
        (2, 0, 0, 0),  # 2: atom 0
        (5, 1, 0, 0),  # 3: not(1)
        (3, 0, 2, 0),  # 4: and(1, 2)
        (4, 2, 2, 0),  # 5: or(3, 4)
    ]
    edges = [1, 2, 3, 4]
    atoms = [(1, -2)]
    branches = [(0, 2, 7, 0)]
    trace = [(0, 5, 0, 0), (1, 1, 2, 3)]
    f = make_frame(1, nodes, edges, atoms, branches, trace, 1, max_rows=4, budget=500)
    rc, out, _ = run_elf(["--decode-frame", "-"], f)
    check(rc == 0 and out == '{"status":1,"nodes":6,"edges":4,"atoms":1,"bools":1,"branches":1,"steps":2}', f"full_dag rc={rc} out={out}")

    # 2c. Reusing Boolean variable b0 (does not increment bool_cursor twice)
    nodes = [(1, 0, 0, 0), (1, 0, 0, 0), (3, 0, 2, 0)]
    f = make_frame(0, nodes, [0, 1], [], [], [], 1)
    rc, out, _ = run_elf(["--decode-frame", "-"], f)
    check(rc == 0 and '"bools":1' in out, f"reuse_b0 rc={rc} out={out}")

    # 3. Negative fail-closed frame tests
    neg_cases = [
        ("unaligned", b"\x00\x01\x02", "unaligned_frame"),
        ("short", pack_i32s([1] * 11), "short_frame"),
        ("bad_version", make_frame(0, [(0, 0, 0, 0)], [], [], [], [], 0, version=2), "header"),
        ("nonzero_reserved", make_frame(0, [(0, 0, 0, 0)], [], [], [], [], 0, reserved=1), "header"),
        ("bad_root", make_frame(0, [(0, 0, 0, 0)], [], [], [], [], 0, root=1), "header"),
        ("bad_length", make_frame(0, [(0, 0, 0, 0)], [], [], [], [], 0) + b"\x00\x00\x00\x00", "length"),
        ("bad_padding", make_frame(0, [(0, 0, 0, 1)], [], [], [], [], 0), "padding"),
        ("forward_edge", make_frame(0, [(0, 0, 0, 0), (3, 0, 1, 0)], [1], [], [], [], 0), "forward_edge"),
        ("bad_edge_cursor", make_frame(0, [(0, 0, 0, 0), (3, 1, 0, 0)], [], [], [], [], 0), "edge_interval"),
        ("leaf_padding", make_frame(0, [(0, 1, 1, 0)], [], [], [], [], 0), "leaf_padding"),
        ("bad_literal", make_frame(0, [(0, 2, 0, 0)], [], [], [], [], 0), "literal"),
        ("bad_bool_id", make_frame(0, [(1, 1, 0, 0), (0, 1, 0, 0)], [], [], [], [], 2), "boolean_id"),
        ("bad_atom_id", make_frame(1, [(2, 1, 0, 0)], [], [(1, 0)], [], [], 0), "atom_id"),
        ("int32_min_coeff", make_frame(1, [(2, 0, 0, 0)], [], [(-2147483648, 0)], [], [], 0), "coefficient_range"),
        ("bad_neg_id", make_frame(0, [(5, 0, 0, 0)], [], [], [], [], 0), "negation_id"),
        ("bad_node_kind", make_frame(0, [(6, 0, 0, 0)], [], [], [], [], 0), "node_kind"),
        ("unconsumed_bool", make_frame(0, [(0, 1, 0, 0)], [], [], [], [], 1), "unconsumed_node_data"),
        ("bad_branch_pad", make_frame(0, [(0, 1, 0, 0)], [], [], [(0, 0, 0, 1)], [], 0), "branch_descriptor"),
        ("bad_contradiction", make_frame(0, [(0, 1, 0, 0)], [], [], [(0, 0, 65536, 0)], [], 0), "branch_descriptor"),
        ("bad_trace_kind0", make_frame(0, [(0, 1, 0, 0)], [], [], [(0, 1, 0, 0)], [(0, 1, 1, 0)], 0), "trace_encoding"),
        ("bad_trace_kind2", make_frame(0, [(0, 1, 0, 0)], [], [], [(0, 1, 0, 0)], [(2, 0, 0, 0)], 0), "trace_encoding"),
        ("unconsumed_trace", make_frame(0, [(0, 1, 0, 0)], [], [], [], [(0, 0, 0, 0)], 0), "unconsumed_trace_data"),
    ]
    for name, payload, exp_err in neg_cases:
        rc, out, _ = run_elf(["--decode-frame", "-"], payload)
        check(rc == 1 and f'"error":"{exp_err}"' in out, f"neg {name}: rc={rc} out={out} exp={exp_err}")

    # 4. parseFormulaResponses tests
    rc, out, _ = run_elf(["--parse-responses", "-"], b"")
    check(rc == 0 and out == '{"status":1,"responses":0}', f"empty_resp rc={rc} out={out}")

    rs = make_responses([(0, b""), (1, b"hello"), (42, b"\x01\x02\x03")])
    rc, out, _ = run_elf(["--parse-responses", "-"], rs)
    check(rc == 0 and out == '{"status":1,"responses":3}', f"resp3 rc={rc} out={out}")

    rc, out, _ = run_elf(["--parse-responses", "-"], b"\x00" * 15)
    check(rc == 1 and '"error":"truncated_response_header"' in out, f"trunc_hdr rc={rc} out={out}")

    rc, out, _ = run_elf(["--parse-responses", "-"], rs[:-1])
    check(rc == 1 and '"error":"truncated_response_payload"' in out, f"trunc_pay rc={rc} out={out}")

    print(f"WIRE_PARITY {passed}/{total} PASS")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
