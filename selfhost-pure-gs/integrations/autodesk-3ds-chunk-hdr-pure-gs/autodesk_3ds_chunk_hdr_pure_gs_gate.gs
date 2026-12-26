// Autodesk 3D Studio (.3DS) binary chunk-tree header (0x4D4D MAIN3DS) & flat sub-chunk walker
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
//              7: tag "3DS1" (827540531)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200..209 : Walk state (err, off, chunk_len, sub_cnt, seen_mask)
//   256..383 : Scratch input buffer (128 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn le16(s:ints, off:int) -> int =
  gb(s, off) + gb(s, off + 1) * 256;

fn is_neg32_le(s:ints, off:int) -> int =
  (gb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  gb(s, off) + gb(s, off + 1) * 256 + gb(s, off + 2) * 65536 + gb(s, off + 3) * 16777216;

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

fn sub_bit(sid:int) -> int =
  (sid == 2) ? 1 :
  (sid == 15677) ? 2 :
  (sid == 45056) ? 4 :
  0;

fn adv_sub(s:ints, off:int, slen:int, sid:int) -> ints =
  let prev_cnt = ints_get(s, 203, 0) in
  let prev_mask = ints_get(s, 204, 0) in
  let a = ints_set(s, 201, off + slen) in
  let b = ints_set(a, 203, prev_cnt + 1) in
  ints_set(b, 204, prev_mask + sub_bit(sid));

fn check_sub(s:ints, off:int, clen:int) -> ints =
  (off + 6 > clen) ? set_err(s, 4) :
  (is_neg32_le(s, off + 2) != 0) ? set_err(s, 5) :
  let slen = le32_pos(s, off + 2) in
  (slen < 6) ? set_err(s, 5) :
  (slen > clen - off) ? set_err(s, 6) :
  let sid = le16(s, off) in
  (sid == 2) ?
    ((slen != 10) ? set_err(s, 7) :
     (is_neg32_le(s, off + 6) != 0) ? set_err(s, 8) :
     (le32_pos(s, off + 6) != 3) ? set_err(s, 8) :
     adv_sub(s, off, slen, sid)) :
  adv_sub(s, off, slen, sid);

fn walk_step(s:ints, i:int, d:int) -> ints =
  let err = ints_get(s, 200, 0) in
  let off = ints_get(s, 201, 0) in
  let clen = ints_get(s, 202, 0) in
  (err != 0) ? s :
  (off >= clen) ? s :
  check_sub(s, off, clen);

fn finish_walk(s:ints) -> ints =
  let err = ints_get(s, 200, 0) in
  let off = ints_get(s, 201, 0) in
  let clen = ints_get(s, 202, 0) in
  (err != 0) ? s :
  (off != clen) ? set_err(s, 9) :
  s;

fn validate_3ds(s:ints, buf_len:int) -> ints =
  (buf_len < 6) ? set_err(s, 1) :
  (le16(s, 0) != 19789) ? set_err(s, 2) :
  (is_neg32_le(s, 2) != 0) ? set_err(s, 3) :
  let clen = le32_pos(s, 2) in
  ((clen < 6) || (clen != buf_len)) ? set_err(s, 3) :
  let a = ints_set(s, 200, 0) in
  let b = ints_set(a, 201, 6) in
  let c = ints_set(b, 202, clen) in
  let d = ints_set(c, 203, 0) in
  let e = ints_set(d, 204, 0) in
  let w = iterate(walk_step, 64, e, 0) in
  finish_walk(w);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 128, s, 0);

fn put_u16(s:ints, off:int, lo:int, hi:int) -> ints =
  ints_set(ints_set(s, 256 + off, lo), 256 + off + 1, hi);

fn put_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let a = ints_set(s, 256 + off, b0) in
  let b = ints_set(a, 256 + off + 1, b1) in
  let c = ints_set(b, 256 + off + 2, b2) in
  ints_set(c, 256 + off + 3, b3);

// Empty valid MAIN3DS (6 bytes)
fn build_empty(s:ints) -> ints =
  put_u32(put_u16(clear_buf(s), 0, 77, 77), 2, 6, 0, 0, 0);

// MAIN3DS + M3D_VERSION (16 bytes)
fn build_ver(s:ints) -> ints =
  let a = put_u32(put_u16(clear_buf(s), 0, 77, 77), 2, 16, 0, 0, 0) in
  let b = put_u32(put_u16(a, 6, 2, 0), 8, 10, 0, 0, 0) in
  put_u32(b, 12, 3, 0, 0, 0);

// MAIN3DS + M3D_VERSION (10 B) + EDIT3DS (12 B) + KFDATA (8 B) = 36 bytes
fn build_full(s:ints) -> ints =
  let a = put_u32(put_u16(clear_buf(s), 0, 77, 77), 2, 36, 0, 0, 0) in
  let b = put_u32(put_u16(a, 6, 2, 0), 8, 10, 0, 0, 0) in
  let c = put_u32(b, 12, 3, 0, 0, 0) in
  let d = put_u32(put_u16(c, 16, 61, 61), 18, 12, 0, 0, 0) in
  put_u32(put_u16(d, 28, 0, 176), 30, 8, 0, 0, 0);

// MAIN3DS + unknown sub-chunk 0x1234 (len 6) = 12 bytes
fn build_unk(s:ints) -> ints =
  let a = put_u32(put_u16(clear_buf(s), 0, 77, 77), 2, 12, 0, 0, 0) in
  put_u32(put_u16(a, 6, 52, 18), 8, 6, 0, 0, 0);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_err(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_3ds(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

fn check_cnt(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_3ds(s, buf_len) in
  let err = ints_get(p, 200, 0) in
  rec_res(p, tid, exp, (err == 0) ? ints_get(p, 203, 0) : (1000 + err));

fn check_mask(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_3ds(s, buf_len) in
  let err = ints_get(p, 200, 0) in
  rec_res(p, tid, exp, (err == 0) ? ints_get(p, 204, 0) : (1000 + err));

// Batch 1: tests 0..10 (valid variants, counts, masks, truncation)
fn run_batch1(s:ints) -> ints =
  let t0 = check_err(build_empty(s), 0, 0, 6) in
  let t1 = check_err(build_ver(t0), 1, 0, 16) in
  let t2 = check_err(build_full(t1), 2, 0, 36) in
  let t3 = check_err(build_unk(t2), 3, 0, 12) in
  let t4 = check_cnt(build_full(t3), 4, 3, 36) in
  let t5 = check_mask(build_full(t4), 5, 7, 36) in
  let t6 = check_cnt(build_empty(t5), 6, 0, 6) in
  let t7 = check_mask(build_ver(t6), 7, 1, 16) in
  let t8 = check_err(build_empty(t7), 8, 1, 0) in
  let t9 = check_err(build_empty(t8), 9, 1, 3) in
  check_err(build_empty(t9), 10, 1, 5);

// Batch 2: tests 11..21 (bad MAIN3DS magic, root chunk_len errors)
fn run_batch2(s:ints) -> ints =
  let t11 = check_err(put_u16(build_empty(s), 0, 0, 0), 11, 2, 6) in
  let t12 = check_err(put_u16(build_empty(t11), 0, 76, 77), 12, 2, 6) in
  let t13 = check_err(put_u16(build_empty(t12), 0, 77, 78), 13, 2, 6) in
  let t14 = check_err(put_u16(build_empty(t13), 0, 61, 61), 14, 2, 6) in
  let t15 = check_err(put_u16(build_empty(t14), 0, 0, 176), 15, 2, 6) in
  let t16 = check_err(put_u32(build_empty(t15), 2, 0, 0, 0, 0), 16, 3, 6) in
  let t17 = check_err(put_u32(build_empty(t16), 2, 5, 0, 0, 0), 17, 3, 6) in
  let t18 = check_err(put_u32(build_empty(t17), 2, 7, 0, 0, 0), 18, 3, 6) in
  let t19 = check_err(put_u32(build_ver(t18), 2, 15, 0, 0, 0), 19, 3, 16) in
  let t20 = check_err(put_u32(build_ver(t19), 2, 17, 0, 0, 0), 20, 3, 16) in
  check_err(put_u32(build_empty(t20), 2, 6, 0, 0, 128), 21, 3, 6);

// Batch 3: tests 22..32 (truncated sub-chunk header, invalid sub_len, OOB sub-chunk)
fn run_batch3(s:ints) -> ints =
  let t22 = check_err(put_u32(build_empty(s), 2, 7, 0, 0, 0), 22, 4, 7) in
  let t23 = check_err(put_u32(build_empty(t22), 2, 11, 0, 0, 0), 23, 4, 11) in
  let t24 = check_err(put_u32(build_ver(t23), 2, 21, 0, 0, 0), 24, 4, 21) in
  let t25 = check_err(put_u32(build_unk(t24), 8, 0, 0, 0, 0), 25, 5, 12) in
  let t26 = check_err(put_u32(build_unk(t25), 8, 5, 0, 0, 0), 26, 5, 12) in
  let t27 = check_err(put_u32(build_unk(t26), 8, 6, 0, 0, 128), 27, 5, 12) in
  let t28 = check_err(put_u32(build_unk(t27), 8, 7, 0, 0, 0), 28, 6, 12) in
  let t29 = check_err(put_u32(build_unk(t28), 8, 100, 0, 0, 0), 29, 6, 12) in
  let t30 = check_err(put_u32(build_full(t29), 30, 9, 0, 0, 0), 30, 6, 36) in
  let t31 = check_err(put_u32(build_full(t30), 18, 15, 0, 0, 0), 31, 4, 36) in
  check_err(put_u32(build_full(t31), 18, 31, 0, 0, 0), 32, 6, 36);

// Batch 4: tests 33..43 (M3D_VERSION checks + edge cases)
fn run_batch4(s:ints) -> ints =
  let t33 = check_err(put_u32(put_u32(build_ver(s), 2, 15, 0, 0, 0), 8, 9, 0, 0, 0), 33, 7, 15) in
  let t34 = check_err(put_u32(put_u32(build_ver(t33), 2, 17, 0, 0, 0), 8, 11, 0, 0, 0), 34, 7, 17) in
  let t35 = check_err(put_u32(put_u32(build_ver(t34), 2, 12, 0, 0, 0), 8, 6, 0, 0, 0), 35, 7, 12) in
  let t36 = check_err(put_u32(build_ver(t35), 12, 0, 0, 0, 0), 36, 8, 16) in
  let t37 = check_err(put_u32(build_ver(t36), 12, 2, 0, 0, 0), 37, 8, 16) in
  let t38 = check_err(put_u32(build_ver(t37), 12, 4, 0, 0, 0), 38, 8, 16) in
  let t39 = check_err(put_u32(build_ver(t38), 12, 3, 0, 0, 128), 39, 8, 16) in
  let t40 = check_mask(build_unk(t39), 40, 0, 12) in
  let t41 = check_mask(put_u32(put_u16(put_u32(put_u16(clear_buf(t40), 0, 77, 77), 2, 12, 0, 0, 0), 6, 61, 61), 8, 6, 0, 0, 0), 41, 2, 12) in
  let t42 = check_mask(put_u32(put_u16(put_u32(put_u16(clear_buf(t41), 0, 77, 77), 2, 12, 0, 0, 0), 6, 0, 176), 8, 6, 0, 0, 0), 42, 4, 12) in
  check_err(put_u32(put_u16(put_u32(put_u16(clear_buf(t42), 0, 77, 77), 2, 12, 0, 0, 0), 6, 61, 61), 8, 6, 0, 0, 0), 43, 0, 12);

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
  ints_set(f, 7, 827540531);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
