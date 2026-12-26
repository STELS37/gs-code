// Standalone Pure-GS Zero-Libc BeOS / Haiku BFS SuperBlock Guard Gate
//
// BFS SuperBlock layout (512-byte sector, Little-Endian):
//   0x000..0x01F (32B): name (NUL-terminated printable ASCII 0x20..0x7E)
//   0x020..0x023 (4B):  magic1 == 0x42465331 ("BFS1", LE: 0x31,0x53,0x46,0x42)
//   0x024..0x027 (4B):  byte_order == 0x42494745 ("BIGE", LE: 0x45,0x47,0x49,0x42)
//   0x028..0x02B (4B):  block_size (LE32 power-of-2 in {1024,2048,4096,8192}, bit-31 == 0)
//   0x02C..0x02F (4B):  block_shift (LE32 == log2(block_size) in {10..13}, bit-31 == 0)
//   0x030..0x033 (4B):  num_blocks (LE32 > 0, bit-31 == 0)
//   0x034..0x037 (4B):  used_blocks (LE32 <= num_blocks, bit-31 == 0)
//   0x038..0x03B (4B):  inode_size (LE32 == block_size, bit-31 == 0)
//   0x03C..0x03F (4B):  magic2 == 0xDD121031 (LE byte check: 0x31,0x10,0x12,0xDD)
//   0x040..0x043 (4B):  blocks_per_ag (LE32 > 0, bit-31 == 0)
//   0x044..0x047 (4B):  ag_shift (LE32, bit-31 == 0)
//   0x048..0x04B (4B):  num_ags (LE32 >= 1, bit-31 == 0)
//   0x04C..0x04F (4B):  flags allowlist: CLEN (0x434C454E) or DIRT (0x44495254)
//   0x050..0x053 (4B):  magic3 == 0x15B6830E (LE byte check: 0x0E,0x83,0xB6,0x15)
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
//   s[16006] = magic (1111905073 = 0x42465331 "BFS1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..7], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_NAME, 3=BAD_MAGIC1,
//               4=BAD_BYTE_ORDER, 5=BAD_BLOCK_SIZE, 6=BAD_BLOCK_SHIFT,
//               7=BAD_MAGIC2, 8=BAD_MAGIC3, 9=BAD_NUM_BLOCKS,
//               10=BAD_USED_BLOCKS, 11=BAD_INODE_SIZE, 12=BAD_NUM_AGS,
//               13=BAD_BLOCKS_PER_AG, 14=BAD_FLAGS)
//   s[2] = name_seen_nul
//   s[3] = name_bad
//   s[4] = name_len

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

fn fill_a_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 65);

fn fill_b_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 66);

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

fn match4(s:ints, off:int, e0:int, e1:int, e2:int, e3:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  (b0 == e0 && b1 == e1 && b2 == e2 && b3 == e3) ? 1 : 0;

fn name_step(s:ints, i:int) -> ints =
  let seen = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let nlen = ints_get(s, 4, 0) in
  let b = ints_get(s, 64 + i, 0) in
  let is_nul = b == 0 ? 1 : 0 in
  let is_pr = (b >= 32 && b <= 126) ? 1 : 0 in
  let n_seen = (seen == 1 || is_nul == 1) ? 1 : 0 in
  let n_bad = (seen == 0 && is_nul == 0 && is_pr == 0) ? 1 : bad in
  let n_len = (seen == 0 && is_nul == 0 && is_pr == 1) ? (nlen + 1) : nlen in
  ints_set(ints_set(ints_set(s, 2, n_seen), 3, n_bad), 4, n_len);

fn check_name(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 2, 0), 3, 0), 4, 0) in
  iterate(name_step, 32, s1);

fn expected_shift(bs:int) -> int =
  bs == 1024 ? 10 :
  bs == 2048 ? 11 :
  bs == 4096 ? 12 :
  bs == 8192 ? 13 : 0;

fn validate_fields(s:ints) -> ints =
  let seen = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let nlen = ints_get(s, 4, 0) in
  let name_ok = (seen == 1 && bad == 0 && nlen >= 1) ? 1 : 0 in
  let m1_ok = match4(s, 32, 49, 83, 70, 66) in       // 0x42465331 "BFS1"
  let bo_ok = match4(s, 36, 69, 71, 73, 66) in       // 0x42494745 "BIGE"
  let m2_ok = match4(s, 60, 49, 16, 18, 221) in      // 0xDD121031
  let m3_ok = match4(s, 80, 14, 131, 182, 21) in     // 0x15B6830E
  let fl_clen = match4(s, 76, 78, 69, 76, 67) in     // 0x434C454E "CLEN"
  let fl_dirt = match4(s, 76, 84, 82, 73, 68) in     // 0x44495254 "DIRT"
  let flags_ok = (fl_clen == 1 || fl_dirt == 1) ? 1 : 0 in
  let bs_hi = le32_hi_bit(s, 40) in
  let bs = rd_le32_pos(s, 40) in
  let sh_hi = le32_hi_bit(s, 44) in
  let sh = rd_le32_pos(s, 44) in
  let exp_sh = expected_shift(bs) in
  let nb_hi = le32_hi_bit(s, 48) in
  let nb = rd_le32_pos(s, 48) in
  let ub_hi = le32_hi_bit(s, 52) in
  let ub = rd_le32_pos(s, 52) in
  let is_hi = le32_hi_bit(s, 56) in
  let isz = rd_le32_pos(s, 56) in
  let bp_hi = le32_hi_bit(s, 64) in
  let bpag = rd_le32_pos(s, 64) in
  let ag_hi = le32_hi_bit(s, 72) in
  let nags = rd_le32_pos(s, 72) in
  let err =
    name_ok == 0 ? 2 :
    m1_ok == 0 ? 3 :
    bo_ok == 0 ? 4 :
    (bs_hi == 1 || exp_sh == 0) ? 5 :
    (sh_hi == 1 || sh != exp_sh) ? 6 :
    m2_ok == 0 ? 7 :
    m3_ok == 0 ? 8 :
    (nb_hi == 1 || nb == 0) ? 9 :
    (ub_hi == 1 || ub > nb) ? 10 :
    (is_hi == 1 || isz != bs) ? 11 :
    (ag_hi == 1 || nags < 1) ? 12 :
    (bp_hi == 1 || bpag == 0) ? 13 :
    flags_ok == 0 ? 14 : 0 in
  ints_set(s, 1, err);

fn parse_bfs(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  buf_len < 512 ? fail_with(s1, 1) : validate_fields(check_name(s1));

fn std_bfs_sb(s:ints) -> ints =
  let s1 = clear_buf(s) in
  // name = "HAIKU"
  let s2 = bset(bset(bset(bset(bset(s1, 0, 72), 1, 65), 2, 73), 3, 75), 4, 85) in
  // magic1 = 0x42465331 ("BFS1")
  let s3 = bset(bset(bset(bset(s2, 32, 49), 33, 83), 34, 70), 35, 66) in
  // byte_order = 0x42494745 ("BIGE")
  let s4 = bset(bset(bset(bset(s3, 36, 69), 37, 71), 38, 73), 39, 66) in
  let s5 = w_le32(s4, 40, 4096) in     // block_size = 4096
  let s6 = w_le32(s5, 44, 12) in       // block_shift = 12
  let s7 = w_le32(s6, 48, 8192) in     // num_blocks = 8192
  let s8 = w_le32(s7, 52, 1024) in     // used_blocks = 1024
  let s9 = w_le32(s8, 56, 4096) in     // inode_size = block_size
  // magic2 = 0xDD121031
  let s10 = bset(bset(bset(bset(s9, 60, 49), 61, 16), 62, 18), 63, 221) in
  let s11 = w_le32(s10, 64, 1024) in   // blocks_per_ag = 1024
  let s12 = w_le32(s11, 68, 10) in     // ag_shift = 10
  let s13 = w_le32(s12, 72, 8) in      // num_ags = 8
  // flags = 0x434C454E ("CLEN")
  let s14 = bset(bset(bset(bset(s13, 76, 78), 77, 69), 78, 76), 79, 67) in
  // magic3 = 0x15B6830E
  bset(bset(bset(bset(s14, 80, 14), 81, 131), 82, 182), 83, 21);

fn set_bs_pair(s:ints, bs:int, sh:int) -> ints =
  w_le32(w_le32(w_le32(s, 40, bs), 44, sh), 56, bs);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Name, Magic, Byte Order, Block Size & Shift (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 1024, 10), 512), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 2048, 11), 512), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_bfs(std_bfs_sb(s), 512), 2, 0);
fn t04(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 8192, 13), 512), 3, 0);
fn t05(s:ints) -> ints = expect_err(parse_bfs(std_bfs_sb(s), 0), 4, 1);
fn t06(s:ints) -> ints = expect_err(parse_bfs(std_bfs_sb(s), 511), 5, 1);
fn t07(s:ints) -> ints = expect_err(parse_bfs(std_bfs_sb(s), 1024), 6, 0);
fn t08(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 0, 0), 512), 7, 2);
fn t09(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 2, 7), 512), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 2, 128), 512), 9, 2);
fn t11(s:ints) -> ints = expect_err(parse_bfs(iterate(fill_a_step, 32, std_bfs_sb(s)), 512), 10, 2);
fn t12(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 32, 50), 512), 11, 3);
fn t13(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_bfs_sb(s), 32, 66), 33, 70), 34, 83), 35, 49) in
  expect_err(parse_bfs(s1, 512), 12, 3);
fn t14(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 36, 70), 512), 13, 4);
fn t15(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 512, 9), 512), 14, 5);
fn t16(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 16384, 14), 512), 15, 5);
fn t17(s:ints) -> ints = expect_err(parse_bfs(set_bs_pair(std_bfs_sb(s), 3072, 11), 512), 16, 5);
fn t18(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 44, 11), 512), 17, 6);
fn t19(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 63, 220), 512), 18, 7);
fn t20(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 80, 15), 512), 19, 8);
fn t21(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 83, 22), 512), 20, 8);

// Group B: Geometry, AGs, Flags, Bit-31 Overflow (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 48, 0), 512), 21, 9);
fn t23(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 48, 0), 51, 128), 512), 22, 9);
fn t24(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 52, 8192), 512), 23, 0);
fn t25(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 52, 8193), 512), 24, 10);
fn t26(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 52, 1), 55, 128), 512), 25, 10);
fn t27(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 56, 2048), 512), 26, 11);
fn t28(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 56, 0), 512), 27, 11);
fn t29(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 56, 4096), 59, 128), 512), 28, 11);
fn t30(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 72, 0), 512), 29, 12);
fn t31(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 72, 1), 512), 30, 0);
fn t32(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 72, 1), 75, 128), 512), 31, 12);
fn t33(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 64, 0), 512), 32, 13);
fn t34(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 64, 1), 67, 128), 512), 33, 13);
fn t35(s:ints) -> ints = expect_err(parse_bfs(std_bfs_sb(s), 512), 34, 0);
fn t36(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_bfs_sb(s), 76, 84), 77, 82), 78, 73), 79, 68) in
  expect_err(parse_bfs(s1, 512), 35, 0);
fn t37(s:ints) -> ints = expect_err(parse_bfs(w_le32(std_bfs_sb(s), 76, 0), 512), 36, 14);
fn t38(s:ints) -> ints = expect_err(parse_bfs(bset(std_bfs_sb(s), 76, 77), 512), 37, 14);
fn t39(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 76, 0), 79, 128), 512), 38, 14);
fn t40(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 40, 4096), 43, 128), 512), 39, 5);
fn t41(s:ints) -> ints =
  expect_err(parse_bfs(bset(w_le32(std_bfs_sb(s), 44, 12), 47, 128), 512), 40, 6);
fn t42(s:ints) -> ints =
  let s1 = bset(iterate(fill_b_step, 31, std_bfs_sb(s)), 31, 0) in
  expect_err(parse_bfs(s1, 512), 41, 0);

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
  ints_set(s3, 16006, 1111905073);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
