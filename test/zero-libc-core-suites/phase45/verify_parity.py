#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 45:
test/native-projection.test.mjs -> native_projection_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_projection_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def ref_views(x, y):
    left = x + 1
    right = x * 2
    s = left + right
    final = s * 2
    pos = 1 if x > 0 else 0
    return [42, left, pos, right, y * 3, pos, s, final]


def ref_step(x, y, f, hx, nx, hy, ny, hf, nf):
    old = ref_views(x, y)
    x2 = nx if hx else x
    y2 = ny if hy else y
    new = ref_views(x2, y2)
    dx = bool(hx and nx != x)
    dy = bool(hy and ny != y)
    dirty = set()
    if dx:
        dirty |= {1, 2, 3}
    if dy:
        dirty |= {4}
    ev = 0
    re = 0
    ch = 0
    for i in range(8):
        if i not in dirty:
            re += 1
            continue
        ev += 1
        if new[i] != old[i]:
            ch |= (1 << i)
            if i in (1, 3):
                dirty.add(6)
            elif i == 2:
                dirty.add(5)
            elif i == 6:
                dirty.add(7)
    return f"{ev} {re} {ch} " + " ".join(str(v) for v in new)


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # Incremental diamond projection steps (matching test/native-projection.test.mjs)
    step_vectors = [
        ("diamond_x_2_to_3", 2, 5, 0, 1, 3, 0, 0, 0, 0),
        ("noop_x_3_to_3", 3, 5, 0, 1, 3, 0, 0, 0, 0),
        ("unobserved_frozen", 3, 5, 0, 0, 0, 0, 0, 1, 1),
        ("both_x_0_y_7", 3, 5, 0, 1, 0, 1, 7, 0, 0),
        ("y_only_5_to_9", 2, 5, 0, 0, 0, 1, 9, 0, 0),
        ("neg_x_cross_zero", -3, 1, 0, 1, 4, 0, 0, 0, 0),
        ("pos_x_stay_neg", -5, 2, 0, 1, -2, 0, 0, 0, 0),
        ("zero_to_neg", 0, 4, 0, 1, -1, 0, 0, 0, 0),
        ("zero_to_pos", 0, 4, 0, 1, 1, 0, 0, 0, 0),
        ("noop_both", 7, -3, 1, 1, 7, 1, -3, 1, 1),
        ("large_coords", 1000, -500, 0, 1, 1001, 1, -499, 0, 0),
        ("huge_int", 1000000, 2000000, 0, 1, 1000005, 0, 0, 0, 0),
    ]
    for name, x, y, f, hx, nx, hy, ny, hf, nf in step_vectors:
        exp = ref_step(x, y, f, hx, nx, hy, ny, hf, nf)
        check(name, 0, exp, "step", str(x), str(y), str(f), str(hx), str(nx), str(hy), str(ny), str(hf), str(nf))

    # Invalid int rejection (1.1 -> ERR 8)
    check("invalid_int_float", 1, "ERR 8", "step", "2", "5", "0", "1", "1.1", "0", "0", "0", "0")
    check("invalid_int_alpha", 1, "ERR 8", "step", "2", "5", "0", "1", "abc", "0", "0", "0", "0")

    # Static view declaration checker (1 valid + 6 fail-closed rejections)
    check("decl_ok", 0, "OK", "check-decl", "0", "0", "1", "0", "1", "1")
    check("decl_view_type", 1, "ERR 1", "check-decl", "1", "0", "1", "0", "1", "1")
    check("decl_unknown_ref", 1, "ERR 2", "check-decl", "0", "0", "0", "0", "1", "1")
    check("decl_dup_view", 1, "ERR 4", "check-decl", "0", "0", "1", "1", "1", "1")
    check("decl_expr_type", 1, "ERR 5", "check-decl", "0", "-1", "1", "0", "1", "1")
    check("decl_forged_annot", 1, "ERR 6", "check-decl", "0", "0", "1", "0", "0", "1")
    check("decl_not_owned", 1, "ERR 9", "check-decl", "0", "0", "1", "0", "1", "0")

    # Topological sort: canonical DAG + cycle rejections
    check("topo_canonical_dag", 0, "OK 0 1 2 3 4 5 6 7", "topo", "8",
          "0", "0", "0", "0", "0", "4", "10", "64")
    check("topo_linear_rev", 0, "OK 3 2 1 0", "topo", "4", "2", "4", "8", "0")
    check("topo_self_cycle", 1, "ERR 3", "topo", "2", "1", "0")
    check("topo_indirect_cycle", 1, "ERR 3", "topo", "3", "4", "1", "2")

    passed = sum(1 for c in cases if c[1])
    total = len(cases)
    if passed != total:
        for name, ok, rc, erc, out, eout in cases:
            if not ok:
                print(f"FAIL {name}: rc={rc} (exp {erc}) out={out!r} (exp {eout!r})")
        sys.exit(1)
    print(f"PARITY_PASS {passed}/{total}")


if __name__ == "__main__":
    main()
