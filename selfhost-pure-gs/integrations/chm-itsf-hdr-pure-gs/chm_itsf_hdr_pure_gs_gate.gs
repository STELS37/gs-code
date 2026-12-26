// Microsoft Compiled HTML Help (.chm) ITSF/ITSP Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32/64-bit via u16 limbs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input CHM wire bytes (little-endian)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=version, 1026=hdr_len, 1027=s0_off, 1028=s0_len,
//     1029=s1_off, 1030=s1_len, 1031=itsp_ver, 1032=itsp_hdr_len,
//     1033=dir_chunk_size, 1034=root_idx, 1035=num_chunks, 1036=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x49545346)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;
fn u64_hi32_nz(s:ints, o:int) -> int =
  (rlo16(s, o + 4) != 0 || rhi16(s, o + 4) != 0) ? 1 : 0;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);
fn wu64_lo(s:ints, i:int, hi:int, lo:int) -> ints =
  wu32_lh(wu32_lh(s, i, hi, lo), i + 4, 0, 0);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_is_zero(h:int, l:int) -> int = (h == 0 && l == 0) ? 1 : 0;
fn u32_eq(ah:int, al:int, bh:int, bl:int) -> int = (ah == bh && al == bl) ? 1 : 0;
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;
fn u32_pos_i32(h:int, l:int) -> int =
  (h < 32768 && (h != 0 || l != 0)) ? 1 : 0;

fn chunk_sz_ok(h:int, l:int) -> int =
  (h == 0 && (l == 1024 || l == 2048 || l == 4096 || l == 8192)) ? 1 : 0;

// ---------------------------------------------------------------------------
// CHM ITSF / ITSP Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 96 B)
//   2  = invalid "ITSF" magic
//   3  = invalid version (expected 2 or 3)
//   4  = invalid total_hdr_len (expected 84 for v2, 96 for v3)
//   5  = invalid section offset/length (high32!=0, bit-31, len==0, or < hdr_len)
//   6  = section overflows buf_len
//   7  = section0 and section1 overlap
//   8  = section1_len < 84 or invalid "ITSP" signature at section1_offset
//   9  = invalid itsp_version (!= 1) or itsp_hdr_len (!= 84)
//   10 = invalid dir_chunk_size (not in {1024, 2048, 4096, 8192})
//   11 = invalid num_dir_chunks (== 0 or bit-31)
//   12 = invalid root_chunk_idx (>= num_dir_chunks)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_itsp_geom(s:ints, p:int) -> ints =
  let csz = rlo16(s, p + 16) in
  let rt  = rlo16(s, p + 28) in
  let nc  = rlo16(s, p + 44) in
  let s1 = w(w(w(s, 1033, csz), 1034, rt), 1035, nc) in
  chunk_sz_ok(rhi16(s1, p + 16), csz) == 0 ? __l_fail(s1, 10) :
  u32_pos_i32(rhi16(s1, p + 44), nc) == 0 ? __l_fail(s1, 11) :
  u32_lt(rhi16(s1, p + 28), rt, rhi16(s1, p + 44), nc) == 0 ? __l_fail(s1, 12) :
  w(s1, 1024, 0);

fn __l_check_itsp(s:ints, p:int, s1_len:int) -> ints =
  s1_len < 84 ? __l_fail(s, 8) :
  (u8(s, p) != 73 || u8(s, p + 1) != 84 || u8(s, p + 2) != 83 || u8(s, p + 3) != 80)
    ? __l_fail(s, 8) :
  let s1 = w(w(s, 1031, rlo16(s, p + 4)), 1032, rlo16(s, p + 8)) in
  (u32_eq(rhi16(s1, p + 4), rlo16(s1, p + 4), 0, 1) == 0 ||
   u32_eq(rhi16(s1, p + 8), rlo16(s1, p + 8), 0, 84) == 0)
    ? __l_fail(s1, 9) :
  __l_check_itsp_geom(s1, p);

fn __l_check_sec_bounds(s:ints, in_len:int, s0ol:int, s0ll:int, s1ol:int, s1ll:int) -> ints =
  (s0ol > in_len || s0ll > in_len - s0ol || s1ol > in_len || s1ll > in_len - s1ol)
    ? __l_fail(s, 6) :
  ((s0ol + s0ll) <= s1ol || (s1ol + s1ll) <= s0ol)
    ? __l_check_itsp(s, s1ol, s1ll)
    : __l_fail(s, 7);

fn __l_check_sec_hi(s:ints, in_len:int, hdr_len:int) -> ints =
  let bad_hi = u64_hi32_nz(s, 56) | u64_hi32_nz(s, 64) | u64_hi32_nz(s, 72) | u64_hi32_nz(s, 80) in
  let s0ol = rlo16(s, 56) in
  let s0ll = rlo16(s, 64) in
  let s1ol = rlo16(s, 72) in
  let s1ll = rlo16(s, 80) in
  let s1 = w(w(w(w(s, 1027, s0ol), 1028, s0ll), 1029, s1ol), 1030, s1ll) in
  (bad_hi != 0 || rhi16(s1, 56) != 0 || rhi16(s1, 72) != 0 ||
   rhi16(s1, 64) >= 32768 || rhi16(s1, 80) >= 32768 ||
   (rhi16(s1, 64) == 0 && s0ll == 0) || (rhi16(s1, 80) == 0 && s1ll == 0) ||
   s0ol < hdr_len || s1ol < hdr_len)
    ? __l_fail(s1, 5) :
  (rhi16(s1, 64) != 0 || rhi16(s1, 80) != 0)
    ? __l_fail(s1, 6)
    : __l_check_sec_bounds(s1, in_len, s0ol, s0ll, s1ol, s1ll);

fn __l_check_sections(s:ints, in_len:int, hdr_len:int) -> ints =
  __l_check_sec_hi(s, in_len, hdr_len);

fn __l_check_hdr(s:ints, in_len:int) -> ints =
  let vh = rhi16(s, 4) in let vl = rlo16(s, 4) in
  let hlh = rhi16(s, 8) in let hll = rlo16(s, 8) in
  let s1 = w(w(s, 1025, vl), 1026, hll) in
  (vh != 0 || (vl != 2 && vl != 3)) ? __l_fail(s1, 3) :
  let want_hl = vl == 2 ? 84 : 96 in
  u32_eq(hlh, hll, 0, want_hl) == 0 ? __l_fail(s1, 4) :
  __l_check_sections(s1, in_len, want_hl);

fn parse_chm(s:ints, in_len:int) -> ints =
  let s1 = w(w(s, 1036, in_len), 1024, 0) in
  in_len < 96 ? __l_fail(s1, 1) :
  (u8(s1, 0) == 73 && u8(s1, 1) == 84 && u8(s1, 2) == 83 && u8(s1, 3) == 70)
    ? __l_check_hdr(s1, in_len)
    : __l_fail(s1, 2);

// ---------------------------------------------------------------------------
// Synthetic CHM ITSF + ITSP builder
// ---------------------------------------------------------------------------
fn put_itsf(s:ints, ver:int, hlen:int, s0o:int, s0l:int, s1o:int, s1l:int) -> ints =
  let s0 = zero_range(s, 0, 512) in
  let s1 = wb4(s0, 0, 73, 84, 83, 70) in // "ITSF"
  let s2 = wu32_lh(s1, 4, 0, ver) in
  let s3 = wu32_lh(s2, 8, 0, hlen) in
  let s4 = wu64_lo(s3, 56, 0, s0o) in
  let s5 = wu64_lo(s4, 64, 0, s0l) in
  let s6 = wu64_lo(s5, 72, 0, s1o) in
  wu64_lo(s6, 80, 0, s1l);

fn put_itsp(s:ints, s1o:int, itsp_ver:int, itsp_hl:int, csz:int, ridx:int, nch:int) -> ints =
  let p = (s1o >= 0 && s1o <= 420) ? s1o : 120 in
  let s8 = wb4(s, p, 73, 84, 83, 80) in // "ITSP"
  let s9 = wu32_lh(s8, p + 4, 0, itsp_ver) in
  let s10 = wu32_lh(s9, p + 8, 0, itsp_hl) in
  let s11 = wu32_lh(s10, p + 16, 0, csz) in
  let s12 = wu32_lh(s11, p + 28, 0, ridx) in
  wu32_lh(s12, p + 44, 0, nch);

// Standard valid CHM v3: ITSF=96, sec0=[96..120) (len 24), sec1=[120..204) (len 84), total=204
fn put_ok(s:ints) -> ints =
  put_itsp(put_itsf(s, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 4);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard CHM v3 (204 B)
  let s0 = chk_eq(parse_chm(put_ok(s), 204), 0, 1024, 0) in
  // 1: valid CHM v2 (hdr_len=84, sec0=[84..120), sec1=[120..204), len=204)
  let s1 = chk_eq(parse_chm(put_itsp(put_itsf(s0, 2, 84, 84, 36, 120, 84), 120, 1, 84, 4096, 0, 2), 204), 1, 1024, 0) in
  // 2: reject truncated buffer (0 B)
  let s2 = chk_eq(parse_chm(put_ok(s1), 0), 2, 1024, 1) in
  // 3: reject truncated buffer (95 B)
  let s3 = chk_eq(parse_chm(put_ok(s2), 95), 3, 1024, 1) in
  // 4: reject wrong magic "ITSP"
  let s4 = chk_eq(parse_chm(wb4(put_ok(s3), 0, 73, 84, 83, 80), 204), 4, 1024, 2) in
  // 5: reject zero magic
  let s5 = chk_eq(parse_chm(wb4(put_ok(s4), 0, 0, 0, 0, 0), 204), 5, 1024, 2) in
  // 6: reject version == 1
  let s6 = chk_eq(parse_chm(put_itsp(put_itsf(s5, 1, 84, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 6, 1024, 3) in
  // 7: reject version == 4
  let s7 = chk_eq(parse_chm(put_itsp(put_itsf(s6, 4, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 7, 1024, 3) in
  // 8: reject v2 with hdr_len == 96
  let s8 = chk_eq(parse_chm(put_itsp(put_itsf(s7, 2, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 8, 1024, 4) in
  // 9: reject v3 with hdr_len == 84
  let s9 = chk_eq(parse_chm(put_itsp(put_itsf(s8, 3, 84, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 9, 1024, 4) in
  // 10: reject section0 high32 non-zero
  chk_eq(parse_chm(wu32_lh(put_ok(s9), 60, 0, 1), 204), 10, 1024, 5);

fn run_h1(s:ints) -> ints =
  // 11: reject section1_len high32 non-zero
  let s11 = chk_eq(parse_chm(wu32_lh(put_ok(s), 84, 0, 1), 204), 11, 1024, 5) in
  // 12: reject section0_len bit 31 set
  let s12 = chk_eq(parse_chm(wu32_lh(put_ok(s11), 64, 32768, 24), 204), 12, 1024, 5) in
  // 13: reject section0_len == 0
  let s13 = chk_eq(parse_chm(put_itsp(put_itsf(s12, 3, 96, 96, 0, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 13, 1024, 5) in
  // 14: reject section1_len == 0
  let s14 = chk_eq(parse_chm(put_itsp(put_itsf(s13, 3, 96, 96, 24, 120, 0), 120, 1, 84, 4096, 0, 4), 204), 14, 1024, 5) in
  // 15: reject section0_offset < total_hdr_len (overlaps ITSF header)
  let s15 = chk_eq(parse_chm(put_itsp(put_itsf(s14, 3, 96, 92, 24, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 15, 1024, 5) in
  // 16: reject section0 overflowing buf_len
  let s16 = chk_eq(parse_chm(put_itsp(put_itsf(s15, 3, 96, 96, 120, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 16, 1024, 6) in
  // 17: reject section1 overflowing buf_len (buf_len=203 vs end=204)
  let s17 = chk_eq(parse_chm(put_ok(s16), 203), 17, 1024, 6) in
  // 18: reject overlapping section0 and section1
  let s18 = chk_eq(parse_chm(put_itsp(put_itsf(s17, 3, 96, 96, 30, 120, 84), 120, 1, 84, 4096, 0, 4), 204), 18, 1024, 7) in
  // 19: accept section1 placed BEFORE section0 (non-overlapping)
  let s19 = chk_eq(parse_chm(put_itsp(put_itsf(s18, 3, 96, 180, 24, 96, 84), 96, 1, 84, 4096, 0, 4), 204), 19, 1024, 0) in
  // 20: reject section1_len < 84 (83)
  chk_eq(parse_chm(put_itsp(put_itsf(s19, 3, 96, 96, 24, 120, 83), 120, 1, 84, 4096, 0, 4), 204), 20, 1024, 8);

fn run_s0(s:ints) -> ints =
  // 21: reject wrong ITSP magic
  let s21 = chk_eq(parse_chm(wb4(put_ok(s), 120, 88, 88, 88, 88), 204), 21, 1024, 8) in
  // 22: reject itsp_version == 2
  let s22 = chk_eq(parse_chm(put_itsp(put_itsf(s21, 3, 96, 96, 24, 120, 84), 120, 2, 84, 4096, 0, 4), 204), 22, 1024, 9) in
  // 23: reject itsp_hdr_len == 80
  let s23 = chk_eq(parse_chm(put_itsp(put_itsf(s22, 3, 96, 96, 24, 120, 84), 120, 1, 80, 4096, 0, 4), 204), 23, 1024, 9) in
  // 24: reject itsp_hdr_len == 88
  let s24 = chk_eq(parse_chm(put_itsp(put_itsf(s23, 3, 96, 96, 24, 120, 84), 120, 1, 88, 4096, 0, 4), 204), 24, 1024, 9) in
  // 25: accept dir_chunk_size == 1024
  let s25 = chk_eq(parse_chm(put_itsp(put_itsf(s24, 3, 96, 96, 24, 120, 84), 120, 1, 84, 1024, 0, 4), 204), 25, 1024, 0) in
  // 26: accept dir_chunk_size == 2048
  let s26 = chk_eq(parse_chm(put_itsp(put_itsf(s25, 3, 96, 96, 24, 120, 84), 120, 1, 84, 2048, 0, 4), 204), 26, 1024, 0) in
  // 27: accept dir_chunk_size == 8192
  let s27 = chk_eq(parse_chm(put_itsp(put_itsf(s26, 3, 96, 96, 24, 120, 84), 120, 1, 84, 8192, 0, 4), 204), 27, 1024, 0) in
  // 28: reject dir_chunk_size == 512
  let s28 = chk_eq(parse_chm(put_itsp(put_itsf(s27, 3, 96, 96, 24, 120, 84), 120, 1, 84, 512, 0, 4), 204), 28, 1024, 10) in
  // 29: reject dir_chunk_size == 3072 (not power of 2)
  let s29 = chk_eq(parse_chm(put_itsp(put_itsf(s28, 3, 96, 96, 24, 120, 84), 120, 1, 84, 3072, 0, 4), 204), 29, 1024, 10) in
  // 30: reject dir_chunk_size == 16384
  chk_eq(parse_chm(put_itsp(put_itsf(s29, 3, 96, 96, 24, 120, 84), 120, 1, 84, 16384, 0, 4), 204), 30, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 31: reject num_dir_chunks == 0
  let s31 = chk_eq(parse_chm(put_itsp(put_itsf(s, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 0, 0), 204), 31, 1024, 11) in
  // 32: reject num_dir_chunks bit 31 set
  let s32 = chk_eq(parse_chm(wu32_lh(put_ok(s31), 164, 32768, 4), 204), 32, 1024, 11) in
  // 33: reject root_chunk_idx == num_dir_chunks (4 == 4)
  let s33 = chk_eq(parse_chm(put_itsp(put_itsf(s32, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 4, 4), 204), 33, 1024, 12) in
  // 34: reject root_chunk_idx > num_dir_chunks (9 > 4)
  let s34 = chk_eq(parse_chm(put_itsp(put_itsf(s33, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 9, 4), 204), 34, 1024, 12) in
  // 35: accept root_chunk_idx == num_dir_chunks - 1 (3 < 4)
  let s35 = chk_eq(parse_chm(put_itsp(put_itsf(s34, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 3, 4), 204), 35, 1024, 0) in
  // 36: accept extra trailing bytes after section1 (256 >= 204)
  let s36 = chk_eq(parse_chm(put_ok(s35), 256), 36, 1024, 0) in
  // 37..41: verify parsed fields on valid CHM v3
  let s37 = chk_eq(parse_chm(put_itsp(put_itsf(s36, 3, 96, 96, 24, 120, 84), 120, 1, 84, 4096, 2, 7), 204), 37, 1025, 3) in
  let s38 = chk_eq(s37, 38, 1026, 96) in
  let s39 = chk_eq(s38, 39, 1033, 4096) in
  let s40 = chk_eq(s39, 40, 1034, 2) in
  chk_eq(s40, 41, 1035, 7);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1230263110);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
