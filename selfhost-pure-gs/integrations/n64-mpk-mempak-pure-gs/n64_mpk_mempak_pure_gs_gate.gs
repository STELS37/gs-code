// n64_mpk_mempak_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Nintendo 64 Controller Pak (.mpk) 32KB
// page-0 ID block, 128-entry inode table, and 32-byte note entry validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
//
// Scratch layout inside s:ints (8192 i32 words):
//   0..31    : page-0 ID block (32 bytes, 0x1C..0x1D BE16 sum, 0x1E..0x1F BE16 isum)
//   64..191  : 128-entry inode table (128 u16 values)
//   256..287 : 32-byte note entry header
//   1024..1039 : validator state (1024=err_code, 1025=sum, 1026=isum, 1027=chain_len, 1028=cur_page, 1029=steps, 1030=done)
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total(44), s[7939]=first_fail_1based,
//   s[7940]=det(1), s[7941]=zero_libc(1), s[7942]=ver(1), s[7943]=magic(0x4D504B01 = 1297107713)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rbe16(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);
fn wbe16(s:ints, i:int, v:int) -> ints = wb2(s, i, (v / 256) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_upper_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;

fn is_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;

fn is_text_byte(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

// --- 1. Image size validator (must be exact 32KB = 32768 bytes) ---
fn validate_img_size(s:ints, img_len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  img_len != 32768 ? __l_fail(s0, 1) : s0;

// --- 2. Page-0 ID block checksum validator (0x00..0x1F) ---
// 0x00..0x1B: 14 BE16 words
// 0x1C..0x1D: BE16 sum = (sum of words 0..13) & 0xFFFF
// 0x1E..0x1F: BE16 isum = (0xFFF2 - sum) & 0xFFFF
fn id_sum_step(s:ints, i:int, base:int) -> ints =
  let word = rbe16(s, base + i * 2) in
  let acc = (r(s, 1025) + word) & 65535 in
  w(s, 1025, acc);

fn __l_check_id_sums(s:ints, base:int) -> ints =
  let calc_sum = r(s, 1025) & 65535 in
  let calc_isum = (65522 - calc_sum) & 65535 in
  let stored_sum = rbe16(s, base + 28) in
  let stored_isum = rbe16(s, base + 30) in
  let s1 = w(s, 1026, calc_isum) in
  calc_sum != stored_sum ? __l_fail(s1, 2) :
  calc_isum != stored_isum ? __l_fail(s1, 3) : s1;

fn validate_id_block(s:ints, base:int, len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  len < 32 ? __l_fail(s0, 1) :
  let s1 = iterate(id_sum_step, 14, s0, base) in
  __l_check_id_sums(s1, base);

// --- 3. Inode entry validator (128-entry table, 0..127) ---
// Valid entry values:
//   0x0000 = free (data pages 5..127)
//   0x0001 = stop/EOF (data pages 5..127)
//   0x0003 = reserved (system pages 0..4 only)
//   0x0005..0x007F = next page pointer (data pages 5..127 only)
fn validate_inode_entry(s:ints, idx:int, val:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  (idx < 0 || idx > 127) ? __l_fail(s0, 4) :
  (val < 0 || val > 65535) ? __l_fail(s0, 5) :
  idx < 5 ? ((val == 0 || val == 3) ? s0 : __l_fail(s0, 6)) :
  (val == 0 || val == 1 || (val >= 5 && val <= 127)) ? s0 :
  val == 3 ? __l_fail(s0, 7) :
  __l_fail(s0, 8);

// --- 4. Inode chain walker (flat iterate, bounded 123 steps max) ---
fn __l_chain_advance(s:ints, base:int, next_v:int) -> ints =
  let steps = r(s, 1029) + 1 in
  let s1 = w(w(s, 1029, steps), 1027, steps) in
  next_v == 1 ? w(s1, 1030, 1) :
  (next_v >= 5 && next_v <= 127) ? w(s1, 1028, next_v) :
  next_v == 0 ? __l_fail(s1, 9) :
  next_v == 3 ? __l_fail(s1, 7) :
  __l_fail(s1, 8);

fn chain_step(s:ints, i:int, base:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1030) != 0) ? s :
  let cur = r(s, 1028) in
  (cur < 5 || cur > 127) ? __l_fail(s, 8) :
  let next_v = r(s, base + cur) in
  __l_chain_advance(s, base, next_v);

fn __l_chain_after(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1030) == 0 ? __l_fail(s, 10) : s;

fn validate_chain(s:ints, base:int, start_page:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  (start_page < 5 || start_page > 127) ? __l_fail(s0, 8) :
  let s1 = w(s0, 1028, start_page) in
  let s2 = iterate(chain_step, 123, s1, base) in
  __l_chain_after(s2);

// --- 5. 32-byte Note entry header validator ---
// 0x00..0x03: game_code (4 ASCII upper alnum, or all 0 if empty)
// 0x04..0x05: company_code (2 ASCII alnum, or all 0 if empty)
// 0x06..0x07: BE16 start_page (0 if empty, or 5..127)
// 0x08: status (bits 0..1 allowed; occupied requires bit 1 = 0x02)
// 0x09: reserved (0x00)
// 0x0A..0x0B: BE16 data_sum (any u16)
// 0x0C..0x0F: 4-byte ext_name (0x00 or 0x20..0x7E)
// 0x10..0x1F: 16-byte note_name (0x00 or 0x20..0x7E)
fn ext_step(s:ints, i:int, base:int) -> ints =
  r(s, 1024) != 0 ? s :
  is_text_byte(u8(s, base + 12 + i)) == 0 ? __l_fail(s, 17) : s;

fn name_step(s:ints, i:int, base:int) -> ints =
  r(s, 1024) != 0 ? s :
  is_text_byte(u8(s, base + 16 + i)) == 0 ? __l_fail(s, 18) : s;

fn __l_check_note_text(s:ints, base:int) -> ints =
  let s1 = iterate(ext_step, 4, s, base) in
  let s2 = iterate(name_step, 16, s1, base) in
  s2;

fn __l_check_note_empty(s:ints, base:int) -> ints =
  let g_any = u8(s, base + 0) + u8(s, base + 1) + u8(s, base + 2) + u8(s, base + 3) in
  let c_any = u8(s, base + 4) + u8(s, base + 5) in
  let st = u8(s, base + 8) in
  let res9 = u8(s, base + 9) in
  g_any != 0 ? __l_fail(s, 11) :
  c_any != 0 ? __l_fail(s, 12) :
  (st & 252) != 0 ? __l_fail(s, 14) :
  res9 != 0 ? __l_fail(s, 16) :
  __l_check_note_text(s, base);

fn __l_check_note_used(s:ints, base:int) -> ints =
  let g_ok = is_upper_alnum(u8(s, base + 0)) + is_upper_alnum(u8(s, base + 1)) +
             is_upper_alnum(u8(s, base + 2)) + is_upper_alnum(u8(s, base + 3)) in
  let c_ok = is_alnum(u8(s, base + 4)) + is_alnum(u8(s, base + 5)) in
  let st = u8(s, base + 8) in
  let res9 = u8(s, base + 9) in
  g_ok != 4 ? __l_fail(s, 11) :
  c_ok != 2 ? __l_fail(s, 12) :
  (st & 252) != 0 ? __l_fail(s, 14) :
  (st & 2) == 0 ? __l_fail(s, 15) :
  res9 != 0 ? __l_fail(s, 16) :
  __l_check_note_text(s, base);

fn validate_note(s:ints, base:int, len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  len < 32 ? __l_fail(s0, 1) :
  let sp = rbe16(s0, base + 6) in
  sp == 0 ? __l_check_note_empty(s0, base) :
  (sp >= 5 && sp <= 127) ? __l_check_note_used(s0, base) :
  __l_fail(s0, 13);

// --- Test fixture builders ---
fn build_valid_id(s:ints, base:int, w0:int, w1:int) -> ints =
  let s0 = zero_range(s, base, 32) in
  let s1 = wbe16(wbe16(s0, base, w0), base + 2, w1) in
  let s2 = w(s1, 1025, 0) in
  let s3 = iterate(id_sum_step, 14, s2, base) in
  let sum = r(s3, 1025) & 65535 in
  let isum = (65522 - sum) & 65535 in
  wbe16(wbe16(s3, base + 28, sum), base + 30, isum);

fn build_valid_note(s:ints, base:int, start_page:int) -> ints =
  let s0 = zero_range(s, base, 32) in
  let s1 = wb4(s0, base, 78, 83, 77, 69) in // "NSME"
  let s2 = wb2(s1, base + 4, 48, 49) in     // "01"
  let s3 = wbe16(s2, base + 6, start_page) in
  let s4 = wb2(s3, base + 8, 2, 0) in       // status=0x02, reserved=0x00
  let s5 = wb1(s4, base + 12, 65) in        // ext="A"
  let s6 = wb4(s5, base + 16, 77, 65, 82, 73) in // "MARI"
  wb4(s6, base + 20, 79, 54, 52, 0);             // "O64\0"

// --- Self-test harness ---
fn rec_ok(s:ints, idx:int) -> ints =
  w(s, 7944 + idx, r(s, 1024) == 0 ? 1 : 0);

fn rec_err(s:ints, idx:int, exp:int) -> ints =
  w(s, 7944 + idx, r(s, 1024) == exp ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let np = ok == 1 ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? (i + 1) : ff in
  w(w(s, 7937, np), 7939, nff);

// Batch 1: tests 0..10 (image size + page-0 ID block checksums)
fn run_batch1(s:ints) -> ints =
  let r0 = rec_ok(validate_img_size(s, 32768), 0) in
  let r1 = rec_err(validate_img_size(r0, 32767), 1, 1) in
  let r2 = rec_err(validate_img_size(r1, 0), 2, 1) in
  let r3 = rec_err(validate_img_size(r2, 65536), 3, 1) in
  let r4 = rec_err(validate_img_size(r3, 16384), 4, 1) in
  let s5 = build_valid_id(r4, 0, 0, 0) in
  let r5 = rec_ok(validate_id_block(s5, 0, 32), 5) in
  let s6 = build_valid_id(r5, 0, 4660, 22136) in
  let r6 = rec_ok(validate_id_block(s6, 0, 32), 6) in
  let bad_sum = (rbe16(r6, 28) + 1) & 65535 in
  let r7 = rec_err(validate_id_block(wbe16(r6, 28, bad_sum), 0, 32), 7, 2) in
  let s8 = build_valid_id(r7, 0, 4660, 22136) in
  let bad_isum = (rbe16(s8, 30) + 1) & 65535 in
  let r8 = rec_err(validate_id_block(wbe16(s8, 30, bad_isum), 0, 32), 8, 3) in
  let s9 = build_valid_id(r8, 0, 4660, 22136) in
  let sv = rbe16(s9, 28) in
  let iv = rbe16(s9, 30) in
  let r9 = rec_err(validate_id_block(wbe16(wbe16(s9, 28, iv), 30, sv), 0, 32), 9, 2) in
  // wrap-around: sum = 0xFFF5 (65525), isum = (0xFFF2 - 0xFFF5) & 0xFFFF = 0xFFFD (65533)
  let s10 = build_valid_id(r9, 0, 65525, 0) in
  rec_ok(validate_id_block(s10, 0, 32), 10);

// Batch 2: tests 11..25 (inode entry + chain walker)
fn run_batch2(s:ints) -> ints =
  let r11 = rec_ok(validate_inode_entry(s, 5, 0), 11) in
  let r12 = rec_ok(validate_inode_entry(r11, 5, 1), 12) in
  let r13 = rec_ok(validate_inode_entry(r12, 0, 3), 13) in
  let r14 = rec_ok(validate_inode_entry(r13, 5, 5), 14) in
  let r15 = rec_ok(validate_inode_entry(r14, 126, 127), 15) in
  let r16 = rec_err(validate_inode_entry(r15, 5, 2), 16, 8) in
  let r17 = rec_err(validate_inode_entry(r16, 5, 4), 17, 8) in
  let r18 = rec_err(validate_inode_entry(r17, 5, 128), 18, 8) in
  let r19 = rec_err(validate_inode_entry(r18, 5, 3), 19, 7) in
  let r20 = rec_err(validate_inode_entry(r19, 2, 5), 20, 6) in
  // Chain tests using inode table at 64..191
  let c0 = zero_range(r20, 64, 128) in
  let r21 = rec_ok(validate_chain(w(c0, 69, 1), 64, 5), 21) in
  let c22 = w(w(w(r21, 69, 12), 76, 127), 191, 1) in
  let r22 = rec_ok(validate_chain(c22, 64, 5), 22) in
  let c23 = w(w(r22, 69, 6), 70, 5) in
  let r23 = rec_err(validate_chain(c23, 64, 5), 23, 10) in
  let c24 = w(r23, 69, 0) in
  let r24 = rec_err(validate_chain(c24, 64, 5), 24, 9) in
  let c25 = w(r24, 69, 3) in
  rec_err(validate_chain(c25, 64, 5), 25, 7);

// Batch 3: tests 26..35 (note entry header valid + game/company/start_page errors)
fn run_batch3(s:ints) -> ints =
  let r26 = rec_ok(validate_note(zero_range(s, 256, 32), 256, 32), 26) in
  let r27 = rec_ok(validate_note(build_valid_note(r26, 256, 5), 256, 32), 27) in
  let r28 = rec_ok(validate_note(build_valid_note(r27, 256, 127), 256, 32), 28) in
  let r29 = rec_err(validate_note(wb1(build_valid_note(r28, 256, 5), 256, 97), 256, 32), 29, 11) in
  let r30 = rec_err(validate_note(wb4(build_valid_note(r29, 256, 5), 256, 0, 0, 0, 0), 256, 32), 30, 11) in
  let r31 = rec_err(validate_note(wb1(build_valid_note(r30, 256, 5), 260, 45), 256, 32), 31, 12) in
  let r32 = rec_err(validate_note(wb2(build_valid_note(r31, 256, 5), 260, 0, 0), 256, 32), 32, 12) in
  let r33 = rec_err(validate_note(build_valid_note(r32, 256, 1), 256, 32), 33, 13) in
  let r34 = rec_err(validate_note(build_valid_note(r33, 256, 4), 256, 32), 34, 13) in
  rec_err(validate_note(build_valid_note(r34, 256, 128), 256, 32), 35, 13);

// Batch 4: tests 36..43 (status, reserved, ext/filename bytes, truncation)
fn run_batch4(s:ints) -> ints =
  let r36 = rec_err(validate_note(wb1(build_valid_note(s, 256, 5), 264, 4), 256, 32), 36, 14) in
  let r37 = rec_err(validate_note(wb1(build_valid_note(r36, 256, 5), 264, 0), 256, 32), 37, 15) in
  let r38 = rec_err(validate_note(wb1(build_valid_note(r37, 256, 5), 265, 1), 256, 32), 38, 16) in
  let r39 = rec_err(validate_note(wb1(build_valid_note(r38, 256, 5), 268, 7), 256, 32), 39, 17) in
  let r40 = rec_err(validate_note(wb1(build_valid_note(r39, 256, 5), 272, 31), 256, 32), 40, 18) in
  let r41 = rec_err(validate_note(wb1(build_valid_note(r40, 256, 5), 272, 255), 256, 32), 41, 18) in
  let n42 = wb1(wb1(build_valid_note(r41, 256, 5), 268, 0), 272, 32) in
  let r42 = rec_ok(validate_note(n42, 256, 32), 42) in
  rec_err(validate_note(build_valid_note(r42, 256, 5), 256, 31), 43, 1);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1297107713);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_batch1(s0) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  finalize(s4, 44);
