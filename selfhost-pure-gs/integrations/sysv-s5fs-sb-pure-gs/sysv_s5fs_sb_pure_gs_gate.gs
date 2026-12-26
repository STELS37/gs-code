// Standalone Pure-GS Zero-Libc AT&T Unix System V s5fs Superblock Guard Gate
//
// s5fs Superblock framing (512-byte sector, Little-Endian):
//   0x000..0x003 (4B): s_magic == 0xFD187E20 (safe bytewise LE: 0x20,0x7E,0x18,0xFD)
//   0x004..0x007 (4B): s_type in {1, 2, 3} (512/1024/2048 B blocks, bit-31 == 0)
//   0x008..0x00B (4B): s_isize (>= 2 && < s_fsize, <= 67108864, bit-31 == 0)
//   0x00C..0x00F (4B): s_fsize (> 0, bit-31 == 0)
//   0x010..0x013 (4B): s_tfree (<= s_fsize, bit-31 == 0)
//   0x014..0x017 (4B): s_tinode (<= (s_isize - 2) * 16, bit-31 == 0)
//   0x018..0x01D (6B): s_fname[6] (printable ASCII 0x20..0x7E or NUL padding)
//   0x01E..0x023 (6B): s_fpack[6] (printable ASCII 0x20..0x7E or NUL padding)
//   0x024..0x027 (4B): s_state allowlist: 0x7C269D38 (clean) or 0x00000001 (active)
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
//   s[16006] = magic (1396000309 = 0x53354635 "S5F5")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..7], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_TYPE,
//               4=BAD_ISIZE, 5=BAD_FSIZE, 6=BAD_TFREE, 7=BAD_TINODE,
//               8=BAD_FNAME, 9=BAD_FPACK, 10=BAD_STATE)
//   s[2] = fname_seen_nul, s[3] = fname_bad
//   s[4] = fpack_seen_nul, s[5] = fpack_bad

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

fn fname_step(s:ints, i:int) -> ints =
  let seen = ints_get(s, 2, 0) in
  let bad = ints_get(s, 3, 0) in
  let b = ints_get(s, 64 + 24 + i, 0) in
  let is_nul = b == 0 ? 1 : 0 in
  let is_pr = (b >= 32 && b <= 126) ? 1 : 0 in
  let n_seen = (seen == 1 || is_nul == 1) ? 1 : 0 in
  let n_bad = ((seen == 1 && is_nul == 0) || (seen == 0 && is_nul == 0 && is_pr == 0)) ? 1 : bad in
  ints_set(ints_set(s, 2, n_seen), 3, n_bad);

fn fpack_step(s:ints, i:int) -> ints =
  let seen = ints_get(s, 4, 0) in
  let bad = ints_get(s, 5, 0) in
  let b = ints_get(s, 64 + 30 + i, 0) in
  let is_nul = b == 0 ? 1 : 0 in
  let is_pr = (b >= 32 && b <= 126) ? 1 : 0 in
  let n_seen = (seen == 1 || is_nul == 1) ? 1 : 0 in
  let n_bad = ((seen == 1 && is_nul == 0) || (seen == 0 && is_nul == 0 && is_pr == 0)) ? 1 : bad in
  ints_set(ints_set(s, 4, n_seen), 5, n_bad);

fn check_labels(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, 0), 4, 0), 5, 0) in
  iterate(fpack_step, 6, iterate(fname_step, 6, s1));

fn validate_fields(s:ints) -> ints =
  let m_ok = match4(s, 0, 32, 126, 24, 253) in        // 0xFD187E20
  let ty_hi = le32_hi_bit(s, 4) in
  let ty = rd_le32_pos(s, 4) in
  let is_hi = le32_hi_bit(s, 8) in
  let isz = rd_le32_pos(s, 8) in
  let fs_hi = le32_hi_bit(s, 12) in
  let fsz = rd_le32_pos(s, 12) in
  let tf_hi = le32_hi_bit(s, 16) in
  let tfr = rd_le32_pos(s, 16) in
  let ti_hi = le32_hi_bit(s, 20) in
  let tin = rd_le32_pos(s, 20) in
  let fn_bad = ints_get(s, 3, 0) in
  let fp_bad = ints_get(s, 5, 0) in
  let st_clean = match4(s, 36, 56, 157, 38, 124) in  // 0x7C269D38
  let st_active = match4(s, 36, 1, 0, 0, 0) in       // 0x00000001
  let st_ok = (st_clean == 1 || st_active == 1) ? 1 : 0 in
  let isz_cap = (is_hi == 0 && isz >= 2 && isz <= 67108864) ? isz : 2 in
  let max_inodes = (isz_cap - 2) * 16 in
  let err =
    m_ok == 0 ? 2 :
    (ty_hi == 1 || ty < 1 || ty > 3) ? 3 :
    (fs_hi == 1 || fsz == 0) ? 5 :
    (is_hi == 1 || isz < 2 || isz > 67108864 || isz >= fsz) ? 4 :
    (tf_hi == 1 || tfr > fsz) ? 6 :
    (ti_hi == 1 || tin > max_inodes) ? 7 :
    fn_bad == 1 ? 8 :
    fp_bad == 1 ? 9 :
    st_ok == 0 ? 10 : 0 in
  ints_set(s, 1, err);

fn parse_s5fs(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  buf_len < 512 ? fail_with(s1, 1) : validate_fields(check_labels(s1));

fn std_s5fs_sb(s:ints) -> ints =
  let s1 = clear_buf(s) in
  // s_magic = 0xFD187E20 (LE: 0x20, 0x7E, 0x18, 0xFD)
  let s2 = bset(bset(bset(bset(s1, 0, 32), 1, 126), 2, 24), 3, 253) in
  let s3 = w_le32(s2, 4, 2) in         // s_type = 2 (1024B)
  let s4 = w_le32(s3, 8, 10) in        // s_isize = 10 -> max_inodes = 128
  let s5 = w_le32(s4, 12, 1000) in     // s_fsize = 1000
  let s6 = w_le32(s5, 16, 400) in      // s_tfree = 400
  let s7 = w_le32(s6, 20, 64) in       // s_tinode = 64
  // s_fname = "ROOT"
  let s8 = bset(bset(bset(bset(s7, 24, 82), 25, 79), 26, 79), 27, 84) in
  // s_fpack = "VOL1"
  let s9 = bset(bset(bset(bset(s8, 30, 86), 31, 79), 32, 76), 33, 49) in
  // s_state = 0x7C269D38 (clean)
  bset(bset(bset(bset(s9, 36, 56), 37, 157), 38, 38), 39, 124);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, Type, s_isize/s_fsize (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 4, 1), 512), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_s5fs(std_s5fs_sb(s), 512), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 4, 3), 512), 2, 0);
fn t04(s:ints) -> ints = expect_err(parse_s5fs(std_s5fs_sb(s), 0), 3, 1);
fn t05(s:ints) -> ints = expect_err(parse_s5fs(std_s5fs_sb(s), 511), 4, 1);
fn t06(s:ints) -> ints = expect_err(parse_s5fs(std_s5fs_sb(s), 1024), 5, 0);
fn t07(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 0, 33), 512), 6, 2);
fn t08(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 1, 125), 512), 7, 2);
fn t09(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 2, 25), 512), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 3, 252), 512), 9, 2);
fn t11(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_s5fs_sb(s), 0, 253), 1, 24), 2, 126), 3, 32) in
  expect_err(parse_s5fs(s1, 512), 10, 2);
fn t12(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 4, 0), 512), 11, 3);
fn t13(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 4, 4), 512), 12, 3);
fn t14(s:ints) -> ints =
  expect_err(parse_s5fs(bset(w_le32(std_s5fs_sb(s), 4, 1), 7, 128), 512), 13, 3);
fn t15(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 8, 0), 512), 14, 4);
fn t16(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 8, 1), 512), 15, 4);
fn t17(s:ints) -> ints =
  expect_err(parse_s5fs(w_le32(w_le32(std_s5fs_sb(s), 8, 2), 20, 0), 512), 16, 0);
fn t18(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 8, 1000), 512), 17, 4);
fn t19(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 8, 1001), 512), 18, 4);
fn t20(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 12, 0), 512), 19, 5);
fn t21(s:ints) -> ints =
  expect_err(parse_s5fs(bset(w_le32(std_s5fs_sb(s), 12, 0), 15, 128), 512), 20, 5);

// Group B: Counters, Labels, State, Bit-31 Overflow (21 checks: idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 16, 1000), 512), 21, 0);
fn t23(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 16, 1001), 512), 22, 6);
fn t24(s:ints) -> ints =
  expect_err(parse_s5fs(bset(w_le32(std_s5fs_sb(s), 16, 1), 19, 128), 512), 23, 6);
fn t25(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 20, 128), 512), 24, 0);
fn t26(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 20, 129), 512), 25, 7);
fn t27(s:ints) -> ints =
  expect_err(parse_s5fs(bset(w_le32(std_s5fs_sb(s), 20, 1), 23, 128), 512), 26, 7);
fn t28(s:ints) -> ints =
  expect_err(parse_s5fs(bset(w_le32(std_s5fs_sb(s), 8, 2), 11, 128), 512), 27, 4);
fn t29(s:ints) -> ints =
  let s1 = bset(bset(std_s5fs_sb(s), 28, 70), 29, 83) in // "ROOTFS"
  expect_err(parse_s5fs(s1, 512), 28, 0);
fn t30(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_s5fs_sb(s), 24, 0), 25, 0), 26, 0), 27, 0) in
  expect_err(parse_s5fs(s1, 512), 29, 0);
fn t31(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 25, 7), 512), 30, 8);
fn t32(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 25, 127), 512), 31, 8);
fn t33(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 25, 128), 512), 32, 8);
fn t34(s:ints) -> ints =
  let s1 = bset(bset(std_s5fs_sb(s), 26, 0), 27, 84) in // non-NUL after NUL
  expect_err(parse_s5fs(s1, 512), 33, 8);
fn t35(s:ints) -> ints =
  let s1 = bset(bset(std_s5fs_sb(s), 34, 48), 35, 50) in // "VOL102"
  expect_err(parse_s5fs(s1, 512), 34, 0);
fn t36(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 31, 10), 512), 35, 9);
fn t37(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 31, 255), 512), 36, 9);
fn t38(s:ints) -> ints =
  let s1 = bset(bset(std_s5fs_sb(s), 32, 0), 33, 49) in // non-NUL after NUL
  expect_err(parse_s5fs(s1, 512), 37, 9);
fn t39(s:ints) -> ints = expect_err(parse_s5fs(std_s5fs_sb(s), 512), 38, 0);
fn t40(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 36, 1), 512), 39, 0);
fn t41(s:ints) -> ints = expect_err(parse_s5fs(w_le32(std_s5fs_sb(s), 36, 0), 512), 40, 10);
fn t42(s:ints) -> ints = expect_err(parse_s5fs(bset(std_s5fs_sb(s), 36, 57), 512), 41, 10);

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
  ints_set(s3, 16006, 1396000309);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
