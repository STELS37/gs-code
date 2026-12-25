#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_tensor_memo_core_harness.elf")


def fnv1a_u32(h, v):
    u = v & 0xFFFFFFFF
    for _ in range(4):
        h ^= u & 0xFF
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
        u >>= 8
    return h


def ref_key(op, a, b):
    h = 14695981039346656037
    h = fnv1a_u32(h, op)
    h = fnv1a_u32(h, a)
    h = fnv1a_u32(h, b)
    return f"{h:016x}"


def ref_queue(steps, seed):
    ref = {}
    order = 0
    pops = 0
    h = 14695981039346656037
    for _ in range(steps):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        key = seed % 97
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        op = seed % 3
        if op == 0:
            seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
            prio = seed % 33
            order += 1
            ref[key] = (prio, order)
        elif op == 1:
            ref.pop(key, None)
        else:
            if ref:
                best_k = min(ref, key=lambda k: (ref[k][0], ref[k][1]))
                bp, _ = ref.pop(best_k)
                pops += 1
                h = fnv1a_u32(h, best_k)
                h = fnv1a_u32(h, bp)
            else:
                h = fnv1a_u32(h, 0xFFFFFFFF)
    return len(ref), pops, f"{h:016x}"


def run(args):
    p = subprocess.run([ELF] + args, env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip()


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {name}: {detail}", file=sys.stderr)

    # 1. Selftest
    rc, out = run(["--selftest"])
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_tensor_memo=8/8", f"{rc} {out}")

    # 2. +0.0 finite key
    rc1, out1 = run(["key", "1", "0", str(0x3F800000)])
    h1 = ref_key(1, 0, 0x3F800000)
    check("key_pos_zero", rc1 == 0 and out1 == f"KEY hash={h1} shared=1", f"{rc1} {out1}")

    # 3. -0.0 finite key distinct from +0.0
    rc2, out2 = run(["key", "1", str(0x80000000), str(0x3F800000)])
    h2 = ref_key(1, 0x80000000, 0x3F800000)
    check("key_neg_zero", rc2 == 0 and out2 == f"KEY hash={h2} shared=1" and h1 != h2, f"{rc2} {out2}")

    # 4. Order sensitivity sub(a,b) vs sub(b,a)
    _, oa = run(["key", "2", str(0x3F800000), str(0x40000000)])
    _, ob = run(["key", "2", str(0x40000000), str(0x3F800000)])
    check("key_order", oa != ob and "shared=1" in oa and "shared=1" in ob, f"{oa} vs {ob}")

    # 5. +Inf unscoped
    rc, out = run(["key", "3", str(0x7F800000), str(0x3F800000)])
    check("key_pos_inf", rc == 0 and out.endswith("shared=0"), f"{rc} {out}")

    # 6. -Inf unscoped
    rc, out = run(["key", "3", str(0xFF800000), str(0x3F800000)])
    check("key_neg_inf", rc == 0 and out.endswith("shared=0"), f"{rc} {out}")

    # 7. NaN unscoped
    rc, out = run(["key", "3", str(0x7FC00000), str(0x3F800000)])
    check("key_nan", rc == 0 and out.endswith("shared=0"), f"{rc} {out}")

    # 8. Differential queue stress (500 steps, seed 31)
    sz, pops, h = ref_queue(500, 31)
    rc, out = run(["queue", "500", "31"])
    check("queue_500", rc == 0 and out == f"QUEUE steps=500 final_size={sz} pops={pops} checksum={h}", f"{rc} {out}")

    # 9. Differential queue stress (3000 steps, seed 31) - matches JS test count
    sz, pops, h = ref_queue(3000, 31)
    rc, out = run(["queue", "3000", "31"])
    check("queue_3000", rc == 0 and out == f"QUEUE steps=3000 final_size={sz} pops={pops} checksum={h}", f"{rc} {out}")

    # 10. Differential queue stress (1000 steps, seed 999)
    sz, pops, h = ref_queue(1000, 999)
    rc, out = run(["queue", "1000", "999"])
    check("queue_1000_s999", rc == 0 and out == f"QUEUE steps=1000 final_size={sz} pops={pops} checksum={h}", f"{rc} {out}")

    # 11. Adaptive admission: fits
    rc, out = run(["admit", "6500", "2000", "1024", "1000000", "0"])
    check("admit_fits", rc == 0 and out == "ADMIT", f"{rc} {out}")

    # 12. Adaptive admission: low density rejected
    rc, out = run(["admit", "6500", "6000", "4096", "10000", "1000000"])
    check("admit_low_density", rc == 1 and out == "REJECT reason=low_density", f"{rc} {out}")

    # 13. Adaptive admission: high value evicts
    rc, out = run(["admit", "6500", "6000", "4096", "100000000", "1000000"])
    check("admit_evict", rc == 0 and out == "EVICT_ADMIT", f"{rc} {out}")

    # 14. Adaptive admission: zero budget rejected
    rc, out = run(["admit", "0", "0", "16", "100", "0"])
    check("admit_zero_budget", rc == 1 and out == "REJECT reason=budget", f"{rc} {out}")

    # 15. Adaptive admission: oversized rejected
    rc, out = run(["admit", "100", "0", "200", "1000000", "0"])
    check("admit_oversized", rc == 1 and out == "REJECT reason=budget", f"{rc} {out}")

    # 16. Negative fail-closed: invalid args
    rc, out = run(["key", "abc", "0", "0"])
    check("bad_args", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 17. Negative fail-closed: unknown command
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
