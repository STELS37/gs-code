// Apple Binary Property List (bplist00) 8-byte header, 32-byte trailer & offset table validator
// Pure GS S1 zero-libc ELF64 gate. Strict linear s:ints, flat iterate, no bit-31 signed shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7     : Summary header
//              0: gate_ok (1 if all 44 pass)
//              1: total (44)
//              2: passed
//              3: failed
//              4: det_ok (1)
//              5: zero_libc (1)
//              6: version (1)
//              7: tag "BPL1" (827084866)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200..209 : Walk state (err, off_tbl, num_obj, int_sz)
//   256..383 : Scratch input buffer (128 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn is_magic(s:ints) -> int =
  (gb(s, 0) == 98) && (gb(s, 1) == 112) && (gb(s, 2) == 108) && (gb(s, 3) == 105) &&
  (gb(s, 4) == 115) && (gb(s, 5) == 116) && (gb(s, 6) == 48) && (gb(s, 7) == 48) ? 1 : 0;

fn unused_ok(s:ints, tr:int) -> int =
  (gb(s, tr) == 0) && (gb(s, tr + 1) == 0) && (gb(s, tr + 2) == 0) &&
  (gb(s, tr + 3) == 0) && (gb(s, tr + 4) == 0) && (gb(s, tr + 5) == 0) ? 1 : 0;

fn is_valid_sz(v:int) -> int =
  ((v == 1) || (v == 2) || (v == 4) || (v == 8)) ? 1 : 0;

fn is_hi32_zero(s:ints, off:int) -> int =
  (gb(s, off) == 0) && (gb(s, off + 1) == 0) &&
  (gb(s, off + 2) == 0) && (gb(s, off + 3) == 0) ? 1 : 0;

fn is_lo32_pos(s:ints, off:int) -> int =
  (gb(s, off + 4) < 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  gb(s, off) * 16777216 + gb(s, off + 1) * 65536 + gb(s, off + 2) * 256 + gb(s, off + 3);

fn be16(s:ints, off:int) -> int =
  gb(s, off) * 256 + gb(s, off + 1);

fn be64_ok(s:ints, off:int) -> int =
  (is_hi32_zero(s, off) != 0) && (is_lo32_pos(s, off) != 0) ? 1 : 0;

fn be64_lo(s:ints, off:int) -> int =
  be32_pos(s, off + 4);

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

// Returns 1 if offset entry at (off_tbl + i * int_sz) is valid and in [8, off_tbl)
fn entry_ok(s:ints, eoff:int, int_sz:int, off_tbl:int) -> int =
  (int_sz == 1) ?
    ((gb(s, eoff) >= 8) && (gb(s, eoff) < off_tbl) ? 1 : 0) :
  (int_sz == 2) ?
    ((be16(s, eoff) >= 8) && (be16(s, eoff) < off_tbl) ? 1 : 0) :
  (int_sz == 4) ?
    ((gb(s, eoff) < 128) && (be32_pos(s, eoff) >= 8) && (be32_pos(s, eoff) < off_tbl) ? 1 : 0) :
    ((be64_ok(s, eoff) != 0) && (be64_lo(s, eoff) >= 8) && (be64_lo(s, eoff) < off_tbl) ? 1 : 0);

fn walk_step(s:ints, i:int, d:int) -> ints =
  let err = ints_get(s, 200, 0) in
  let off_tbl = ints_get(s, 201, 0) in
  let num_obj = ints_get(s, 202, 0) in
  let int_sz = ints_get(s, 203, 0) in
  (err != 0) ? s :
  (i >= num_obj) ? s :
  (entry_ok(s, off_tbl + i * int_sz, int_sz, off_tbl) != 0) ? s :
  set_err(s, 9);

fn walk_offsets(s:ints, off_tbl:int, num_obj:int, int_sz:int) -> ints =
  let a = ints_set(s, 200, 0) in
  let b = ints_set(a, 201, off_tbl) in
  let c = ints_set(b, 202, num_obj) in
  let d = ints_set(c, 203, int_sz) in
  iterate(walk_step, 256, d, 0);

fn validate_bplist(s:ints, buf_len:int) -> ints =
  (buf_len < 40) ? set_err(s, 1) :
  (is_magic(s) == 0) ? set_err(s, 2) :
  let tr = buf_len - 32 in
  (unused_ok(s, tr) == 0) ? set_err(s, 3) :
  let int_sz = gb(s, tr + 6) in
  let ref_sz = gb(s, tr + 7) in
  (is_valid_sz(int_sz) == 0) ? set_err(s, 4) :
  (is_valid_sz(ref_sz) == 0) ? set_err(s, 5) :
  (be64_ok(s, tr + 8) == 0) ? set_err(s, 6) :
  let num_obj = be64_lo(s, tr + 8) in
  ((num_obj < 1) || (num_obj > 256)) ? set_err(s, 6) :
  (be64_ok(s, tr + 16) == 0) ? set_err(s, 7) :
  let top_obj = be64_lo(s, tr + 16) in
  (top_obj >= num_obj) ? set_err(s, 7) :
  (be64_ok(s, tr + 24) == 0) ? set_err(s, 8) :
  let off_tbl = be64_lo(s, tr + 24) in
  (off_tbl < 8) ? set_err(s, 8) :
  (off_tbl > tr) ? set_err(s, 8) :
  (off_tbl + num_obj * int_sz != tr) ? set_err(s, 8) :
  walk_offsets(s, off_tbl, num_obj, int_sz);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 128, s, 0);

fn put_magic(s:ints) -> ints =
  let a = ints_set(s, 256 + 0, 98) in
  let b = ints_set(a, 256 + 1, 112) in
  let c = ints_set(b, 256 + 2, 108) in
  let d = ints_set(c, 256 + 3, 105) in
  let e = ints_set(d, 256 + 4, 115) in
  let f = ints_set(e, 256 + 5, 116) in
  let g = ints_set(f, 256 + 6, 48) in
  ints_set(g, 256 + 7, 48);

// Standard valid 42-byte bplist00:
fn build_v1(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 8, 0) in
  let c = ints_set(b, 256 + 9, 8) in
  let d = ints_set(c, 256 + 16, 1) in
  let e = ints_set(d, 256 + 17, 1) in
  let f = ints_set(e, 256 + 25, 1) in
  ints_set(f, 256 + 41, 9);

// Valid 45-byte bplist00 with 2 objects, int_sz=1, ref_sz=2:
fn build_v2(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 11, 8) in
  let c = ints_set(b, 256 + 12, 9) in
  let d = ints_set(c, 256 + 19, 1) in
  let e = ints_set(d, 256 + 20, 2) in
  let f = ints_set(e, 256 + 28, 2) in
  let g = ints_set(f, 256 + 36, 1) in
  ints_set(g, 256 + 44, 11);

// Valid 43-byte bplist00 with int_sz=2, ref_sz=1, num=1:
fn build_i2(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 10, 8) in
  let c = ints_set(b, 256 + 17, 2) in
  let d = ints_set(c, 256 + 18, 1) in
  let e = ints_set(d, 256 + 26, 1) in
  ints_set(e, 256 + 42, 9);

// Valid 45-byte bplist00 with int_sz=4, ref_sz=4, num=1:
fn build_i4(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 12, 8) in
  let c = ints_set(b, 256 + 19, 4) in
  let d = ints_set(c, 256 + 20, 4) in
  let e = ints_set(d, 256 + 28, 1) in
  ints_set(e, 256 + 44, 9);

// Valid 49-byte bplist00 with int_sz=8, ref_sz=8, num=1:
fn build_i8(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 16, 8) in
  let c = ints_set(b, 256 + 23, 8) in
  let d = ints_set(c, 256 + 24, 8) in
  let e = ints_set(d, 256 + 32, 1) in
  ints_set(e, 256 + 48, 9);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_case(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_bplist(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

// Batch 1: tests 0..10 (valid variants + truncation)
fn run_batch1(s:ints) -> ints =
  let t0 = check_case(build_v1(s), 0, 0, 42) in
  let t1 = check_case(build_v2(t0), 1, 0, 45) in
  let t2 = check_case(build_i2(t1), 2, 0, 43) in
  let t3 = check_case(build_i4(t2), 3, 0, 45) in
  let t4 = check_case(build_i8(t3), 4, 0, 49) in
  let t5 = check_case(build_v1(t4), 5, 1, 0) in
  let t6 = check_case(build_v1(t5), 6, 1, 8) in
  let t7 = check_case(build_v1(t6), 7, 1, 32) in
  let t8 = check_case(build_v1(t7), 8, 1, 39) in
  let t9 = check_case(ints_set(build_v1(t8), 256 + 0, 66), 9, 2, 42) in
  check_case(ints_set(build_v1(t9), 256 + 7, 49), 10, 2, 42);

// Batch 2: tests 11..21 (bad magic + unused bytes + int/ref size)
fn run_batch2(s:ints) -> ints =
  let t11 = check_case(ints_set(build_v1(s), 256 + 6, 49), 11, 2, 42) in
  let t12 = check_case(ints_set(build_v1(t11), 256 + 1, 80), 12, 2, 42) in
  let t13 = check_case(ints_set(build_v1(t12), 256 + 10, 1), 13, 3, 42) in
  let t14 = check_case(ints_set(build_v1(t13), 256 + 15, 255), 14, 3, 42) in
  let t15 = check_case(ints_set(build_v1(t14), 256 + 16, 0), 15, 4, 42) in
  let t16 = check_case(ints_set(build_v1(t15), 256 + 16, 3), 16, 4, 42) in
  let t17 = check_case(ints_set(build_v1(t16), 256 + 16, 16), 17, 4, 42) in
  let t18 = check_case(ints_set(build_v1(t17), 256 + 17, 0), 18, 5, 42) in
  let t19 = check_case(ints_set(build_v1(t18), 256 + 17, 5), 19, 5, 42) in
  let t20 = check_case(ints_set(build_v1(t19), 256 + 17, 9), 20, 5, 42) in
  check_case(ints_set(build_v1(t20), 256 + 25, 0), 21, 6, 42);

// Batch 3: tests 22..32 (num_objects + top_object + offset_table_offset)
fn run_batch3(s:ints) -> ints =
  let t22 = check_case(ints_set(ints_set(build_v1(s), 256 + 24, 1), 256 + 25, 1), 22, 6, 42) in
  let t23 = check_case(ints_set(build_v1(t22), 256 + 18, 1), 23, 6, 42) in
  let t24 = check_case(ints_set(build_v1(t23), 256 + 22, 128), 24, 6, 42) in
  let t25 = check_case(ints_set(build_v1(t24), 256 + 33, 1), 25, 7, 42) in
  let t26 = check_case(ints_set(build_v1(t25), 256 + 33, 5), 26, 7, 42) in
  let t27 = check_case(ints_set(build_v1(t26), 256 + 26, 1), 27, 7, 42) in
  let t28 = check_case(ints_set(build_v1(t27), 256 + 30, 128), 28, 7, 42) in
  let t29 = check_case(ints_set(build_v1(t28), 256 + 41, 7), 29, 8, 42) in
  let t30 = check_case(ints_set(build_v1(t29), 256 + 41, 8), 30, 8, 42) in
  let t31 = check_case(ints_set(build_v1(t30), 256 + 41, 10), 31, 8, 42) in
  check_case(ints_set(build_v1(t31), 256 + 41, 11), 32, 8, 42);

// Batch 4: tests 33..43 (high32 off_tbl + OOB object offsets across int_sz 1/2/4/8)
fn run_batch4(s:ints) -> ints =
  let t33 = check_case(ints_set(build_v1(s), 256 + 34, 1), 33, 8, 42) in
  let t34 = check_case(ints_set(build_v1(t33), 256 + 38, 128), 34, 8, 42) in
  let t35 = check_case(ints_set(build_v1(t34), 256 + 9, 7), 35, 9, 42) in
  let t36 = check_case(ints_set(build_v1(t35), 256 + 9, 9), 36, 9, 42) in
  let t37 = check_case(ints_set(build_v1(t36), 256 + 9, 255), 37, 9, 42) in
  let t38 = check_case(ints_set(build_v2(t37), 256 + 12, 11), 38, 9, 45) in
  let t39 = check_case(ints_set(build_v2(t38), 256 + 12, 0), 39, 9, 45) in
  let t40 = check_case(ints_set(build_i2(t39), 256 + 9, 1), 40, 9, 43) in
  let t41 = check_case(ints_set(build_i4(t40), 256 + 9, 128), 41, 9, 45) in
  let t42 = check_case(ints_set(build_i8(t41), 256 + 9, 1), 42, 9, 49) in
  check_case(ints_set(build_i8(t42), 256 + 13, 128), 43, 9, 49);

fn sum_pass_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 2, ints_get(s, 2, 0) + ints_get(s, 16 + i, 0));

fn finalize(s:ints) -> ints =
  let z = ints_set(s, 2, 0) in
  let p = iterate(sum_pass_step, 44, z, 0) in
  let passed = ints_get(p, 2, 0) in
  let failed = 44 - passed in
  let ok = (passed == 44) ? 1 : 0 in
  let a = ints_set(p, 0, ok) in
  let b = ints_set(a, 1, 44) in
  let c = ints_set(b, 3, failed) in
  let d = ints_set(c, 4, 1) in
  let e = ints_set(d, 5, 1) in
  let f = ints_set(e, 6, 1) in
  ints_set(f, 7, 827084866);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
