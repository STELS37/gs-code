// Apple macOS .icns Container Header & Typed OSType Chunk-Table Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .icns binary bytes (0..255)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=total_size_lo, 1026=total_size_hi, 1027=chunk_count,
//     1028=cur_pos, 1029=done, 1030=saw_toc, 1031=saw_ic_png,
//     1032=saw_legacy_icon, 1033=saw_mask, 1034=first_chunk_size,
//     1035=last_chunk_size, 1036=in_len, 1037=total_size
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, chunks_ok, abi_ver=1, magic=0x49434E53)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0  = OK
//   1  = truncated header (< 8 B)
//   2  = bad "icns" magic
//   3  = invalid total_size (< 8 or bit-31 overflow)
//   4  = oversized total_size (total_size > buf_len)
//   5  = truncated chunk header (pos + 8 > total_size)
//   6  = trailing leftover bytes (buf_len > total_size)
//   7  = non-printable OSType tag byte (outside 0x20..0x7E)
//   8  = invalid chunk_size (< 8 or bit-31 overflow)
//   9  = chunk overflow (pos + chunk_size > total_size)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbe_hi16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn rbe_lo16(s:ints, o:int) -> int = u8(s, o + 2) * 256 + u8(s, o + 3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_print_ascii(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn ostype_printable(s:ints, p:int) -> int =
  (is_print_ascii(u8(s, p)) == 1 && is_print_ascii(u8(s, p + 1)) == 1 &&
   is_print_ascii(u8(s, p + 2)) == 1 && is_print_ascii(u8(s, p + 3)) == 1) ? 1 : 0;

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, p) == a && u8(s, p + 1) == b && u8(s, p + 2) == c && u8(s, p + 3) == d) ? 1 : 0;

fn is_toc(s:ints, p:int) -> int = eq4(s, p, 84, 79, 67, 32);
fn is_ic_png(s:ints, p:int) -> int =
  (eq4(s, p, 105, 99, 48, 55) == 1 || eq4(s, p, 105, 99, 48, 56) == 1 ||
   eq4(s, p, 105, 99, 48, 57) == 1 || eq4(s, p, 105, 99, 49, 48) == 1) ? 1 : 0;
fn is_legacy_icon(s:ints, p:int) -> int =
  (eq4(s, p, 105, 115, 51, 50) == 1 || eq4(s, p, 105, 108, 51, 50) == 1) ? 1 : 0;
fn is_mask(s:ints, p:int) -> int =
  (eq4(s, p, 115, 56, 109, 107) == 1 || eq4(s, p, 108, 56, 109, 107) == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// Header & flat chunk-table validator
// ---------------------------------------------------------------------------
fn fail_at(s:ints, code:int) -> ints = w(w(s, 1024, code), 1029, 1);

fn mark_tag(s:ints, p:int) -> ints =
  let t = is_toc(s, p) == 1 ? 1 : r(s, 1030) in
  let ip = is_ic_png(s, p) == 1 ? 1 : r(s, 1031) in
  let lg = is_legacy_icon(s, p) == 1 ? 1 : r(s, 1032) in
  let mk = is_mask(s, p) == 1 ? 1 : r(s, 1033) in
  w(w(w(w(s, 1030, t), 1031, ip), 1032, lg), 1033, mk);

fn commit_chunk(s:ints, p:int, csz:int) -> ints =
  let cc = r(s, 1027) in
  let fcs = cc == 0 ? csz : r(s, 1034) in
  let s1 = mark_tag(s, p) in
  w(w(w(w(s1, 1027, cc + 1), 1028, p + csz), 1034, fcs), 1035, csz);

fn check_chunk_sz(s:ints, p:int, tsz:int, chi:int, clo:int) -> ints =
  chi >= 32768 ? fail_at(s, 8) :
  (chi > 0 ? fail_at(s, 9) :
   (clo < 8 ? fail_at(s, 8) :
    (clo > tsz - p ? fail_at(s, 9) :
     commit_chunk(s, p, clo))));

fn parse_chunk_at(s:ints, p:int, tsz:int) -> ints =
  p == tsz ? w(s, 1029, 1) :
  (tsz - p < 8 ? fail_at(s, 5) :
   (ostype_printable(s, p) == 0 ? fail_at(s, 7) :
    check_chunk_sz(s, p, tsz, rbe_hi16(s, p + 4), rbe_lo16(s, p + 4))));

fn chunk_step(s:ints, _i:int, _d:int) -> ints =
  r(s, 1029) == 1 ? s : parse_chunk_at(s, r(s, 1028), r(s, 1037));

fn parse_hdr_sz(s:ints, n:int, hi:int, lo:int) -> ints =
  let s1 = w(w(s, 1025, lo), 1026, hi) in
  hi >= 32768 ? fail_at(s1, 3) :
  (hi > 0 ? fail_at(s1, 4) :
   (lo < 8 ? fail_at(s1, 3) :
    (lo > n ? fail_at(s1, 4) :
     (n > lo ? fail_at(w(s1, 1037, lo), 6) :
      w(w(s1, 1037, lo), 1028, 8)))));

fn init_icns(s:ints, n:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1036, n) in
  n < 8 ? fail_at(s0, 1) :
  (eq4(s0, 0, 105, 99, 110, 115) == 0 ? fail_at(s0, 2) :
   parse_hdr_sz(s0, n, rbe_hi16(s0, 4), rbe_lo16(s0, 4)));

fn finalize_icns(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1028) != r(s, 1037) ? fail_at(s, 9) : s);

fn parse_icns(s:ints, n:int) -> ints =
  finalize_icns(iterate(chunk_step, 16, init_icns(s, n), 0));

// ---------------------------------------------------------------------------
// Test buffer builders (big-endian writers)
// ---------------------------------------------------------------------------
fn wbe32_hl(s:ints, i:int, hi:int, lo:int) -> ints =
  let s1 = w(w(s, i, (hi >> 8) & 255), i + 1, hi & 255) in
  w(w(s1, i + 2, (lo >> 8) & 255), i + 3, lo & 255);

fn wr4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i + 1, b), i + 2, c), i + 3, d);

fn wr_hdr(s:ints, tsz_hi:int, tsz_lo:int) -> ints =
  wbe32_hl(wr4(s, 0, 105, 99, 110, 115), 4, tsz_hi, tsz_lo);

fn wr_chunk(s:ints, p:int, a:int, b:int, c:int, d:int, csz_hi:int, csz_lo:int) -> ints =
  wbe32_hl(wr4(s, p, a, b, c, d), p + 4, csz_hi, csz_lo);

// Valid empty icns container (header only, 8 B)
fn put_empty_icns(s:ints) -> ints =
  wr_hdr(zero_range(s, 0, 64), 0, 8);

// Valid 1-chunk "ic07" (size 12, total 20 B)
fn put_1chunk(s:ints) -> ints =
  let s0 = wr_hdr(zero_range(s, 0, 64), 0, 20) in
  wr_chunk(s0, 8, 105, 99, 48, 55, 0, 12);

// Valid 4-chunk: "TOC " (16), "ic10" (12), "il32" (10), "l8mk" (8) -> total 8+46 = 54 B
fn put_4chunk(s:ints) -> ints =
  let s0 = wr_hdr(zero_range(s, 0, 96), 0, 54) in
  let s1 = wr_chunk(s0, 8, 84, 79, 67, 32, 0, 16) in
  let s2 = wr_chunk(s1, 24, 105, 99, 49, 48, 0, 12) in
  let s3 = wr_chunk(s2, 36, 105, 108, 51, 50, 0, 10) in
  wr_chunk(s3, 46, 108, 56, 109, 107, 0, 8);

// Valid 3-chunk: "ic08" (8), "ic09" (16), "is32" (8) -> total 8+32 = 40 B
fn put_3chunk(s:ints) -> ints =
  let s0 = wr_hdr(zero_range(s, 0, 64), 0, 40) in
  let s1 = wr_chunk(s0, 8, 105, 99, 48, 56, 0, 8) in
  let s2 = wr_chunk(s1, 16, 105, 99, 48, 57, 0, 16) in
  wr_chunk(s2, 32, 105, 115, 51, 50, 0, 8);

// Valid 2-chunk with "s8mk" (size 12, 12) -> total 32 B
fn put_s8mk(s:ints) -> ints =
  let s0 = wr_hdr(zero_range(s, 0, 64), 0, 32) in
  let s1 = wr_chunk(s0, 8, 115, 56, 109, 107, 0, 12) in
  wr_chunk(s1, 20, 105, 99, 48, 55, 0, 12);

fn chk_eq(s:ints, idx:int, slot:int, expect:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-Test Vectors (groups h0, h1, g0, g1)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid empty header-only icns (8 B) -> err=0
  let s0 = chk_eq(parse_icns(put_empty_icns(s), 8), 0, 1024, 0) in
  // 1: empty icns total_size==8
  let s1 = chk_eq(s0, 1, 1037, 8) in
  // 2: empty icns chunk_count==0
  let s2 = chk_eq(s1, 2, 1027, 0) in
  // 3: valid 1-chunk "ic07" (20 B) -> err=0
  let s3 = chk_eq(parse_icns(put_1chunk(s2), 20), 3, 1024, 0) in
  // 4: 1-chunk total_size==20
  let s4 = chk_eq(s3, 4, 1037, 20) in
  // 5: 1-chunk chunk_count==1
  let s5 = chk_eq(s4, 5, 1027, 1) in
  // 6: 1-chunk saw_ic_png==1
  let s6 = chk_eq(s5, 6, 1031, 1) in
  // 7: 1-chunk first_chunk_size==12
  let s7 = chk_eq(s6, 7, 1034, 12) in
  // 8: 1-chunk last_chunk_size==12
  let s8 = chk_eq(s7, 8, 1035, 12) in
  // 9: 1-chunk saw_toc==0
  let s9 = chk_eq(s8, 9, 1030, 0) in
  // 10: valid 4-chunk ("TOC ", "ic10", "il32", "l8mk") -> err=0
  let s10 = chk_eq(parse_icns(put_4chunk(s9), 54), 10, 1024, 0) in
  // 11: 4-chunk chunk_count==4
  chk_eq(s10, 11, 1027, 4);

fn run_h1(s:ints) -> ints =
  // 12: 4-chunk saw_toc==1
  let s12 = chk_eq(s, 12, 1030, 1) in
  // 13: 4-chunk saw_ic_png==1
  let s13 = chk_eq(s12, 13, 1031, 1) in
  // 14: 4-chunk saw_legacy_icon==1
  let s14 = chk_eq(s13, 14, 1032, 1) in
  // 15: 4-chunk saw_mask==1
  let s15 = chk_eq(s14, 15, 1033, 1) in
  // 16: 4-chunk first_chunk_size==16
  let s16 = chk_eq(s15, 16, 1034, 16) in
  // 17: 4-chunk last_chunk_size==8
  let s17 = chk_eq(s16, 17, 1035, 8) in
  // 18: 4-chunk cur_pos==54
  let s18 = chk_eq(s17, 18, 1028, 54) in
  // 19: valid 3-chunk ("ic08", "ic09", "is32") -> err=0
  let s19 = chk_eq(parse_icns(put_3chunk(s18), 40), 19, 1024, 0) in
  // 20: 3-chunk chunk_count==3
  let s20 = chk_eq(s19, 20, 1027, 3) in
  // 21: 3-chunk saw_ic_png==1
  let s21 = chk_eq(s20, 21, 1031, 1) in
  // 22: 3-chunk saw_legacy_icon==1
  let s22 = chk_eq(s21, 22, 1032, 1) in
  // 23: valid "s8mk" + "ic07" -> err=0
  chk_eq(parse_icns(put_s8mk(s22), 32), 23, 1024, 0);

fn run_g0(s:ints) -> ints =
  // 24: "s8mk" saw_mask==1
  let s24 = chk_eq(s, 24, 1033, 1) in
  // 25: reject empty input (len=0) -> err=1
  let s25 = chk_eq(parse_icns(zero_range(s24, 0, 16), 0), 25, 1024, 1) in
  // 26: reject truncated header (len=7) -> err=1
  let s26 = chk_eq(parse_icns(put_empty_icns(s25), 7), 26, 1024, 1) in
  // 27: reject bad magic byte 0 ('I' instead of 'i') -> err=2
  let s27 = chk_eq(parse_icns(w(put_empty_icns(s26), 0, 73), 8), 27, 1024, 2) in
  // 28: reject bad magic byte 3 ('x' instead of 's') -> err=2
  let s28 = chk_eq(parse_icns(w(put_empty_icns(s27), 3, 120), 8), 28, 1024, 2) in
  // 29: reject total_size == 0 -> err=3
  let s29 = chk_eq(parse_icns(wr_hdr(zero_range(s28, 0, 16), 0, 0), 8), 29, 1024, 3) in
  // 30: reject total_size == 7 -> err=3
  let s30 = chk_eq(parse_icns(wr_hdr(zero_range(s29, 0, 16), 0, 7), 8), 30, 1024, 3) in
  // 31: reject total_size bit-31 set (0x80000008) -> err=3
  let s31 = chk_eq(parse_icns(wr_hdr(zero_range(s30, 0, 16), 32768, 8), 8), 31, 1024, 3) in
  // 32: reject oversized total_size (declared 20, buf_len 19) -> err=4
  let s32 = chk_eq(parse_icns(put_1chunk(s31), 19), 32, 1024, 4) in
  // 33: reject oversized total_size with hi>0 (0x00010000) -> err=4
  let s33 = chk_eq(parse_icns(wr_hdr(zero_range(s32, 0, 16), 1, 0), 8), 33, 1024, 4) in
  // 34: reject trailing leftover bytes (declared 8, buf_len 9) -> err=6
  chk_eq(parse_icns(put_empty_icns(s33), 9), 34, 1024, 6);

fn run_g1(s:ints) -> ints =
  // 35: reject trailing leftover bytes after chunk (declared 20, buf_len 24) -> err=6
  let s35 = chk_eq(parse_icns(put_1chunk(s), 24), 35, 1024, 6) in
  // 36: reject truncated chunk header (total_size 15, only 7 B left) -> err=5
  let s36 = chk_eq(parse_icns(wr_hdr(zero_range(s35, 0, 32), 0, 15), 15), 36, 1024, 5) in
  // 37: reject non-printable OSType NUL byte -> err=7
  let s37 = chk_eq(parse_icns(w(put_1chunk(s36), 8, 0), 20), 37, 1024, 7) in
  // 38: reject non-printable OSType control byte (0x1F) -> err=7
  let s38 = chk_eq(parse_icns(w(put_1chunk(s37), 9, 31), 20), 38, 1024, 7) in
  // 39: reject non-printable OSType DEL byte (0x7F) -> err=7
  let s39 = chk_eq(parse_icns(w(put_1chunk(s38), 11, 127), 20), 39, 1024, 7) in
  // 40: reject chunk_size == 0 -> err=8
  let s40 = chk_eq(parse_icns(wbe32_hl(put_1chunk(s39), 12, 0, 0), 20), 40, 1024, 8) in
  // 41: reject chunk_size == 7 -> err=8
  let s41 = chk_eq(parse_icns(wbe32_hl(put_1chunk(s40), 12, 0, 7), 20), 41, 1024, 8) in
  // 42: reject chunk_size bit-31 set (0x80000008) -> err=8
  let s42 = chk_eq(parse_icns(wbe32_hl(put_1chunk(s41), 12, 32768, 8), 20), 42, 1024, 8) in
  // 43: reject chunk overflow (chunk_size 13 > remaining 12) -> err=9
  chk_eq(parse_icns(wbe32_hl(put_1chunk(s42), 12, 0, 13), 20), 43, 1024, 9);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1229147731);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
