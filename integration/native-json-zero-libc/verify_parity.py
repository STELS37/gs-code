#!/usr/bin/env python3
import json
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_formula_wire_gate.elf")


def pack_words(words):
    return b"".join(struct.pack("<i", int(w)) for w in words)


def build_frame(width, nodes, edges, b, k, atoms, branches, trace, max_rows=0, budget=1000, version=1, reserved=0, root=None):
    n = len(nodes)
    e = len(edges)
    c = len(branches)
    t = len(trace)
    if root is None:
        root = n - 1
    hdr = [version, width, n, e, b, root, k, c, t, max_rows, budget, reserved]
    flat = list(hdr)
    for node in nodes:
        flat.extend(node)
    flat.extend(edges)
    for atom in atoms:
        flat.extend(atom)
    for br in branches:
        flat.extend(br)
    for tr in trace:
        flat.extend(tr)
    return pack_words(flat)


def run_elf(payload, args=()):
    return subprocess.run(
        [ELF, *args],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=5,
    )


def main():
    # Positive parity cases
    pos_cases = [
        (
            "single_bool_true",
            build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], []),
            {"ok": True, "width": 0, "nodes": 1, "edges": 0, "bools": 0, "atoms": 0, "branches": 0, "steps": 0, "words": 16},
        ),
        (
            "dag_bool_atom_and_not_with_branch",
            build_frame(
                2,
                [
                    (1, 0, 0, 0),  # b0
                    (2, 0, 0, 0),  # atom0: x0 + 2*x1 <= 5
                    (5, 0, 0, 0),  # not b0
                    (3, 0, 2, 0),  # and(atom0, not b0)
                ],
                [1, 2],
                1,
                1,
                [(1, 2, 5)],
                [(0, 2, 0, 0)],
                [(0, 0, 0, 0), (1, 0, 1, 0)],
                max_rows=4,
            ),
            {"ok": True, "width": 2, "nodes": 4, "edges": 2, "bools": 1, "atoms": 1, "branches": 1, "steps": 2, "words": 45},
        ),
        (
            "or_with_neg_coeff_and_reuse_bool",
            build_frame(
                1,
                [
                    (1, 0, 0, 0),
                    (1, 0, 0, 0),  # reuse b0
                    (4, 0, 2, 0),  # or(0, 1)
                ],
                [0, 1],
                1,
                0,
                [],
                [],
                [],
            ),
            {"ok": True, "width": 1, "nodes": 3, "edges": 2, "bools": 1, "atoms": 0, "branches": 0, "steps": 0, "words": 26},
        ),
    ]

    pos_ok = 0
    for name, payload, expected in pos_cases:
        proc = run_elf(payload)
        if proc.returncode != 0:
            print(f"FAIL pos={name} rc={proc.returncode} stderr={proc.stderr!r}")
            sys.exit(1)
        got = json.loads(proc.stdout.decode("utf-8"))
        if got != expected:
            print(f"FAIL pos={name} got={got} exp={expected}")
            sys.exit(1)
        pos_ok += 1

    # Negative adversarial fail-closed cases
    neg_cases = [
        ("short_frame", b"\x01\x00\x00\x00", 10),
        ("non_aligned_frame", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], []) + b"\x00", 10),
        ("bad_version", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], [], version=2), 11),
        ("bad_reserved", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], [], reserved=1), 11),
        ("bad_root", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], [], root=9), 11),
        ("length_mismatch", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], []) + pack_words([0]), 12),
        ("node_padding", build_frame(0, [(0, 1, 0, 1)], [], 0, 0, [], [], []), 13),
        ("edge_interval", build_frame(0, [(3, 1, 0, 0)], [], 0, 0, [], [], []), 14),
        ("forward_edge", build_frame(0, [(0, 1, 0, 0), (3, 0, 1, 0)], [1], 0, 0, [], [], []), 15),
        ("leaf_padding", build_frame(0, [(0, 1, 1, 0)], [], 0, 0, [], [], []), 16),
        ("bad_literal", build_frame(0, [(0, 2, 0, 0)], [], 0, 0, [], [], []), 17),
        ("bad_bool_id", build_frame(0, [(0, 1, 0, 0), (1, 1, 0, 0)], [], 2, 0, [], [], []), 18),
        ("bad_atom_id", build_frame(0, [(2, 1, 0, 0)], [], 0, 1, [(0,)], [], []), 19),
        ("coeff_int32_min", build_frame(0, [(2, 0, 0, 0)], [], 0, 1, [(-2147483648,)], [], []), 20),
        ("bad_negation_id", build_frame(0, [(5, 0, 0, 0)], [], 0, 0, [], [], []), 21),
        ("bad_node_kind", build_frame(0, [(9, 0, 0, 0)], [], 0, 0, [], [], []), 22),
        ("unconsumed_bool", build_frame(0, [(0, 1, 0, 0)], [], 1, 0, [], [], []), 23),
        ("branch_descriptor", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [(0, 0, 0, 1)], []), 24),
        ("trace_encoding", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [(0, 1, 0, 0)], [(0, 0, 1, 0)]), 25),
        ("unconsumed_trace", build_frame(0, [(0, 1, 0, 0)], [], 0, 0, [], [], [(0, 0, 0, 0)]), 26),
    ]

    neg_ok = 0
    for name, payload, expected_rc in neg_cases:
        proc = run_elf(payload)
        if proc.returncode != expected_rc or proc.stdout != b"":
            print(f"FAIL neg={name} rc={proc.returncode} (exp={expected_rc}) stdout={proc.stdout!r}")
            sys.exit(1)
        neg_ok += 1

    # Response stream parser parity (--parse-responses)
    resp_ok_payload = (
        struct.pack("<QQ", 0, 3) + b"abc" +
        struct.pack("<QQ", 1, 5) + b"hello"
    )
    proc = run_elf(resp_ok_payload, ("--parse-responses",))
    if proc.returncode != 0 or json.loads(proc.stdout.decode("utf-8")) != {"ok": True, "responses": 2, "payload_bytes": 8}:
        print(f"FAIL resp_ok rc={proc.returncode} out={proc.stdout!r}")
        sys.exit(1)

    proc = run_elf(b"\x00" * 10, ("--parse-responses",))
    if proc.returncode != 30:
        print(f"FAIL resp_short_hdr rc={proc.returncode}")
        sys.exit(1)

    proc = run_elf(struct.pack("<QQ", 0, 10) + b"abc", ("--parse-responses",))
    if proc.returncode != 31:
        print(f"FAIL resp_short_payload rc={proc.returncode}")
        sys.exit(1)

    bad = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    if bad:
        print(f"FAIL forbidden files: {bad}")
        sys.exit(1)

    print(f"POS_OK={pos_ok}/{len(pos_cases)} NEG_OK={neg_ok}/{len(neg_cases)} RESP_OK=3/3 FORBIDDEN_FILES=0")


if __name__ == "__main__":
    main()
