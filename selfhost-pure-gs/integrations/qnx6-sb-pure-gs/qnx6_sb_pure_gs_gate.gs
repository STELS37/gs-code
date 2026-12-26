// Standalone Pure-GS Zero-Libc QNX6 Power-Safe Filesystem Superblock Guard Gate
//
// QNX6 Superblock layout (512-byte sector, Little-Endian):
//   0x000..0x003 (4B):  magic == 0x68191122 (bytes: 0x22, 0x11, 0x19, 0x68)
//   0x004..0x007 (4B):  checksum
//   0x008..0x00F (8B):  serial (u64 LE, must be > 0)
//   0x010..0x013 (4B):  ctime
//   0x014..0x017 (4B):  atime
//   0x018..0x01B (4B):  flags (defined low bits mask 0x0000000F; reject reserved high bits)
//   0x01C..0x01D (2B):  version1
//   0x01E..0x01F (2B):  version2
//   0x020..0x02F (16B): uuid (16-byte volume ID, must be non-zero)
//   0x030..0x033 (4B):  blocksize (LE32 power-of-2 in {512, 1024, 2048, 4096})
//   0x034..0x037 (4B):  num_inodes (LE32 > 0, bit-31 == 0)
//   0x038..0x03B (4B):  num_freeinodes (LE32 <= num_inodes, bit-31 == 0)
//   0x03C..0x03F (4B):  num_blocks (LE32 > 0, bit-31 == 0)
//   0x040..0x043 (4B):  num_freeblocks (LE32 <= num_blocks, bit-31 == 0)
//   0x044..0x047 (4B):  num_groups (LE32 >= 1, bit-31 == 0)
//   0x048..0x04B (4B):  max_filename_len (LE32 in 1..510, bit-31 == 0)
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
//   s[16006] = magic (1364088886 = 0x514E5836 "QNX6")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..7], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_BLOCKSIZE,
//               4=BAD_INODES, 5=BAD_BLOCKS, 6=BAD_GROUPS,
//               7=BAD_FREEBLOCKS, 8=BAD_FREEINODES, 9=BAD_SERIAL,
//               10=BAD_UUID, 11=BAD_FLAGS, 12=BAD_MAX_FILENAME_LEN)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn w_le32(s:ints, off:int, val:int) -> ints =
  let b0 = val & 255 in
  let b1 = (val / 256) & 255 in
  let b2 = (val / 65536) & 255 in
  let b3 = (val / 16777216) & 255 in
  bset(bset(bset(bset(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 512, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn le32_hi_bit(s:ints, off:int) -> int =
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b3 >= 128 ? 1 : 0;

fn rd_le32_pos(s:ints, off:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

fn check_magic_ok(s:ints) -> int =
  let b0 = ints_get(s, 64, 0) in
  let b1 = ints_get(s, 65, 0) in
  let b2 = ints_get(s, 66, 0) in
  let b3 = ints_get(s, 67, 0) in
  (b0 == 34 && b1 == 17 && b2 == 25 && b3 == 104) ? 1 : 0;

fn is_valid_blocksize(bs:int) -> int =
  (bs == 512 || bs == 1024 || bs == 2048 || bs == 4096) ? 1 : 0;

fn check_serial_nz_a(s:ints) -> int =
  let s0 = ints_get(s, 72, 0) in
  let s1 = ints_get(s, 73, 0) in
  let s2 = ints_get(s, 74, 0) in
  let s3 = ints_get(s, 75, 0) in
  (s0 + s1 + s2 + s3) > 0 ? 1 : 0;

fn check_serial_nz_b(s:ints) -> int =
  let s4 = ints_get(s, 76, 0) in
  let s5 = ints_get(s, 77, 0) in
  let s6 = ints_get(s, 78, 0) in
  let s7 = ints_get(s, 79, 0) in
  (s4 + s5 + s6 + s7) > 0 ? 1 : 0;

fn check_uuid_nz_a(s:ints) -> int =
  let u0 = ints_get(s, 96, 0) in
  let u1 = ints_get(s, 97, 0) in
  let u2 = ints_get(s, 98, 0) in
  let u3 = ints_get(s, 99, 0) in
  let u4 = ints_get(s, 100, 0) in
  let u5 = ints_get(s, 101, 0) in
  let u6 = ints_get(s, 102, 0) in
  let u7 = ints_get(s, 103, 0) in
  (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7) > 0 ? 1 : 0;

fn check_uuid_nz_b(s:ints) -> int =
  let u8 = ints_get(s, 104, 0) in
  let u9 = ints_get(s, 105, 0) in
  let u10 = ints_get(s, 106, 0) in
  let u11 = ints_get(s, 107, 0) in
  let u12 = ints_get(s, 108, 0) in
  let u13 = ints_get(s, 109, 0) in
  let u14 = ints_get(s, 110, 0) in
  let u15 = ints_get(s, 111, 0) in
  (u8 + u9 + u10 + u11 + u12 + u13 + u14 + u15) > 0 ? 1 : 0;

fn check_flags_ok(s:ints) -> int =
  let f0 = ints_get(s, 88, 0) in
  let f1 = ints_get(s, 89, 0) in
  let f2 = ints_get(s, 90, 0) in
  let f3 = ints_get(s, 91, 0) in
  ((f0 & 240) == 0 && f1 == 0 && f2 == 0 && f3 == 0) ? 1 : 0;

fn validate_fields(s:ints) -> ints =
  let bs_hi = le32_hi_bit(s, 48) in
  let bs = rd_le32_pos(s, 48) in
  let in_hi = le32_hi_bit(s, 52) in
  let num_inodes = rd_le32_pos(s, 52) in
  let fi_hi = le32_hi_bit(s, 56) in
  let free_inodes = rd_le32_pos(s, 56) in
  let bl_hi = le32_hi_bit(s, 60) in
  let num_blocks = rd_le32_pos(s, 60) in
  let fb_hi = le32_hi_bit(s, 64) in
  let free_blocks = rd_le32_pos(s, 64) in
  let gr_hi = le32_hi_bit(s, 68) in
  let num_groups = rd_le32_pos(s, 68) in
  let fn_hi = le32_hi_bit(s, 72) in
  let max_fn = rd_le32_pos(s, 72) in
  let ser_ok = (check_serial_nz_a(s) == 1 || check_serial_nz_b(s) == 1) ? 1 : 0 in
  let uuid_ok = (check_uuid_nz_a(s) == 1 || check_uuid_nz_b(s) == 1) ? 1 : 0 in
  let flags_ok = check_flags_ok(s) in
  let err =
    (bs_hi == 1 || is_valid_blocksize(bs) == 0) ? 3 :
    (in_hi == 1 || num_inodes == 0) ? 4 :
    (bl_hi == 1 || num_blocks == 0) ? 5 :
    (gr_hi == 1 || num_groups < 1) ? 6 :
    (fb_hi == 1 || free_blocks > num_blocks) ? 7 :
    (fi_hi == 1 || free_inodes > num_inodes) ? 8 :
    ser_ok == 0 ? 9 :
    uuid_ok == 0 ? 10 :
    flags_ok == 0 ? 11 :
    (fn_hi == 1 || max_fn < 1 || max_fn > 510) ? 12 : 0 in
  ints_set(s, 1, err);

fn parse_qnx6(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  let mag_ok = check_magic_ok(s1) in
  buf_len < 512 ? fail_with(s1, 1) :
  mag_ok == 0 ? fail_with(s1, 2) :
  validate_fields(s1);

fn std_qnx6_sb(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = w_le32(s1, 0, 1746473250) in   // 0x68191122
  let s3 = w_le32(s2, 8, 42) in           // serial lo = 42
  let s4 = bset(s3, 24, 1) in             // flags = 0x01 (clean)
  let s5 = bset(s4, 32, 165) in           // uuid[0] = 0xA5 (non-zero)
  let s6 = w_le32(s5, 48, 4096) in        // blocksize = 4096
  let s7 = w_le32(s6, 52, 1024) in        // num_inodes = 1024
  let s8 = w_le32(s7, 56, 512) in         // num_freeinodes = 512
  let s9 = w_le32(s8, 60, 8192) in        // num_blocks = 8192
  let s10 = w_le32(s9, 64, 4096) in       // num_freeblocks = 4096
  let s11 = w_le32(s10, 68, 4) in         // num_groups = 4
  w_le32(s11, 72, 255);                   // max_filename_len = 255

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, Blocksize, Geometry (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 512), 512), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 1024), 512), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 2048), 512), 2, 0);
fn t04(s:ints) -> ints = expect_err(parse_qnx6(std_qnx6_sb(s), 512), 3, 0);
fn t05(s:ints) -> ints = expect_err(parse_qnx6(std_qnx6_sb(s), 0), 4, 1);
fn t06(s:ints) -> ints = expect_err(parse_qnx6(std_qnx6_sb(s), 511), 5, 1);
fn t07(s:ints) -> ints = expect_err(parse_qnx6(std_qnx6_sb(s), 256), 6, 1);
fn t08(s:ints) -> ints = expect_err(parse_qnx6(std_qnx6_sb(s), 1024), 7, 0);
fn t09(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 0, 35), 512), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 1, 18), 512), 9, 2);
fn t11(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 2, 24), 512), 10, 2);
fn t12(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 3, 105), 512), 11, 2);
fn t13(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_qnx6_sb(s), 0, 104), 1, 25), 2, 17), 3, 34) in
  expect_err(parse_qnx6(s1, 512), 12, 2);
fn t14(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 0), 512), 13, 3);
fn t15(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 256), 512), 14, 3);
fn t16(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 8192), 512), 15, 3);
fn t17(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 48, 1536), 512), 16, 3);
fn t18(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 52, 0), 512), 17, 4);
fn t19(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 60, 0), 512), 18, 5);
fn t20(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 68, 0), 512), 19, 6);
fn t21(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 68, 1), 512), 20, 0);

// Group B: Counters, Serial, UUID, Flags, Filename, Bit-31 Overflow (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 64, 8192), 512), 21, 0);
fn t23(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 64, 8193), 512), 22, 7);
fn t24(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 56, 1024), 512), 23, 0);
fn t25(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 56, 1025), 512), 24, 8);
fn t26(s:ints) -> ints =
  let s1 = w_le32(w_le32(std_qnx6_sb(s), 8, 0), 12, 0) in
  expect_err(parse_qnx6(s1, 512), 25, 9);
fn t27(s:ints) -> ints =
  let s1 = w_le32(w_le32(std_qnx6_sb(s), 8, 1), 12, 0) in
  expect_err(parse_qnx6(s1, 512), 26, 0);
fn t28(s:ints) -> ints =
  let s1 = bset(w_le32(std_qnx6_sb(s), 8, 0), 15, 1) in
  expect_err(parse_qnx6(s1, 512), 27, 0);
fn t29(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 32, 0), 512), 28, 10);
fn t30(s:ints) -> ints =
  let s1 = bset(bset(std_qnx6_sb(s), 32, 0), 47, 1) in
  expect_err(parse_qnx6(s1, 512), 29, 0);
fn t31(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 24, 0), 512), 30, 0);
fn t32(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 24, 15), 512), 31, 0);
fn t33(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 24, 16), 512), 32, 11);
fn t34(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 25, 1), 512), 33, 11);
fn t35(s:ints) -> ints = expect_err(parse_qnx6(bset(std_qnx6_sb(s), 27, 128), 512), 34, 11);
fn t36(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 72, 0), 512), 35, 12);
fn t37(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 72, 1), 512), 36, 0);
fn t38(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 72, 510), 512), 37, 0);
fn t39(s:ints) -> ints = expect_err(parse_qnx6(w_le32(std_qnx6_sb(s), 72, 511), 512), 38, 12);
fn t40(s:ints) -> ints =
  // num_blocks bit-31 overflow (0x80000000)
  let s1 = bset(w_le32(std_qnx6_sb(s), 60, 0), 63, 128) in
  expect_err(parse_qnx6(s1, 512), 39, 5);
fn t41(s:ints) -> ints =
  // num_inodes bit-31 overflow (0x80000001)
  let s1 = bset(w_le32(std_qnx6_sb(s), 52, 1), 55, 128) in
  expect_err(parse_qnx6(s1, 512), 40, 4);
fn t42(s:ints) -> ints =
  // num_groups bit-31 overflow (0x80000001)
  let s1 = bset(w_le32(std_qnx6_sb(s), 68, 1), 71, 128) in
  expect_err(parse_qnx6(s1, 512), 41, 6);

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
  ints_set(s3, 16006, 1364088886);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
