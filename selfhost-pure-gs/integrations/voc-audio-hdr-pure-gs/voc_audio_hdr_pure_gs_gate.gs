// Standalone Pure-GS Zero-Libc Creative Voice File (.voc) Security Guard Gate
//
// Standards:
//   - Creative Voice File (.voc) 26-byte header (all integers Little-Endian):
//     * bytes 0..19:  exact magic "Creative Voice File\x1a" (20 bytes)
//     * bytes 20..21: LE16 header_size == 26
//     * bytes 22..23: LE16 version in {0x010A, 0x0114}
//     * bytes 24..25: LE16 checksum == ((~version) + 0x1234) & 0xFFFF
//   - Block walker starting at offset 26:
//     * 1-byte block_type allowlist 0..9
//     * types 1..9: 24-bit LE block_size, exact bounds check
//     * type 0x00: mandatory terminator, no trailing garbage allowed
//     * anti-bomb cap: <= 32 data blocks
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1448035121 = 0x564F4331 "VOC1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..15], input bytes at s[64..2111]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_HEADER_SIZE,
//               4=BAD_VERSION, 5=BAD_CHECKSUM, 6=BAD_BLOCK_TYPE,
//               7=TRUNCATED_BLOCK, 8=TRAILING_GARBAGE, 9=BLOCK_COUNT_CAP,
//               10=MISSING_TERMINATOR)
//   s[2] = pos
//   s[3] = data_blocks
//   s[4] = done (0/1)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 256, s);

fn fail_with(s:ints, code:int) -> ints =
  let s1 = ints_set(s, 1, code) in
  ints_set(s1, 4, 1);

fn mark_done(s:ints) -> ints =
  ints_set(s, 4, 1);

fn match_magic_a(s:ints) -> int =
  let b0 = ints_get(s, 64, 0) in
  let b1 = ints_get(s, 65, 0) in
  let b2 = ints_get(s, 66, 0) in
  let b3 = ints_get(s, 67, 0) in
  let b4 = ints_get(s, 68, 0) in
  let b5 = ints_get(s, 69, 0) in
  let b6 = ints_get(s, 70, 0) in
  let b7 = ints_get(s, 71, 0) in
  let b8 = ints_get(s, 72, 0) in
  let b9 = ints_get(s, 73, 0) in
  (b0 == 67 && b1 == 114 && b2 == 101 && b3 == 97 && b4 == 116 &&
   b5 == 105 && b6 == 118 && b7 == 101 && b8 == 32 && b9 == 86) ? 1 : 0;

fn match_magic_b(s:ints) -> int =
  let b10 = ints_get(s, 74, 0) in
  let b11 = ints_get(s, 75, 0) in
  let b12 = ints_get(s, 76, 0) in
  let b13 = ints_get(s, 77, 0) in
  let b14 = ints_get(s, 78, 0) in
  let b15 = ints_get(s, 79, 0) in
  let b16 = ints_get(s, 80, 0) in
  let b17 = ints_get(s, 81, 0) in
  let b18 = ints_get(s, 82, 0) in
  let b19 = ints_get(s, 83, 0) in
  (b10 == 111 && b11 == 105 && b12 == 99 && b13 == 101 && b14 == 32 &&
   b15 == 70 && b16 == 105 && b17 == 108 && b18 == 101 && b19 == 26) ? 1 : 0;

fn u16le(s:ints, off:int) -> int =
  ints_get(s, 64 + off, 0) + ints_get(s, 65 + off, 0) * 256;

fn u24le(s:ints, off:int) -> int =
  ints_get(s, 64 + off, 0) + ints_get(s, 65 + off, 0) * 256 + ints_get(s, 66 + off, 0) * 65536;

fn voc_expected_cksum(ver:int) -> int =
  ((65535 - ver) + 4660) & 65535;

fn advance_block(s:ints, next_pos:int, next_blocks:int) -> ints =
  let s1 = ints_set(s, 2, next_pos) in
  ints_set(s1, 3, next_blocks);

fn handle_data_block(s:ints, buf_len:int, pos:int, blocks:int) -> ints =
  let sz = u24le(s, pos + 1) in
  let next_pos = pos + 4 + sz in
  let next_blocks = blocks + 1 in
  pos + 4 > buf_len ? fail_with(s, 7) :
  (next_pos > buf_len ? fail_with(s, 7) :
   (next_blocks > 32 ? fail_with(s, 9) :
    advance_block(s, next_pos, next_blocks)));

fn walk_step(s:ints, i:int) -> ints =
  let done = ints_get(s, 4, 0) in
  let buf_len = ints_get(s, 0, 0) in
  let pos = ints_get(s, 2, 0) in
  let blocks = ints_get(s, 3, 0) in
  let btype = ints_get(s, 64 + pos, 0) in
  done != 0 ? s :
  (pos >= buf_len ? fail_with(s, 10) :
   (btype == 0 ? (pos + 1 == buf_len ? mark_done(s) : fail_with(s, 8)) :
    (btype > 9 ? fail_with(s, 6) :
     handle_data_block(s, buf_len, pos, blocks))));

fn check_walk_done(s:ints) -> ints =
  let err = ints_get(s, 1, 0) in
  let done = ints_get(s, 4, 0) in
  err != 0 ? s : (done == 0 ? fail_with(s, 9) : s);

fn walk_blocks(s:ints) -> ints =
  let s1 = ints_set(s, 2, 26) in
  let s2 = ints_set(s1, 3, 0) in
  let s3 = ints_set(s2, 4, 0) in
  check_walk_done(iterate(walk_step, 34, s3));

fn parse_voc_hdr(s:ints) -> ints =
  let ma = match_magic_a(s) in
  let mb = match_magic_b(s) in
  let hsz = u16le(s, 20) in
  let ver = u16le(s, 22) in
  let cks = u16le(s, 24) in
  (ma == 0 || mb == 0) ? fail_with(s, 2) :
  (hsz != 26 ? fail_with(s, 3) :
   ((ver != 266 && ver != 276) ? fail_with(s, 4) :
    (cks != voc_expected_cksum(ver) ? fail_with(s, 5) :
     walk_blocks(s))));

fn parse_voc(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 0, buf_len) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  let s5 = ints_set(s4, 4, 0) in
  (buf_len < 27 || buf_len > 2048) ? fail_with(s5, 1) : parse_voc_hdr(s5);

// ---- Test buffer builders ----
fn w16le(s:ints, off:int, v:int) -> ints =
  let s1 = bset(s, off, v & 255) in
  bset(s1, off + 1, (v / 256) & 255);

fn w24le(s:ints, off:int, v:int) -> ints =
  let s1 = bset(s, off, v & 255) in
  let s2 = bset(s1, off + 1, (v / 256) & 255) in
  bset(s2, off + 2, (v / 65536) & 255);

fn w_voc_magic(s:ints) -> ints =
  let s1 = bset(clear_buf(s), 0, 67) in
  let s2 = bset(s1, 1, 114) in
  let s3 = bset(s2, 2, 101) in
  let s4 = bset(s3, 3, 97) in
  let s5 = bset(s4, 4, 116) in
  let s6 = bset(s5, 5, 105) in
  let s7 = bset(s6, 6, 118) in
  let s8 = bset(s7, 7, 101) in
  let s9 = bset(s8, 8, 32) in
  let s10 = bset(s9, 9, 86) in
  let s11 = bset(s10, 10, 111) in
  let s12 = bset(s11, 11, 105) in
  let s13 = bset(s12, 12, 99) in
  let s14 = bset(s13, 13, 101) in
  let s15 = bset(s14, 14, 32) in
  let s16 = bset(s15, 15, 70) in
  let s17 = bset(s16, 16, 105) in
  let s18 = bset(s17, 17, 108) in
  let s19 = bset(s18, 18, 101) in
  bset(s19, 19, 26);

fn w_voc_hdr(s:ints, hsz:int, ver:int, cks:int) -> ints =
  let s1 = w16le(w_voc_magic(s), 20, hsz) in
  let s2 = w16le(s1, 22, ver) in
  w16le(s2, 24, cks);

fn std_voc_hdr(s:ints) -> ints =
  w_voc_hdr(s, 26, 266, 4393); // v1.10 (0x010A), cksum 0x1129

fn w_blk(s:ints, off:int, btype:int, sz:int) -> ints =
  let s1 = bset(s, off, btype) in
  w24le(s1, off + 1, sz);

fn single_blk_voc(s:ints, btype:int, sz:int) -> ints =
  let s1 = w_blk(std_voc_hdr(s), 26, btype, sz) in
  bset(s1, 26 + 4 + sz, 0);

fn fill_blk_step(s:ints, i:int) -> ints =
  w_blk(s, 26 + i * 4, 5, 0);

// Check recorder
fn rec_ok(s:ints, idx:int) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let s1 = ints_set(s, 4096 + idx, 1) in
  ints_set(s1, 16001, passed + 1);

fn rec_fail(s:ints, idx:int) -> ints =
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 4096 + idx, 0) in
  ints_set(s1, 16003, ff == 0 ? idx + 1 : ff);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? rec_ok(s, idx) : rec_fail(s, idx);

fn expect_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, ints_get(s, 1, 0) == want ? 1 : 0);

// Group A: Header framing, magic, version & checksum (checks 1..21, idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_voc(bset(std_voc_hdr(s), 26, 0), 27), 0, 0);       // v1.10 terminator only
fn t02(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 276, 4383), 26, 0), 27), 1, 0); // v1.20 (0x0114)
fn t03(s:ints) -> ints = expect_err(parse_voc(clear_buf(s), 0), 2, 1);
fn t04(s:ints) -> ints = expect_err(parse_voc(std_voc_hdr(s), 26), 3, 1);                    // missing terminator byte
fn t05(s:ints) -> ints = expect_err(parse_voc(clear_buf(s), 2049), 4, 1);                    // oversized
fn t06(s:ints) -> ints = expect_err(parse_voc(bset(bset(std_voc_hdr(s), 0, 88), 26, 0), 27), 5, 2); // bad magic [0]
fn t07(s:ints) -> ints = expect_err(parse_voc(bset(bset(std_voc_hdr(s), 9, 88), 26, 0), 27), 6, 2); // bad magic [9]
fn t08(s:ints) -> ints = expect_err(parse_voc(bset(bset(std_voc_hdr(s), 19, 0), 26, 0), 27), 7, 2); // missing 0x1A
fn t09(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 24, 266, 4393), 26, 0), 27), 8, 3); // header_size 24
fn t10(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 28, 266, 4393), 26, 0), 27), 9, 3); // header_size 28
fn t11(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 0, 266, 4393), 26, 0), 27), 10, 3); // header_size 0
fn t12(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 265, 4394), 26, 0), 27), 11, 4); // ver 0x0109
fn t13(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 277, 4382), 26, 0), 27), 12, 4); // ver 0x0115
fn t14(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 512, 4147), 26, 0), 27), 13, 4); // ver 0x0200
fn t15(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 266, 4392), 26, 0), 27), 14, 5); // cksum off by -1
fn t16(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 266, 4394), 26, 0), 27), 15, 5); // cksum off by +1
fn t17(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 276, 4393), 26, 0), 27), 16, 5); // v1.20 w/ v1.10 cksum
fn t18(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 266, 0), 26, 0), 27), 17, 5);    // cksum 0
fn t19(s:ints) -> ints = expect_err(parse_voc(bset(w_voc_hdr(s, 26, 266, 65535), 26, 0), 27), 18, 5);// cksum 0xFFFF
fn t20(s:ints) -> ints =
  // Valid v1.10 with block type 1 (sound data, 4 B) + terminator
  expect_err(parse_voc(single_blk_voc(s, 1, 4), 35), 19, 0);
fn t21(s:ints) -> ints =
  // Valid v1.20 with block type 9 (new sound data, 12 B) + terminator
  let s1 = w_blk(w_voc_hdr(s, 26, 276, 4383), 26, 9, 12) in
  expect_err(parse_voc(bset(s1, 42, 0), 43), 20, 0);

// Group B: Block types 1..9, truncation, trailing garbage & anti-bomb cap (checks 22..42, idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 2, 4), 35), 21, 0); // type 2
fn t23(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 3, 3), 34), 22, 0); // type 3
fn t24(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 4, 2), 33), 23, 0); // type 4
fn t25(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 5, 6), 37), 24, 0); // type 5 text
fn t26(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 6, 2), 33), 25, 0); // type 6 repeat
fn t27(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 7, 0), 31), 26, 0); // type 7 end repeat
fn t28(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 8, 4), 35), 27, 0); // type 8 extended
fn t29(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 9, 12), 43), 28, 0);// type 9
fn t30(s:ints) -> ints =
  // Multi-block chain: type 5(2) + type 1(4) + type 7(0) + terminator
  let s1 = w_blk(std_voc_hdr(s), 26, 5, 2) in
  let s2 = w_blk(s1, 32, 1, 4) in
  let s3 = w_blk(s2, 40, 7, 0) in
  expect_err(parse_voc(bset(s3, 44, 0), 45), 29, 0);
fn t31(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 10, 0), 31), 30, 6);  // type 10 forbidden
fn t32(s:ints) -> ints = expect_err(parse_voc(single_blk_voc(s, 255, 0), 31), 31, 6); // type 255 forbidden
fn t33(s:ints) -> ints = expect_err(parse_voc(bset(std_voc_hdr(s), 26, 1), 29), 32, 7); // truncated 24-bit size (only 2 B left)
fn t34(s:ints) -> ints = expect_err(parse_voc(w_blk(std_voc_hdr(s), 26, 1, 10), 35), 33, 7); // truncated payload (35 < 40)
fn t35(s:ints) -> ints = expect_err(parse_voc(w_blk(std_voc_hdr(s), 26, 1, 100000), 40), 34, 7); // huge 24-bit size
fn t36(s:ints) -> ints = expect_err(parse_voc(w_blk(std_voc_hdr(s), 26, 1, 16777215), 40), 35, 7); // 0xFFFFFF size
fn t37(s:ints) -> ints = expect_err(parse_voc(w_blk(std_voc_hdr(s), 26, 1, 4), 34), 36, 10); // EOF without terminator
fn t38(s:ints) -> ints =
  // Trailing garbage after terminator 0x00
  let s1 = bset(bset(std_voc_hdr(s), 26, 0), 27, 99) in
  expect_err(parse_voc(s1, 28), 37, 8);
fn t39(s:ints) -> ints =
  // Trailing extra terminator after terminator 0x00
  let s1 = bset(bset(std_voc_hdr(s), 26, 0), 27, 0) in
  expect_err(parse_voc(s1, 28), 38, 8);
fn t40(s:ints) -> ints =
  // Trailing garbage after data block + terminator
  let s1 = bset(single_blk_voc(s, 1, 4), 35, 42) in
  expect_err(parse_voc(s1, 36), 39, 8);
fn t41(s:ints) -> ints =
  // Exact block count cap: 32 empty blocks + terminator -> PASS (len = 26 + 32*4 + 1 = 155)
  let s1 = iterate(fill_blk_step, 32, std_voc_hdr(s)) in
  expect_err(parse_voc(bset(s1, 154, 0), 155), 40, 0);
fn t42(s:ints) -> ints =
  // Over block count cap: 33 empty blocks + terminator -> err=9 (len = 26 + 33*4 + 1 = 159)
  let s1 = iterate(fill_blk_step, 33, std_voc_hdr(s)) in
  expect_err(parse_voc(bset(s1, 158, 0), 159), 41, 9);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1448035121);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
