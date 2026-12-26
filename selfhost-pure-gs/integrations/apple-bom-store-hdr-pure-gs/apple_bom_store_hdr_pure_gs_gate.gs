// Apple macOS Bill of Materials (.BOM) "BOMStore" 32-byte header, index table & vars bounds validator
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
//              7: tag "BOM1" (827149890)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200..209 : Walk state (err, idx_off, num_ent, buf_len)
//   256..383 : Scratch input buffer (128 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn is_neg32_be(s:ints, off:int) -> int =
  (gb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  gb(s, off) * 16777216 + gb(s, off + 1) * 65536 + gb(s, off + 2) * 256 + gb(s, off + 3);

fn is_magic(s:ints) -> int =
  (gb(s, 0) == 66) && (gb(s, 1) == 79) && (gb(s, 2) == 77) && (gb(s, 3) == 83) &&
  (gb(s, 4) == 116) && (gb(s, 5) == 111) && (gb(s, 6) == 114) && (gb(s, 7) == 101) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

fn entry_ok(s:ints, eoff:int, buf_len:int) -> int =
  (is_neg32_be(s, eoff) != 0) ? 0 :
  (is_neg32_be(s, eoff + 4) != 0) ? 0 :
  let addr = be32_pos(s, eoff) in
  let blen = be32_pos(s, eoff + 4) in
  (addr == 0) ? ((blen == 0) ? 1 : 0) :
  (addr >= buf_len) ? 0 :
  (blen > buf_len - addr) ? 0 :
  1;

fn walk_step(s:ints, i:int, d:int) -> ints =
  let err = ints_get(s, 200, 0) in
  let idx_off = ints_get(s, 201, 0) in
  let num_ent = ints_get(s, 202, 0) in
  let buf_len = ints_get(s, 203, 0) in
  (err != 0) ? s :
  (i >= num_ent) ? s :
  (entry_ok(s, idx_off + 4 + i * 8, buf_len) != 0) ? s :
  set_err(s, 10);

fn walk_index(s:ints, idx_off:int, num_ent:int, buf_len:int) -> ints =
  let a = ints_set(s, 200, 0) in
  let b = ints_set(a, 201, idx_off) in
  let c = ints_set(b, 202, num_ent) in
  let d = ints_set(c, 203, buf_len) in
  iterate(walk_step, 64, d, 0);

fn validate_bom(s:ints, buf_len:int) -> ints =
  (buf_len < 32) ? set_err(s, 1) :
  (is_magic(s) == 0) ? set_err(s, 2) :
  (is_neg32_be(s, 8) != 0) ? set_err(s, 3) :
  (be32_pos(s, 8) != 1) ? set_err(s, 3) :
  (is_neg32_be(s, 12) != 0) ? set_err(s, 4) :
  (be32_pos(s, 12) > 64) ? set_err(s, 4) :
  (is_neg32_be(s, 16) != 0) ? set_err(s, 5) :
  let idx_off = be32_pos(s, 16) in
  ((idx_off < 32) || (idx_off >= buf_len)) ? set_err(s, 5) :
  (is_neg32_be(s, 20) != 0) ? set_err(s, 6) :
  let idx_len = be32_pos(s, 20) in
  ((idx_len < 4) || (idx_len > buf_len - idx_off)) ? set_err(s, 6) :
  (is_neg32_be(s, 24) != 0) ? set_err(s, 7) :
  let vars_off = be32_pos(s, 24) in
  ((vars_off < 32) || (vars_off >= buf_len)) ? set_err(s, 7) :
  (is_neg32_be(s, 28) != 0) ? set_err(s, 8) :
  let vars_len = be32_pos(s, 28) in
  (vars_len > buf_len - vars_off) ? set_err(s, 8) :
  (is_neg32_be(s, idx_off) != 0) ? set_err(s, 9) :
  let num_ent = be32_pos(s, idx_off) in
  ((num_ent > 64) || (4 + num_ent * 8 > idx_len)) ? set_err(s, 9) :
  walk_index(s, idx_off, num_ent, buf_len);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 128, s, 0);

fn put_magic(s:ints) -> ints =
  let a = ints_set(s, 256 + 0, 66) in
  let b = ints_set(a, 256 + 1, 79) in
  let c = ints_set(b, 256 + 2, 77) in
  let d = ints_set(c, 256 + 3, 83) in
  let e = ints_set(d, 256 + 4, 116) in
  let f = ints_set(e, 256 + 5, 111) in
  let g = ints_set(f, 256 + 6, 114) in
  ints_set(g, 256 + 7, 101);

// Valid 64-byte BOMStore:
//   0..7   : "BOMStore"
//   8..11  : version = 1
//   12..15 : number_of_blocks = 1
//   16..19 : index_offset = 32
//   20..23 : index_length = 20 (4 + 2*8)
//   24..27 : vars_offset = 52
//   28..31 : vars_length = 12 (52+12=64)
//   32..35 : num_index_entries = 2
//   36..43 : entry 0 = (addr=0, len=0) null slot
//   44..51 : entry 1 = (addr=52, len=12)
//   52..63 : vars area (12 bytes)
fn build_valid(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 11, 1) in
  let c = ints_set(b, 256 + 15, 1) in
  let d = ints_set(c, 256 + 19, 32) in
  let e = ints_set(d, 256 + 23, 20) in
  let f = ints_set(e, 256 + 27, 52) in
  let g = ints_set(f, 256 + 31, 12) in
  let h = ints_set(g, 256 + 35, 2) in
  let i = ints_set(h, 256 + 47, 52) in
  ints_set(i, 256 + 51, 12);

// Valid minimal 36-byte BOMStore (0 blocks, 0 index entries, 0 vars_length at 32)
fn build_min(s:ints) -> ints =
  let a = put_magic(clear_buf(s)) in
  let b = ints_set(a, 256 + 11, 1) in
  let c = ints_set(b, 256 + 19, 32) in
  let d = ints_set(c, 256 + 23, 4) in
  let e = ints_set(d, 256 + 27, 32) in
  ints_set(e, 256 + 31, 0);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_case(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_bom(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

// Batch 1: tests 0..10 (valid, truncation, bad magic)
fn run_batch1(s:ints) -> ints =
  let t0 = check_case(build_valid(s), 0, 0, 64) in
  let t1 = check_case(build_min(t0), 1, 0, 36) in
  let t2 = check_case(build_valid(t1), 2, 0, 80) in
  let t3 = check_case(ints_set(build_valid(t2), 256 + 15, 64), 3, 0, 64) in
  let t4 = check_case(build_valid(t3), 4, 1, 0) in
  let t5 = check_case(build_valid(t4), 5, 1, 8) in
  let t6 = check_case(build_valid(t5), 6, 1, 31) in
  let t7 = check_case(ints_set(build_valid(t6), 256 + 0, 65), 7, 2, 64) in
  let t8 = check_case(ints_set(build_valid(t7), 256 + 3, 115), 8, 2, 64) in
  let t9 = check_case(ints_set(build_valid(t8), 256 + 7, 102), 9, 2, 64) in
  check_case(ints_set(build_valid(t9), 256 + 11, 0), 10, 3, 64);

// Batch 2: tests 11..21 (version, number_of_blocks, index_offset, index_length)
fn run_batch2(s:ints) -> ints =
  let t11 = check_case(ints_set(build_valid(s), 256 + 11, 2), 11, 3, 64) in
  let t12 = check_case(ints_set(build_valid(t11), 256 + 8, 128), 12, 3, 64) in
  let t13 = check_case(ints_set(build_valid(t12), 256 + 15, 65), 13, 4, 64) in
  let t14 = check_case(ints_set(build_valid(t13), 256 + 12, 128), 14, 4, 64) in
  let t15 = check_case(ints_set(build_valid(t14), 256 + 19, 0), 15, 5, 64) in
  let t16 = check_case(ints_set(build_valid(t15), 256 + 19, 31), 16, 5, 64) in
  let t17 = check_case(ints_set(build_valid(t16), 256 + 19, 64), 17, 5, 64) in
  let t18 = check_case(ints_set(build_valid(t17), 256 + 16, 128), 18, 5, 64) in
  let t19 = check_case(ints_set(build_valid(t18), 256 + 23, 3), 19, 6, 64) in
  let t20 = check_case(ints_set(build_valid(t19), 256 + 23, 33), 20, 6, 64) in
  check_case(ints_set(build_valid(t20), 256 + 20, 128), 21, 6, 64);

// Batch 3: tests 22..32 (vars_offset, vars_length, num_index_entries)
fn run_batch3(s:ints) -> ints =
  let t22 = check_case(ints_set(build_valid(s), 256 + 27, 0), 22, 7, 64) in
  let t23 = check_case(ints_set(build_valid(t22), 256 + 27, 31), 23, 7, 64) in
  let t24 = check_case(ints_set(build_valid(t23), 256 + 27, 64), 24, 7, 64) in
  let t25 = check_case(ints_set(build_valid(t24), 256 + 24, 128), 25, 7, 64) in
  let t26 = check_case(ints_set(build_valid(t25), 256 + 31, 13), 26, 8, 64) in
  let t27 = check_case(ints_set(build_valid(t26), 256 + 31, 100), 27, 8, 64) in
  let t28 = check_case(ints_set(build_valid(t27), 256 + 28, 128), 28, 8, 64) in
  let t29 = check_case(ints_set(build_valid(t28), 256 + 35, 3), 29, 9, 64) in
  let t30 = check_case(ints_set(build_valid(t29), 256 + 35, 65), 30, 9, 64) in
  let t31 = check_case(ints_set(build_valid(t30), 256 + 32, 128), 31, 9, 64) in
  check_case(ints_set(build_valid(t31), 256 + 23, 19), 32, 9, 64);

// Batch 4: tests 33..43 (index block entry bounds & edge cases)
fn run_batch4(s:ints) -> ints =
  let t33 = check_case(ints_set(build_valid(s), 256 + 43, 1), 33, 10, 64) in
  let t34 = check_case(ints_set(build_valid(t33), 256 + 47, 64), 34, 10, 64) in
  let t35 = check_case(ints_set(build_valid(t34), 256 + 47, 100), 35, 10, 64) in
  let t36 = check_case(ints_set(build_valid(t35), 256 + 51, 13), 36, 10, 64) in
  let t37 = check_case(ints_set(build_valid(t36), 256 + 44, 128), 37, 10, 64) in
  let t38 = check_case(ints_set(build_valid(t37), 256 + 48, 128), 38, 10, 64) in
  let t39 = check_case(ints_set(build_valid(t38), 256 + 36, 128), 39, 10, 64) in
  let t40 = check_case(ints_set(build_valid(t39), 256 + 40, 128), 40, 10, 64) in
  let t41 = check_case(ints_set(build_valid(t40), 256 + 51, 0), 41, 0, 64) in
  let t42 = check_case(ints_set(build_valid(t41), 256 + 31, 0), 42, 0, 64) in
  check_case(ints_set(build_valid(t42), 256 + 23, 20), 43, 0, 64);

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
  ints_set(f, 7, 827149890);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
