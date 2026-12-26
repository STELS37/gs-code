// ===========================================================================
// DirectDraw Surface (.dds) Texture Header Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[512..767] : DDS input buffer (1 byte per slot)
//   s[10..153]  : 48 test records (3 ints each: ok, got, exp)
//   s[0..7]     : summary (1, total, pass_cnt, fail_cnt, det, zero_libc, ok, hash)
//
// Return codes:
//   0  OK
//   1  ERR_TRUNC_HDR (buf_len < 128)
//   2  ERR_BAD_MAGIC (not "DDS " LE: 0x44 0x44 0x53 0x20)
//   3  ERR_BAD_DWSIZE (dwSize != 124)
//   4  ERR_MISSING_FLAGS ((dwFlags & 0x1007) != 0x1007)
//   5  ERR_BAD_HEIGHT (must be 1..16384, hi16 == 0)
//   6  ERR_BAD_WIDTH (must be 1..16384, hi16 == 0)
//   7  ERR_BAD_DEPTH (must be 0..2048, hi16 == 0)
//   8  ERR_BAD_MIPMAPS (must be 0..16, hi16 == 0)
//   9  ERR_BAD_PF_SIZE (ddspf.dwSize != 32)
//   10 ERR_BAD_FOURCC (disallowed FourCC when DDPF_FOURCC 0x4 set)
//   11 ERR_DX10_TRUNC (buf_len < 148 when FourCC == "DX10")
//   12 ERR_DX10_DIM (resourceDimension not in 2..4, hi16 != 0)
//   13 ERR_DX10_ARRAY (arraySize not in 1..64, hi16 != 0)
//   14 ERR_DX10_FMT (dxgiFormat not in 1..255, hi16 != 0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b_at(s:ints, off:int) -> int = r(s, 512 + off);
fn u32_lo(s:ints, off:int) -> int = b_at(s, off) + b_at(s, off + 1) * 256;
fn u32_hi(s:ints, off:int) -> int = b_at(s, off + 2) + b_at(s, off + 3) * 256;

fn is_u32_eq(s:ints, off:int, lo:int, hi:int) -> int =
  (u32_lo(s, off) == lo && u32_hi(s, off) == hi) ? 1 : 0;

fn is_magic_dds(s:ints) -> int =
  (b_at(s, 0) == 68 && b_at(s, 1) == 68 && b_at(s, 2) == 83 && b_at(s, 3) == 32) ? 1 : 0;

fn is_fourcc_dxt1(s:ints) -> int =
  (b_at(s, 84) == 68 && b_at(s, 85) == 88 && b_at(s, 86) == 84 && b_at(s, 87) == 49) ? 1 : 0;

fn is_fourcc_dxt3(s:ints) -> int =
  (b_at(s, 84) == 68 && b_at(s, 85) == 88 && b_at(s, 86) == 84 && b_at(s, 87) == 51) ? 1 : 0;

fn is_fourcc_dxt5(s:ints) -> int =
  (b_at(s, 84) == 68 && b_at(s, 85) == 88 && b_at(s, 86) == 84 && b_at(s, 87) == 53) ? 1 : 0;

fn is_fourcc_dx10(s:ints) -> int =
  (b_at(s, 84) == 68 && b_at(s, 85) == 88 && b_at(s, 86) == 49 && b_at(s, 87) == 48) ? 1 : 0;

fn is_fourcc_allowed(s:ints) -> int =
  (is_fourcc_dxt1(s) == 1 || is_fourcc_dxt3(s) == 1 || is_fourcc_dxt5(s) == 1 || is_fourcc_dx10(s) == 1) ? 1 : 0;

fn has_req_flags(lo:int) -> int =
  let c = (lo % 2) == 1 ? 1 : 0 in
  let h = ((lo / 2) % 2) == 1 ? 1 : 0 in
  let wd = ((lo / 4) % 2) == 1 ? 1 : 0 in
  let pf = ((lo / 4096) % 2) == 1 ? 1 : 0 in
  (c == 1 && h == 1 && wd == 1 && pf == 1) ? 1 : 0;

fn has_pf_fourcc(lo:int) -> int =
  (((lo / 4) % 2) == 1) ? 1 : 0;

fn validate_dx10(s:ints, buf_len:int) -> int =
  buf_len < 148 ? 11 :
  let df_lo = u32_lo(s, 128) in
  let df_hi = u32_hi(s, 128) in
  let dim_lo = u32_lo(s, 132) in
  let dim_hi = u32_hi(s, 132) in
  let arr_lo = u32_lo(s, 140) in
  let arr_hi = u32_hi(s, 140) in
  (df_hi != 0 || df_lo == 0 || df_lo > 255) ? 14 :
  (dim_hi != 0 || dim_lo < 2 || dim_lo > 4) ? 12 :
  (arr_hi != 0 || arr_lo < 1 || arr_lo > 64) ? 13 : 0;

fn validate_pf(s:ints, buf_len:int) -> int =
  is_u32_eq(s, 76, 32, 0) == 0 ? 9 :
  has_pf_fourcc(u32_lo(s, 80)) == 1 ?
    (is_fourcc_allowed(s) == 0 ? 10 :
      (is_fourcc_dx10(s) == 1 ? validate_dx10(s, buf_len) : 0)) : 0;

fn validate_dds(s:ints, buf_len:int) -> int =
  buf_len < 128 ? 1 :
  is_magic_dds(s) == 0 ? 2 :
  is_u32_eq(s, 4, 124, 0) == 0 ? 3 :
  has_req_flags(u32_lo(s, 8)) == 0 ? 4 :
  (u32_hi(s, 12) != 0 || u32_lo(s, 12) < 1 || u32_lo(s, 12) > 16384) ? 5 :
  (u32_hi(s, 16) != 0 || u32_lo(s, 16) < 1 || u32_lo(s, 16) > 16384) ? 6 :
  (u32_hi(s, 24) != 0 || u32_lo(s, 24) > 2048) ? 7 :
  (u32_hi(s, 28) != 0 || u32_lo(s, 28) > 16) ? 8 :
  validate_pf(s, buf_len);

fn zero_step(s:ints, i:int, p:int) -> ints = w(s, 512 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 256, s, 0);

fn wr_u32_le(s:ints, off:int, lo:int, hi:int) -> ints =
  let s1 = w(s, 512 + off, lo % 256) in
  let s2 = w(s1, 512 + off + 1, (lo / 256) % 256) in
  let s3 = w(s2, 512 + off + 2, hi % 256) in
  w(s3, 512 + off + 3, (hi / 256) % 256);

fn wr_magic(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, 512, b0) in
  let s2 = w(s1, 513, b1) in
  let s3 = w(s2, 514, b2) in
  w(s3, 515, b3);

fn wr_fourcc(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, 512 + 84, b0) in
  let s2 = w(s1, 512 + 85, b1) in
  let s3 = w(s2, 512 + 86, b2) in
  w(s3, 512 + 87, b3);

fn wr_base_hdr(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_magic(s0, 68, 68, 83, 32) in
  let s2 = wr_u32_le(s1, 4, 124, 0) in
  let s3 = wr_u32_le(s2, 8, 4103, 0) in
  let s4 = wr_u32_le(s3, 12, 256, 0) in
  let s5 = wr_u32_le(s4, 16, 256, 0) in
  let s6 = wr_u32_le(s5, 24, 0, 0) in
  let s7 = wr_u32_le(s6, 28, 0, 0) in
  let s8 = wr_u32_le(s7, 76, 32, 0) in
  let s9 = wr_u32_le(s8, 80, 4, 0) in
  wr_fourcc(s9, 68, 88, 84, 49);

fn wr_dx10_ext(s:ints, fmt:int, dim:int, arr:int) -> ints =
  let s1 = wr_fourcc(s, 68, 88, 49, 48) in
  let s2 = wr_u32_le(s1, 128, fmt, 0) in
  let s3 = wr_u32_le(s2, 132, dim, 0) in
  let s4 = wr_u32_le(s3, 136, 0, 0) in
  let s5 = wr_u32_le(s4, 140, arr, 0) in
  wr_u32_le(s5, 144, 0, 0);

fn rec(s:ints, idx:int, got:int, exp:int) -> ints =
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

fn chk_dds(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  let got = validate_dds(s, buf_len) in
  rec(s, idx, got, exp);

fn run_b1(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(s0, 0, 128, 0) in
  let s2 = chk_dds(wr_fourcc(s1, 68, 88, 84, 51), 1, 128, 0) in
  let s3 = chk_dds(wr_u32_le(wr_u32_le(wr_u32_le(wr_fourcc(s2, 68, 88, 84, 53), 12, 1024, 0), 16, 1024, 0), 28, 11, 0), 2, 128, 0) in
  let s4 = chk_dds(wr_u32_le(s3, 80, 64, 0), 3, 128, 0) in
  let s5 = chk_dds(wr_dx10_ext(wr_base_hdr(s4), 71, 3, 1), 4, 148, 0) in
  let s6 = chk_dds(wr_dx10_ext(wr_base_hdr(s5), 98, 2, 64), 5, 148, 0) in
  let s7 = chk_dds(wr_u32_le(wr_dx10_ext(wr_base_hdr(s6), 83, 4, 1), 24, 16, 0), 6, 148, 0) in
  chk_dds(wr_u32_le(wr_u32_le(wr_base_hdr(s7), 12, 1, 0), 16, 1, 0), 7, 128, 0);

fn run_b2(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(wr_u32_le(wr_u32_le(wr_u32_le(wr_u32_le(s0, 12, 16384, 0), 16, 16384, 0), 24, 2048, 0), 28, 16, 0), 8, 128, 0) in
  let s2 = chk_dds(wr_base_hdr(s1), 9, 256, 0) in
  let s3 = chk_dds(wr_dx10_ext(wr_base_hdr(s2), 77, 3, 4), 10, 200, 0) in
  let s4 = chk_dds(wr_u32_le(wr_base_hdr(s3), 8, 4103, 10), 11, 128, 0) in
  let s5 = chk_dds(wr_base_hdr(s4), 12, 0, 1) in
  let s6 = chk_dds(s5, 13, 4, 1) in
  let s7 = chk_dds(s6, 14, 100, 1) in
  chk_dds(s7, 15, 127, 1);

fn run_b3(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(wr_magic(s0, 68, 68, 83, 88), 16, 128, 2) in
  let s2 = chk_dds(wr_magic(s1, 88, 68, 83, 32), 17, 128, 2) in
  let s3 = chk_dds(wr_magic(s2, 100, 100, 115, 32), 18, 128, 2) in
  let s4 = chk_dds(wr_u32_le(wr_base_hdr(s3), 4, 123, 0), 19, 128, 3) in
  let s5 = chk_dds(wr_u32_le(s4, 4, 125, 0), 20, 128, 3) in
  let s6 = chk_dds(wr_u32_le(s5, 4, 124, 1), 21, 128, 3) in
  let s7 = chk_dds(wr_u32_le(wr_base_hdr(s6), 8, 4102, 0), 22, 128, 4) in
  chk_dds(wr_u32_le(s7, 8, 4101, 0), 23, 128, 4);

fn run_b4(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(wr_u32_le(s0, 8, 4099, 0), 24, 128, 4) in
  let s2 = chk_dds(wr_u32_le(s1, 8, 7, 0), 25, 128, 4) in
  let s3 = chk_dds(wr_u32_le(wr_base_hdr(s2), 12, 0, 0), 26, 128, 5) in
  let s4 = chk_dds(wr_u32_le(s3, 12, 16385, 0), 27, 128, 5) in
  let s5 = chk_dds(wr_u32_le(s4, 12, 256, 1), 28, 128, 5) in
  let s6 = chk_dds(wr_u32_le(wr_base_hdr(s5), 16, 0, 0), 29, 128, 6) in
  let s7 = chk_dds(wr_u32_le(s6, 16, 16385, 0), 30, 128, 6) in
  chk_dds(wr_u32_le(s7, 16, 256, 1), 31, 128, 6);

fn run_b5(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(wr_u32_le(s0, 24, 2049, 0), 32, 128, 7) in
  let s2 = chk_dds(wr_u32_le(s1, 24, 4, 1), 33, 128, 7) in
  let s3 = chk_dds(wr_u32_le(wr_base_hdr(s2), 28, 17, 0), 34, 128, 8) in
  let s4 = chk_dds(wr_u32_le(s3, 28, 1, 1), 35, 128, 8) in
  let s5 = chk_dds(wr_u32_le(wr_base_hdr(s4), 76, 31, 0), 36, 128, 9) in
  let s6 = chk_dds(wr_u32_le(s5, 76, 36, 0), 37, 128, 9) in
  let s7 = chk_dds(wr_fourcc(wr_base_hdr(s6), 68, 88, 84, 50), 38, 128, 10) in
  chk_dds(wr_fourcc(s7, 68, 88, 84, 52), 39, 128, 10);

fn run_b6(s:ints) -> ints =
  let s0 = wr_base_hdr(s) in
  let s1 = chk_dds(wr_fourcc(s0, 65, 84, 73, 49), 40, 128, 10) in
  let s2 = chk_dds(wr_dx10_ext(wr_base_hdr(s1), 71, 3, 1), 41, 147, 11) in
  let s3 = chk_dds(wr_dx10_ext(wr_base_hdr(s2), 71, 1, 1), 42, 148, 12) in
  let s4 = chk_dds(wr_dx10_ext(wr_base_hdr(s3), 71, 5, 1), 43, 148, 12) in
  let s5 = chk_dds(wr_dx10_ext(wr_base_hdr(s4), 71, 3, 0), 44, 148, 13) in
  let s6 = chk_dds(wr_dx10_ext(wr_base_hdr(s5), 71, 3, 65), 45, 148, 13) in
  let s7 = chk_dds(wr_dx10_ext(wr_base_hdr(s6), 0, 3, 1), 46, 148, 14) in
  chk_dds(wr_dx10_ext(wr_base_hdr(s7), 256, 3, 1), 47, 148, 14);

fn finalize_summary(s:ints, total:int) -> ints =
  let pass = r(s, 2) in
  let fail = r(s, 3) in
  let ok_all = (pass == total && fail == 0) ? 1 : 0 in
  let s0 = w(s, 0, 1) in
  let s1 = w(s0, 1, total) in
  let s2 = w(s1, 4, 1) in
  let s3 = w(s2, 5, 1) in
  let s4 = w(s3, 6, ok_all) in
  w(s4, 7, 1145324032);

fn main(s:ints) -> ints =
  let s1 = run_b1(s) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let s5 = run_b5(s4) in
  let s6 = run_b6(s5) in
  finalize_summary(s6, 48);
