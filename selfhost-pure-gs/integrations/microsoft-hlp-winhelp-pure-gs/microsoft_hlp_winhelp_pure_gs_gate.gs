// Windows 3.x/95 WinHelp (.HLP) 16-byte header (0x00035F3F) & internal FILEHEADER validator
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
//              7: tag "HLP1" (827345992)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries, 0 = valid, >0 = reject reason)
//   128..171 : Actual codes (44 entries)
//   256..319 : Scratch input buffer (byte values 0..255, 64 bytes)

fn gb(s:ints, base:int, off:int) -> int =
  ints_get(s, base + off, 0);

fn is_ff32(s:ints, base:int, off:int) -> int =
  (gb(s, base, off) == 255) &&
  (gb(s, base, off + 1) == 255) &&
  (gb(s, base, off + 2) == 255) &&
  (gb(s, base, off + 3) == 255) ? 1 : 0;

fn is_neg32(s:ints, base:int, off:int) -> int =
  (gb(s, base, off + 3) >= 128) ? 1 : 0;

fn u32_le_pos(s:ints, base:int, off:int) -> int =
  gb(s, base, off) +
  gb(s, base, off + 1) * 256 +
  gb(s, base, off + 2) * 65536 +
  gb(s, base, off + 3) * 16777216;

fn check_magic(s:ints, base:int) -> int =
  (gb(s, base, 0) == 63) &&
  (gb(s, base, 1) == 95) &&
  (gb(s, base, 2) == 3) &&
  (gb(s, base, 3) == 0) ? 1 : 0;

// Validate optional 9-byte FILEHEADER at directory_start
// Return codes:
//   0  : valid
//   20 : FILEHEADER truncated (dir_start + 9 > file_size)
//   21 : reserved_space bit-31 set or < 9
//   22 : dir_start + reserved_space > file_size
//   23 : used_space bit-31 set or > reserved_space
//   24 : invalid file_flags (must be 0x00 or 0x04)
fn validate_fh(s:ints, base:int, dir_start:int, file_size:int) -> int =
  (dir_start + 9 > file_size) ? 20 :
  (is_neg32(s, base, dir_start) != 0) ? 21 :
  (u32_le_pos(s, base, dir_start) < 9) ? 21 :
  (u32_le_pos(s, base, dir_start) > file_size - dir_start) ? 22 :
  (is_neg32(s, base, dir_start + 4) != 0) ? 23 :
  (u32_le_pos(s, base, dir_start + 4) > u32_le_pos(s, base, dir_start)) ? 23 :
  ((gb(s, base, dir_start + 8) != 0) && (gb(s, base, dir_start + 8) != 4)) ? 24 :
  0;

// Validate 16-byte WinHelp .HLP header + optional FILEHEADER
// check_fh: 0 = header only, 1 = also require/validate FILEHEADER at directory_start
fn validate_hlp(s:ints, base:int, buf_len:int, check_fh:int) -> int =
  (buf_len < 16) ? 1 :
  (check_magic(s, base) == 0) ? 2 :
  (is_neg32(s, base, 12) != 0) ? 3 :
  (u32_le_pos(s, base, 12) < 16) ? 4 :
  (u32_le_pos(s, base, 12) > buf_len) ? 4 :
  (is_neg32(s, base, 4) != 0) ? 5 :
  (u32_le_pos(s, base, 4) < 16) ? 6 :
  (u32_le_pos(s, base, 4) >= u32_le_pos(s, base, 12)) ? 6 :
  ((is_ff32(s, base, 8) == 0) && (is_neg32(s, base, 8) != 0)) ? 7 :
  ((is_ff32(s, base, 8) == 0) && (u32_le_pos(s, base, 8) < 16)) ? 8 :
  ((is_ff32(s, base, 8) == 0) && (u32_le_pos(s, base, 8) >= u32_le_pos(s, base, 12))) ? 8 :
  (check_fh != 0) ? validate_fh(s, base, u32_le_pos(s, base, 4), u32_le_pos(s, base, 12)) :
  0;

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 64, s, 0);

fn put_u32_bytes(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 256 + off, b0), 256 + off + 1, b1), 256 + off + 2, b2), 256 + off + 3, b3);

fn put_valid_base(s:ints) -> ints =
  let a = clear_buf(s) in
  let b = put_u32_bytes(a, 0, 63, 95, 3, 0) in
  let c = put_u32_bytes(b, 4, 16, 0, 0, 0) in
  let d = put_u32_bytes(c, 8, 255, 255, 255, 255) in
  put_u32_bytes(d, 12, 32, 0, 0, 0);

fn put_valid_fh(s:ints) -> ints =
  let a = put_valid_base(s) in
  let b = put_u32_bytes(a, 16, 16, 0, 0, 0) in
  let c = put_u32_bytes(b, 20, 9, 0, 0, 0) in
  ints_set(c, 256 + 24, 4);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_case(s:ints, tid:int, exp:int, buf_len:int, check_fh:int) -> ints =
  let got = validate_hlp(s, 256, buf_len, check_fh) in
  rec_res(s, tid, exp, got);

// Batch 1: tests 0..10 (valid cases + truncation)
fn run_batch1(s:ints) -> ints =
  let t0 = check_case(put_valid_base(s), 0, 0, 32, 0) in
  let t1 = check_case(put_valid_fh(t0), 1, 0, 32, 1) in
  let t2 = check_case(ints_set(put_valid_fh(t1), 256 + 24, 0), 2, 0, 32, 1) in
  let t3 = check_case(put_u32_bytes(put_valid_fh(t2), 8, 28, 0, 0, 0), 3, 0, 32, 1) in
  let t4 = check_case(put_u32_bytes(put_valid_fh(t3), 20, 0, 0, 0, 0), 4, 0, 32, 1) in
  let t5 = check_case(put_u32_bytes(put_valid_fh(t4), 20, 16, 0, 0, 0), 5, 0, 32, 1) in
  let t6 = check_case(put_valid_base(t5), 6, 1, 0, 0) in
  let t7 = check_case(put_valid_base(t6), 7, 1, 1, 0) in
  let t8 = check_case(put_valid_base(t7), 8, 1, 4, 0) in
  let t9 = check_case(put_valid_base(t8), 9, 1, 8, 0) in
  check_case(put_valid_base(t9), 10, 1, 15, 0);

// Batch 2: tests 11..21 (bad magic + entire_file_size checks)
fn run_batch2(s:ints) -> ints =
  let t11 = check_case(put_u32_bytes(put_valid_base(s), 0, 0, 0, 0, 0), 11, 2, 32, 0) in
  let t12 = check_case(ints_set(put_valid_base(t11), 256 + 0, 62), 12, 2, 32, 0) in
  let t13 = check_case(ints_set(put_valid_base(t12), 256 + 1, 94), 13, 2, 32, 0) in
  let t14 = check_case(ints_set(put_valid_base(t13), 256 + 2, 4), 14, 2, 32, 0) in
  let t15 = check_case(ints_set(put_valid_base(t14), 256 + 3, 1), 15, 2, 32, 0) in
  let t16 = check_case(put_u32_bytes(put_valid_base(t15), 12, 0, 0, 0, 0), 16, 4, 32, 0) in
  let t17 = check_case(put_u32_bytes(put_valid_base(t16), 12, 15, 0, 0, 0), 17, 4, 32, 0) in
  let t18 = check_case(put_u32_bytes(put_valid_base(t17), 12, 33, 0, 0, 0), 18, 4, 32, 0) in
  let t19 = check_case(put_u32_bytes(put_valid_base(t18), 12, 64, 0, 0, 0), 19, 4, 32, 0) in
  let t20 = check_case(put_u32_bytes(put_valid_base(t19), 12, 32, 0, 0, 128), 20, 3, 32, 0) in
  check_case(put_u32_bytes(put_valid_base(t20), 12, 255, 255, 255, 255), 21, 3, 32, 0);

// Batch 3: tests 22..32 (directory_start + free_chain_start checks)
fn run_batch3(s:ints) -> ints =
  let t22 = check_case(put_u32_bytes(put_valid_base(s), 4, 0, 0, 0, 0), 22, 6, 32, 0) in
  let t23 = check_case(put_u32_bytes(put_valid_base(t22), 4, 15, 0, 0, 0), 23, 6, 32, 0) in
  let t24 = check_case(put_u32_bytes(put_valid_base(t23), 4, 32, 0, 0, 0), 24, 6, 32, 0) in
  let t25 = check_case(put_u32_bytes(put_valid_base(t24), 4, 48, 0, 0, 0), 25, 6, 32, 0) in
  let t26 = check_case(put_u32_bytes(put_valid_base(t25), 4, 16, 0, 0, 128), 26, 5, 32, 0) in
  let t27 = check_case(put_u32_bytes(put_valid_base(t26), 4, 255, 255, 255, 255), 27, 5, 32, 0) in
  let t28 = check_case(put_u32_bytes(put_valid_base(t27), 8, 0, 0, 0, 0), 28, 8, 32, 0) in
  let t29 = check_case(put_u32_bytes(put_valid_base(t28), 8, 15, 0, 0, 0), 29, 8, 32, 0) in
  let t30 = check_case(put_u32_bytes(put_valid_base(t29), 8, 32, 0, 0, 0), 30, 8, 32, 0) in
  let t31 = check_case(put_u32_bytes(put_valid_base(t30), 8, 16, 0, 0, 128), 31, 7, 32, 0) in
  check_case(put_u32_bytes(put_valid_base(t31), 8, 254, 255, 255, 255), 32, 7, 32, 0);

// Batch 4: tests 33..43 (FILEHEADER checks + boundary cases)
fn run_batch4(s:ints) -> ints =
  let t33 = check_case(put_u32_bytes(put_valid_fh(s), 4, 24, 0, 0, 0), 33, 20, 32, 1) in
  let t34 = check_case(put_u32_bytes(put_valid_fh(t33), 16, 0, 0, 0, 0), 34, 21, 32, 1) in
  let t35 = check_case(put_u32_bytes(put_valid_fh(t34), 16, 8, 0, 0, 0), 35, 21, 32, 1) in
  let t36 = check_case(put_u32_bytes(put_valid_fh(t35), 16, 16, 0, 0, 128), 36, 21, 32, 1) in
  let t37 = check_case(put_u32_bytes(put_valid_fh(t36), 16, 17, 0, 0, 0), 37, 22, 32, 1) in
  let t38 = check_case(put_u32_bytes(put_valid_fh(t37), 20, 17, 0, 0, 0), 38, 23, 32, 1) in
  let t39 = check_case(put_u32_bytes(put_valid_fh(t38), 20, 9, 0, 0, 128), 39, 23, 32, 1) in
  let t40 = check_case(ints_set(put_valid_fh(t39), 256 + 24, 1), 40, 24, 32, 1) in
  let t41 = check_case(ints_set(put_valid_fh(t40), 256 + 24, 255), 41, 24, 32, 1) in
  let t42 = check_case(put_u32_bytes(put_valid_base(t41), 12, 17, 0, 0, 0), 42, 0, 32, 0) in
  check_case(put_u32_bytes(put_valid_fh(t42), 16, 9, 0, 0, 0), 43, 0, 32, 1);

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
  ints_set(f, 7, 827345992);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
