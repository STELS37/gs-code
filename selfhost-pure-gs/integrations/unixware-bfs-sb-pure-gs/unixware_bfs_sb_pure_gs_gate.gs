// Standalone Pure-GS Zero-Libc SCO UnixWare Boot Filesystem (BFS) SuperBlock Guard Gate
//
// UnixWare BFS SuperBlock framing (512-byte sector, Little-Endian):
//   0x000..0x003 (4B): s_magic == 0x1BADFACE (LE: 0xCE, 0xFA, 0xAD, 0x1B)
//   0x004..0x007 (4B): s_start (>= 512, % 512 == 0, < s_end, bit-31 == 0)
//   0x008..0x00B (4B): s_end ((s_end & 511) == 511, > s_start, bit-31 == 0)
//   0x00C..0x00F (4B): s_from (compaction start, bit-31 == 0)
//   0x010..0x013 (4B): s_to (compaction end, bit-31 == 0)
//   0x014..0x017 (4B): s_bfrom (backup start, bit-31 == 0)
//   0x018..0x01B (4B): s_bto (backup end, bit-31 == 0)
//   0x01C..0x021 (6B): s_fsname[6] (printable ASCII 0x20..0x7E or NUL padding)
//   0x022..0x027 (6B): s_volume[6] (printable ASCII 0x20..0x7E or NUL padding)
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
//   s[16006] = magic (1430669057 = 0x55474201) -> actually 0x55424653 "UBFS" = 1430406739
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..7], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_START,
//               4=BAD_END, 5=BAD_FROM_TO, 6=BAD_BFROM_BTO,
//               7=BAD_FSNAME, 8=BAD_VOLUME)
//   s[2] = fsname_seen_nul, s[3] = fsname_bad
//   s[4] = volume_seen_nul, s[5] = volume_bad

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

fn match4(s:ints, off:int, e0:int, e1:int, e2:int, e3:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  (b0 == e0 && b1 == e1 && b2 == e2 && b3 == e3) ? 1 : 0;

fn fsname_step(s:ints, i:int) -> ints =
  let seen = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let b = ints_get(s, 64 + 28 + i, 0) in
  let is_nul = b == 0 ? 1 : 0 in
  let is_pr = (b >= 32 && b <= 126) ? 1 : 0 in
  let n_seen = (seen == 1 || is_nul == 1) ? 1 : 0 in
  let n_bad = ((seen == 1 && is_nul == 0) || (seen == 0 && is_nul == 0 && is_pr == 0)) ? 1 : bad in
  ints_set(ints_set(s, 2, n_seen), 3, n_bad);

fn volume_step(s:ints, i:int) -> ints =
  let seen = ints_get(s, 4, 0) in
  let bad = ints_get(s, 5, 0) in
  let b = ints_get(s, 64 + 34 + i, 0) in
  let is_nul = b == 0 ? 1 : 0 in
  let is_pr = (b >= 32 && b <= 126) ? 1 : 0 in
  let n_seen = (seen == 1 || is_nul == 1) ? 1 : 0 in
  let n_bad = ((seen == 1 && is_nul == 0) || (seen == 0 && is_nul == 0 && is_pr == 0)) ? 1 : bad in
  ints_set(ints_set(s, 4, n_seen), 5, n_bad);

fn check_labels(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, 0), 4, 0), 5, 0) in
  iterate(volume_step, 6, iterate(fsname_step, 6, s1));

fn range_ok(a:int, b:int, a_hi:int, b_hi:int, st:int, en:int) -> int =
  (a_hi == 1 || b_hi == 1) ? 0 :
  (a == 0 && b == 0) ? 1 :
  (a >= st && b <= en && a <= b) ? 1 : 0;

fn validate_fields(s:ints) -> ints =
  let m_ok = match4(s, 0, 206, 250, 173, 27) in       // 0x1BADFACE
  let st_hi = le32_hi_bit(s, 4) in
  let st = rd_le32_pos(s, 4) in
  let en_hi = le32_hi_bit(s, 8) in
  let en = rd_le32_pos(s, 8) in
  let fr_hi = le32_hi_bit(s, 12) in
  let fr = rd_le32_pos(s, 12) in
  let to_hi = le32_hi_bit(s, 16) in
  let to = rd_le32_pos(s, 16) in
  let bf_hi = le32_hi_bit(s, 20) in
  let bf = rd_le32_pos(s, 20) in
  let bt_hi = le32_hi_bit(s, 24) in
  let bt = rd_le32_pos(s, 24) in
  let fn_bad = ints_get(s, 3, 0) in
  let vol_bad = ints_get(s, 5, 0) in
  let err =
    m_ok == 0 ? 2 :
    (st_hi == 1 || st < 512 || (st & 511) != 0) ? 3 :
    (en_hi == 1 || en <= st || (en & 511) != 511) ? 4 :
    range_ok(fr, to, fr_hi, to_hi, st, en) == 0 ? 5 :
    range_ok(bf, bt, bf_hi, bt_hi, st, en) == 0 ? 6 :
    fn_bad == 1 ? 7 :
    vol_bad == 1 ? 8 : 0 in
  ints_set(s, 1, err);

fn parse_ubfs(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  buf_len < 512 ? fail_with(s1, 1) : validate_fields(check_labels(s1));

fn std_ubfs_sb(s:ints) -> ints =
  let s1 = clear_buf(s) in
  // s_magic = 0x1BADFACE (LE: 0xCE, 0xFA, 0xAD, 0x1B)
  let s2 = bset(bset(bset(bset(s1, 0, 206), 1, 250), 2, 173), 3, 27) in
  let s3 = w_le32(s2, 4, 512) in        // s_start = 512
  let s4 = w_le32(s3, 8, 65535) in      // s_end = 65535
  // s_fsname = "BOOT"
  let s5 = bset(bset(bset(bset(s4, 28, 66), 29, 79), 30, 79), 31, 84) in
  // s_volume = "SYS1"
  bset(bset(bset(bset(s5, 34, 83), 35, 89), 36, 83), 37, 49);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, s_start/s_end Alignment & Bounds (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_ubfs(std_ubfs_sb(s), 512), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_ubfs(std_ubfs_sb(s), 0), 1, 1);
fn t03(s:ints) -> ints = expect_err(parse_ubfs(std_ubfs_sb(s), 511), 2, 1);
fn t04(s:ints) -> ints = expect_err(parse_ubfs(std_ubfs_sb(s), 1024), 3, 0);
fn t05(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 0, 207), 512), 4, 2);
fn t06(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 1, 251), 512), 5, 2);
fn t07(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 2, 174), 512), 6, 2);
fn t08(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 3, 28), 512), 7, 2);
fn t09(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_ubfs_sb(s), 0, 27), 1, 173), 2, 250), 3, 206) in
  expect_err(parse_ubfs(s1, 512), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 4, 0), 512), 9, 3);
fn t11(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 4, 256), 512), 10, 3);
fn t12(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 4, 513), 512), 11, 3);
fn t13(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 4, 1024), 512), 12, 0);
fn t14(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 4, 512), 7, 128), 512), 13, 3);
fn t15(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 8, 511), 512), 14, 4);
fn t16(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 8, 1024), 512), 15, 4);
fn t17(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 8, 1023), 512), 16, 0);
fn t18(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 8, 1023), 11, 128), 512), 17, 4);
fn t19(s:ints) -> ints = expect_err(parse_ubfs(std_ubfs_sb(s), 512), 18, 0);
fn t20(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 12, 512), 16, 65535), 512), 19, 0);
fn t21(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 12, 1024), 16, 1024), 512), 20, 0);

// Group B: Compaction, Backup, Labels, Bit-31 Overflow (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 16, 1024), 512), 21, 5);
fn t23(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 12, 1024), 512), 22, 5);
fn t24(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 12, 256), 16, 1024), 512), 23, 5);
fn t25(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 12, 512), 16, 65536), 512), 24, 5);
fn t26(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 12, 2048), 16, 1024), 512), 25, 5);
fn t27(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 12, 512), 15, 128), 512), 26, 5);
fn t28(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 16, 1024), 19, 128), 512), 27, 5);
fn t29(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 20, 512), 24, 4096), 512), 28, 0);
fn t30(s:ints) -> ints = expect_err(parse_ubfs(w_le32(std_ubfs_sb(s), 24, 1024), 512), 29, 6);
fn t31(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 20, 256), 24, 1024), 512), 30, 6);
fn t32(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 20, 512), 24, 65536), 512), 31, 6);
fn t33(s:ints) -> ints =
  expect_err(parse_ubfs(w_le32(w_le32(std_ubfs_sb(s), 20, 4096), 24, 1024), 512), 32, 6);
fn t34(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 20, 512), 23, 128), 512), 33, 6);
fn t35(s:ints) -> ints =
  expect_err(parse_ubfs(bset(w_le32(std_ubfs_sb(s), 24, 1024), 27, 128), 512), 34, 6);
fn t36(s:ints) -> ints =
  let s1 = bset(bset(std_ubfs_sb(s), 32, 70), 33, 83) in // "BOOTFS"
  expect_err(parse_ubfs(s1, 512), 35, 0);
fn t37(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_ubfs_sb(s), 28, 0), 29, 0), 30, 0), 31, 0) in
  expect_err(parse_ubfs(s1, 512), 36, 0);
fn t38(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 29, 7), 512), 37, 7);
fn t39(s:ints) -> ints =
  let s1 = bset(bset(std_ubfs_sb(s), 30, 0), 31, 84) in
  expect_err(parse_ubfs(s1, 512), 38, 7);
fn t40(s:ints) -> ints =
  let s1 = bset(bset(std_ubfs_sb(s), 38, 48), 39, 49) in // "SYS101"
  expect_err(parse_ubfs(s1, 512), 39, 0);
fn t41(s:ints) -> ints = expect_err(parse_ubfs(bset(std_ubfs_sb(s), 35, 128), 512), 40, 8);
fn t42(s:ints) -> ints =
  let s1 = bset(bset(std_ubfs_sb(s), 36, 0), 37, 49) in
  expect_err(parse_ubfs(s1, 512), 41, 8);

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
  ints_set(s3, 16006, 1430406739);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
