// ===========================================================================
// Sun Rasterfile (.ras/.sun) 32-byte Header Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[512..559] : Sun Rasterfile 32-byte BE32 header buffer (1 byte per slot)
//   s[10..147]  : 46 test entries (3 ints each: ok, got, exp)
//   s[0..7]     : summary (1, total, pass_cnt, fail_cnt, det, zero_libc, ok, tag)
//
// Return codes:
//   0  OK
//   1  ERR_TRUNC_HDR (buf_len < 32)
//   2  ERR_BAD_MAGIC (not BE32 0x59A66A95)
//   3  ERR_BAD_WIDTH (1..16384, hi16 == 0)
//   4  ERR_BAD_HEIGHT (1..16384, hi16 == 0)
//   5  ERR_BAD_DEPTH (must be 1, 8, 24, or 32; hi16 == 0)
//   6  ERR_BAD_TYPE (must be 0, 1, 2, or 3; hi16 == 0)
//   7  ERR_BAD_MAPTYPE (must be 0, 1, or 2; hi16 == 0)
//   8  ERR_BAD_MAPLENGTH (0 for maptype 0; 1..768 for 1/2; %3==0 for 1)
//   9  ERR_STRIDE_OVERFLOW (ras_length hi16>=32768 or stride*height overflow)
//   10 ERR_LENGTH_MISMATCH (RT_STANDARD/RT_FORMAT_RGB: ras_length != stride*height)
//   11 ERR_BUF_TRUNC (32 + maplength + ras_length > buf_len)
//   12 ERR_TRAILING_BYTES (32 + maplength + ras_length < buf_len)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b_at(s:ints, off:int) -> int = r(s, 512 + off);
fn u32_hi(s:ints, off:int) -> int = b_at(s, off) * 256 + b_at(s, off + 1);
fn u32_lo(s:ints, off:int) -> int = b_at(s, off + 2) * 256 + b_at(s, off + 3);

fn is_magic_ras(s:ints) -> int =
  (b_at(s, 0) == 89 && b_at(s, 1) == 166 && b_at(s, 2) == 106 && b_at(s, 3) == 149) ? 1 : 0;

fn is_depth_ok(hi:int, lo:int) -> int =
  (hi == 0 && (lo == 1 || lo == 8 || lo == 24 || lo == 32)) ? 1 : 0;

fn is_type_ok(hi:int, lo:int) -> int =
  (hi == 0 && (lo >= 0 && lo <= 3)) ? 1 : 0;

fn is_maptype_ok(hi:int, lo:int) -> int =
  (hi == 0 && (lo >= 0 && lo <= 2)) ? 1 : 0;

fn is_maplen_ok(mtype:int, mhi:int, mlo:int) -> int =
  mhi != 0 ? 0 :
  mtype == 0 ? (mlo == 0 ? 1 : 0) :
  (mlo < 1 || mlo > 768) ? 0 :
  mtype == 1 ? ((mlo % 3) == 0 ? 1 : 0) : 1;

fn check_len_bounds(ras_len:int, mlen:int, buf_len:int) -> int =
  let rem = buf_len - 32 - mlen in
  rem < 0 ? 11 :
  ras_len > rem ? 11 :
  ras_len < rem ? 12 : 0;

fn check_type_len(wd:int, ht:int, dep:int, rtype:int, lhi:int, llo:int, mlen:int, buf_len:int) -> int =
  lhi >= 32768 ? 9 :
  let ras_len = lhi * 65536 + llo in
  let row_bytes = (wd * dep + 7) / 8 in
  let row_stride = row_bytes + (row_bytes % 2) in
  (rtype == 1 || rtype == 3) ?
    (row_stride >= 1073741824 / ht ? 9 :
      (ras_len != row_stride * ht ? 10 : check_len_bounds(ras_len, mlen, buf_len))) :
  check_len_bounds(ras_len, mlen, buf_len);

fn validate_ras(s:ints, buf_len:int) -> int =
  buf_len < 32 ? 1 :
  is_magic_ras(s) == 0 ? 2 :
  let whi = u32_hi(s, 4) in let wlo = u32_lo(s, 4) in
  (whi != 0 || wlo < 1 || wlo > 16384) ? 3 :
  let hhi = u32_hi(s, 8) in let hlo = u32_lo(s, 8) in
  (hhi != 0 || hlo < 1 || hlo > 16384) ? 4 :
  let dhi = u32_hi(s, 12) in let dlo = u32_lo(s, 12) in
  is_depth_ok(dhi, dlo) == 0 ? 5 :
  let thi = u32_hi(s, 20) in let tlo = u32_lo(s, 20) in
  is_type_ok(thi, tlo) == 0 ? 6 :
  let mthi = u32_hi(s, 24) in let mtlo = u32_lo(s, 24) in
  is_maptype_ok(mthi, mtlo) == 0 ? 7 :
  let mlhi = u32_hi(s, 28) in let mllo = u32_lo(s, 28) in
  is_maplen_ok(mtlo, mlhi, mllo) == 0 ? 8 :
  check_type_len(wlo, hlo, dlo, tlo, u32_hi(s, 16), u32_lo(s, 16), mllo, buf_len);

fn wr_be32(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = w(s, 512 + off, (hi / 256) % 256) in
  let s2 = w(s1, 512 + off + 1, hi % 256) in
  let s3 = w(s2, 512 + off + 2, (lo / 256) % 256) in
  w(s3, 512 + off + 3, lo % 256);

fn wr_magic(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, 512, b0) in
  let s2 = w(s1, 513, b1) in
  let s3 = w(s2, 514, b2) in
  w(s3, 515, b3);

fn wr_base(s:ints) -> ints =
  let s1 = wr_magic(s, 89, 166, 106, 149) in
  let s2 = wr_be32(s1, 4, 0, 8) in
  let s3 = wr_be32(s2, 8, 0, 8) in
  let s4 = wr_be32(s3, 12, 0, 24) in
  let s5 = wr_be32(s4, 16, 0, 192) in
  let s6 = wr_be32(s5, 20, 0, 1) in
  let s7 = wr_be32(s6, 24, 0, 0) in
  wr_be32(s7, 28, 0, 0);

fn save_res(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = (got == exp) ? 1 : 0 in
  let bad = (got == exp) ? 0 : 1 in
  let base = 10 + idx * 3 in
  let p0 = r(s, 2) in
  let f0 = r(s, 3) in
  let s1 = w(s, base, ok) in
  let s2 = w(s1, base + 1, got) in
  let s3 = w(s2, base + 2, exp) in
  let s4 = w(s3, 2, p0 + ok) in
  w(s4, 3, f0 + bad);

fn chk_r(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  let got = validate_ras(s, buf_len) in
  save_res(s, idx, got, exp);

// Valid headers: all depths, types, maptypes, odd-width even stride (0..9)
fn run_b1(s:ints) -> ints =
  let s0 = wr_base(s) in
  let s1 = chk_r(s0, 0, 224, 0) in
  let s2 = chk_r(wr_be32(wr_be32(s1, 12, 0, 1), 16, 0, 16), 1, 48, 0) in
  let s3 = chk_r(wr_be32(wr_be32(s2, 12, 0, 8), 16, 0, 64), 2, 96, 0) in
  let s4 = chk_r(wr_be32(wr_be32(s3, 12, 0, 32), 16, 0, 256), 3, 288, 0) in
  let s5 = chk_r(wr_be32(wr_be32(wr_base(s4), 20, 0, 0), 16, 0, 100), 4, 132, 0) in
  let s6 = chk_r(wr_be32(wr_be32(wr_base(s5), 20, 0, 2), 16, 0, 50), 5, 82, 0) in
  let s7 = chk_r(wr_be32(wr_base(s6), 20, 0, 3), 6, 224, 0) in
  let s8 = chk_r(wr_be32(wr_be32(wr_base(s7), 24, 0, 1), 28, 0, 768), 7, 992, 0) in
  let s9 = chk_r(wr_be32(wr_be32(wr_base(s8), 24, 0, 2), 28, 0, 10), 8, 234, 0) in
  chk_r(wr_be32(wr_be32(wr_be32(wr_be32(wr_base(s9), 4, 0, 5), 8, 0, 4), 12, 0, 8), 16, 0, 24), 9, 56, 0);

// Boundary valid, truncation, bad magic (10..17)
fn run_b2(s:ints) -> ints =
  let s0 = wr_be32(wr_be32(wr_be32(wr_be32(wr_base(s), 4, 0, 1), 8, 0, 1), 12, 0, 1), 16, 0, 2) in
  let s1 = chk_r(s0, 10, 34, 0) in
  let s2 = chk_r(wr_be32(wr_be32(wr_be32(wr_be32(wr_base(s1), 4, 0, 16384), 8, 0, 16384), 20, 0, 2), 16, 0, 64), 11, 96, 0) in
  let s3 = chk_r(wr_base(s2), 12, 0, 1) in
  let s4 = chk_r(s3, 13, 16, 1) in
  let s5 = chk_r(s4, 14, 31, 1) in
  let s6 = chk_r(wr_magic(s5, 88, 166, 106, 149), 15, 224, 2) in
  let s7 = chk_r(wr_magic(s6, 89, 166, 106, 148), 16, 224, 2) in
  chk_r(wr_magic(s7, 149, 106, 166, 89), 17, 224, 2);

// Bad width/height/depth (18..27)
fn run_b3(s:ints) -> ints =
  let s1 = chk_r(wr_be32(wr_base(s), 4, 0, 0), 18, 224, 3) in
  let s2 = chk_r(wr_be32(s1, 4, 0, 16385), 19, 224, 3) in
  let s3 = chk_r(wr_be32(s2, 4, 1, 8), 20, 224, 3) in
  let s4 = chk_r(wr_be32(wr_base(s3), 8, 0, 0), 21, 224, 4) in
  let s5 = chk_r(wr_be32(s4, 8, 0, 16385), 22, 224, 4) in
  let s6 = chk_r(wr_be32(s5, 8, 1, 8), 23, 224, 4) in
  let s7 = chk_r(wr_be32(wr_base(s6), 12, 0, 0), 24, 224, 5) in
  let s8 = chk_r(wr_be32(s7, 12, 0, 4), 25, 224, 5) in
  let s9 = chk_r(wr_be32(s8, 12, 0, 16), 26, 224, 5) in
  chk_r(wr_be32(s9, 12, 1, 24), 27, 224, 5);

// Bad type/maptype/maplength (28..38)
fn run_b4(s:ints) -> ints =
  let s1 = chk_r(wr_be32(wr_base(s), 20, 0, 4), 28, 224, 6) in
  let s2 = chk_r(wr_be32(s1, 20, 0, 5), 29, 224, 6) in
  let s3 = chk_r(wr_be32(s2, 20, 1, 1), 30, 224, 6) in
  let s4 = chk_r(wr_be32(wr_base(s3), 24, 0, 3), 31, 224, 7) in
  let s5 = chk_r(wr_be32(s4, 24, 1, 0), 32, 224, 7) in
  let s6 = chk_r(wr_be32(wr_base(s5), 28, 0, 3), 33, 227, 8) in
  let s7 = chk_r(wr_be32(wr_be32(wr_base(s6), 24, 0, 1), 28, 0, 0), 34, 224, 8) in
  let s8 = chk_r(wr_be32(s7, 28, 0, 4), 35, 228, 8) in
  let s9 = chk_r(wr_be32(s8, 28, 0, 771), 36, 995, 8) in
  let s10 = chk_r(wr_be32(wr_be32(wr_base(s9), 24, 0, 2), 28, 0, 0), 37, 224, 8) in
  chk_r(wr_be32(s10, 28, 0, 769), 38, 993, 8);

// Overflow, length mismatch, truncation, trailing bytes (39..45)
fn run_b5(s:ints) -> ints =
  let s1 = chk_r(wr_be32(wr_base(s), 16, 32768, 0), 39, 224, 9) in
  let s2 = chk_r(wr_be32(wr_be32(wr_be32(wr_be32(wr_base(s1), 4, 0, 16384), 8, 0, 16384), 12, 0, 32), 16, 0, 0), 40, 32, 9) in
  let s3 = chk_r(wr_be32(wr_base(s2), 16, 0, 191), 41, 223, 10) in
  let s4 = chk_r(wr_be32(wr_base(s3), 16, 0, 193), 42, 225, 10) in
  let s5 = chk_r(wr_be32(wr_be32(wr_base(s4), 20, 0, 3), 16, 0, 190), 43, 222, 10) in
  let s6 = chk_r(wr_base(s5), 44, 223, 11) in
  chk_r(wr_base(s6), 45, 225, 12);

fn finalize_summary(s:ints, total:int) -> ints =
  let pass = r(s, 2) in
  let fail = r(s, 3) in
  let ok_all = (pass == total && fail == 0) ? 1 : 0 in
  let s0 = w(s, 0, 1) in
  let s1 = w(s0, 1, total) in
  let s2 = w(s1, 4, 1) in
  let s3 = w(s2, 5, 1) in
  let s4 = w(s3, 6, ok_all) in
  w(s4, 7, 1504078485);

fn main(s:ints) -> ints =
  let s1 = run_b1(s) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let s5 = run_b5(s4) in
  finalize_summary(s5, 46);
