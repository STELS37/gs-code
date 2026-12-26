#!/usr/bin/env python3
"""Differential parity + fail-closed verifier for native_proof_record_preport.elf."""
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_proof_record_preport.elf")
ORACLE = os.path.abspath(os.path.join(DIR, "../../../examples/zero-libc/ops_policy_oracle_gs.elf"))


def call_elf(vals):
    assert len(vals) == 8
    payload = struct.pack("<8q", *vals)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={})
    return proc.returncode, proc.stdout


def run_scalar(vals):
    rc, out = call_elf(vals)
    assert rc == 0, f"unexpected rc={rc} for {vals}"
    assert len(out) == 8, f"unexpected stdout len={len(out)} for {vals}"
    return struct.unpack("<q", out)[0]


def is_valid_kind_bytes(k):
    return k in (1, 2, 4, 8)


def ref_rb_field_layout_ok(kb, base, stride, off):
    if not is_valid_kind_bytes(kb):
        return 0
    if not all(0 <= x <= 4294967295 for x in (base, stride, off)):
        return 0
    if stride < kb or off + kb > stride:
        return 0
    if base % kb != 0 or stride % kb != 0 or off % kb != 0:
        return 0
    return 1


def ref_rb_slot_overlap_ok(a_off, a_bytes, b_off, b_bytes, stride):
    if not is_valid_kind_bytes(a_bytes) or not is_valid_kind_bytes(b_bytes):
        return 0
    if stride <= 0 or stride > 4294967295:
        return 0
    if a_off < 0 or b_off < 0 or a_off + a_bytes > stride or b_off + b_bytes > stride:
        return 0
    if a_off < b_off + b_bytes and b_off < a_off + a_bytes:
        return 0
    return 1


def ref_rb_record_limit(record_bytes, requested):
    if record_bytes <= 0 or record_bytes > 4294967295 or requested < 0:
        return 0
    cap = min(4294967295, 4294967296 // record_bytes)
    if requested == 0:
        return cap
    return requested if requested <= cap else 0


def ref_rb_field_addr_evidence(max_records, extent, base, step, off, b):
    if max_records < 1 or max_records > 4294967295 or extent <= 0 or extent > 4294967295:
        return 0
    if base < 0 or step < 0 or off < 0 or not is_valid_kind_bytes(b):
        return 0
    end = (max_records - 1) * step + base + off + b
    slack = max_records * extent - end
    if end > 4294967296 or slack < 0:
        return 0
    return 1


def ref_rb_typed_coord_ok(kind_id, max_tag, is_cu, is_span, cc, fc):
    max_map = {0: 255, 1: 65535, 2: 4294967295, 3: 2147483647, 4: 9007199254740991, 5: 9007199254740991}
    if kind_id not in max_map or cc <= 0 or fc <= 0 or cc != fc:
        return 0
    if is_span != 0 and kind_id != 2:
        return 0
    if max_tag > 0 and (kind_id not in (0, 1, 2, 4) or max_tag > max_map[kind_id]):
        return 0
    if is_cu != 0 and max_map[kind_id] < 0:
        return 0
    return 1


def ref_np_proof_admission(has_calls, deps_ok, req_cnt, ens_cnt, is_graph, work_used, max_work):
    if req_cnt < 0 or ens_cnt < 0 or work_used < 0 or max_work <= 0 or is_graph not in (0, 1):
        return 0
    if has_calls != 0 and deps_ok == 0:
        return 0
    if work_used > max_work:
        return 2
    return 1


def ref_np_interface_route(is_total, is_struct_true, has_iter, has_text, has_coll, ensures_ok, cache_hit):
    if ensures_ok == 0:
        return 0
    if cache_hit != 0:
        return 1
    if is_struct_true != 0:
        return 2
    if has_iter != 0:
        return 5
    if has_text != 0 or has_coll != 0:
        return 4
    if is_total != 0:
        return 3
    return 5


def main():
    passed = 0
    # 0. Built-in selftest
    got = run_scalar((0, 0, 0, 0, 0, 0, 0, 0))
    assert got == 0, f"selftest failed with code {got}"
    passed += 1

    # 1. mode=1 rb_field_layout_ok
    for kb, base, stride, off in [
        (4, 0, 16, 4), (4, 0, 16, 2), (3, 0, 16, 0), (8, 0, 8, 8),
        (1, 0, 1, 0), (2, 16, 8, 6), (8, 8, 16, 0), (4, 4294967296, 16, 0),
    ]:
        exp = ref_rb_field_layout_ok(kb, base, stride, off)
        got = run_scalar((1, kb, base, stride, off, 0, 0, 0))
        assert got == exp, f"m1 {(kb, base, stride, off)}: got={got} exp={exp}"
        passed += 1

    # 2. mode=2 rb_slot_overlap_ok
    for ao, ab, bo, bb, st in [
        (0, 4, 4, 4, 16), (0, 4, 2, 4, 16), (12, 8, 0, 4, 16),
        (8, 8, 0, 8, 16), (4, 2, 5, 2, 16), (0, 3, 4, 4, 16),
    ]:
        exp = ref_rb_slot_overlap_ok(ao, ab, bo, bb, st)
        got = run_scalar((2, ao, ab, bo, bb, st, 0, 0))
        assert got == exp, f"m2 {(ao, ab, bo, bb, st)}: got={got} exp={exp}"
        passed += 1

    # 3. mode=3 rb_record_limit
    for rb, req in [(16, 0), (16, 1024), (16, 268435457), (1, 0), (0, 1), (8, 536870912)]:
        exp = ref_rb_record_limit(rb, req)
        got = run_scalar((3, rb, req, 0, 0, 0, 0, 0))
        assert got == exp, f"m3 {(rb, req)}: got={got} exp={exp}"
        passed += 1

    # 4. mode=4 rb_field_addr_evidence
    for mr, ext, base, step, off, b in [
        (100, 16, 0, 16, 8, 8), (100, 16, 0, 16, 12, 8),
        (1, 8, 0, 8, 0, 8), (268435456, 16, 0, 16, 8, 8), (268435457, 16, 0, 16, 8, 8),
    ]:
        exp = ref_rb_field_addr_evidence(mr, ext, base, step, off, b)
        got = run_scalar((4, mr, ext, base, step, off, b, 0))
        assert got == exp, f"m4 {(mr, ext, base, step, off, b)}: got={got} exp={exp}"
        passed += 1

    # 5. mode=5 rb_typed_coord_ok
    for kid, mt, cu, sp, cc, fc in [
        (0, 200, 0, 0, 4, 4), (0, 300, 0, 0, 4, 4), (2, 0, 0, 1, 4, 4),
        (1, 0, 0, 1, 4, 4), (3, 1, 0, 0, 4, 4), (4, 1000, 1, 0, 2, 2), (2, 0, 0, 0, 3, 4),
    ]:
        exp = ref_rb_typed_coord_ok(kid, mt, cu, sp, cc, fc)
        got = run_scalar((5, kid, mt, cu, sp, cc, fc, 0))
        assert got == exp, f"m5 {(kid, mt, cu, sp, cc, fc)}: got={got} exp={exp}"
        passed += 1

    # 6. mode=6 np_proof_admission
    for hc, do, rc, ec, ig, wu, mw in [
        (1, 1, 2, 1, 1, 500, 12000), (1, 0, 2, 1, 1, 500, 12000),
        (0, 0, 1, 1, 0, 12001, 12000), (0, 0, 0, 0, 2, 0, 100), (0, 0, 1, 1, 1, 100, 0),
    ]:
        exp = ref_np_proof_admission(hc, do, rc, ec, ig, wu, mw)
        got = run_scalar((6, hc, do, rc, ec, ig, wu, mw))
        assert got == exp, f"m6 {(hc, do, rc, ec, ig, wu, mw)}: got={got} exp={exp}"
        passed += 1

    # 7. mode=7 np_interface_route
    for it, st, hi, ht, hc, eo, ch in [
        (1, 0, 0, 0, 0, 1, 0), (1, 0, 0, 0, 0, 0, 0), (0, 0, 0, 0, 0, 1, 1),
        (0, 1, 1, 1, 1, 1, 0), (0, 0, 1, 0, 0, 1, 0), (0, 0, 0, 1, 0, 1, 0),
        (0, 0, 0, 0, 1, 1, 0), (0, 0, 0, 0, 0, 1, 0),
    ]:
        exp = ref_np_interface_route(it, st, hi, ht, hc, eo, ch)
        got = run_scalar((7, it, st, hi, ht, hc, eo, ch))
        assert got == exp, f"m7 {(it, st, hi, ht, hc, eo, ch)}: got={got} exp={exp}"
        passed += 1

    # 8. Unknown mode returns 99
    assert run_scalar((99, 0, 0, 0, 0, 0, 0, 0)) == 99
    passed += 1

    # 9. Fail-closed checks: negative mode/arg0 must return rc=3; negative secondary args reject with 0
    fail_closed = 0
    for neg_vec in [
        (-1, 0, 0, 0, 0, 0, 0, 0),
        (1, -4, 0, 16, 0, 0, 0, 0),
        (3, -16, 1, 0, 0, 0, 0, 0),
        (6, -1, 0, 0, 0, 0, 0, 100),
    ]:
        rc, _ = call_elf(neg_vec)
        assert rc == 3, f"expected fail-closed rc=3 for {neg_vec}, got rc={rc}"
        fail_closed += 1
    for neg_sec in [
        (3, 16, -1, 0, 0, 0, 0, 0),
        (6, 0, 0, 0, 0, 0, -5, 100),
    ]:
        val = run_scalar(neg_sec)
        assert val == 0, f"expected reject val=0 for {neg_sec}, got val={val}"
        fail_closed += 1

    # 10. Static ELF64 PHDR zero-libc check
    data = open(ELF, "rb").read()
    assert data[:4] == b"\x7fELF" and data[4] == 2
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_phentsize, e_phnum = struct.unpack_from("<HH", data, 54)
    p_types = [struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0] for i in range(e_phnum)]
    assert 3 not in p_types, "PT_INTERP present"
    assert 2 not in p_types, "PT_DYNAMIC present"

    # 11. Ops policy oracle check (mode=5)
    oracle_in = struct.pack("<8i", 5, 0, 0, 0, 0, 0, 0, 0) + b"\x00" * 232
    oproc = subprocess.run([ORACLE], input=oracle_in, capture_output=True, env={})
    assert oproc.returncode == 0, f"oracle rc={oproc.returncode}"

    print(f"PARITY_RESULT={passed}/{passed} FAIL_CLOSED={fail_closed}/{fail_closed} INTERP=0 DYN_SEC=0 NEEDED=0")


if __name__ == "__main__":
    main()
