// NEC PC-8801 Tokenized N88-BASIC (.BAS) Line-Link & Terminator Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input N88-BASIC binary stream bytes (0..255)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=protected, 1026=line_count, 1027=cur_pos,
//     1028=prev_next_ptr, 1029=prev_line_num, 1030=first_next_ptr,
//     1031=first_line_num, 1032=last_line_num, 1033=done,
//     1034=saw_eof, 1035=in_len, 1036=total_body_bytes, 1037=end_pos
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, link_ok, abi_ver=1, magic=0x4E383842)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = truncated stream (< 2 B, or < 3 B with 0xFF flag, or truncated line header)
//   2 = empty program (0 lines before 0x0000 EOF)
//   3 = non-monotonic next_ptr (next_ptr <= prev_next_ptr)
//   4 = line_num > 65529
//   5 = non-monotonic line_num (line_num <= prev_line_num)
//   6 = empty tokenized line body (0x00 immediately after line_num)
//   7 = missing 0x00 end-of-line terminator
//   8 = missing 0x0000 EOF link terminator

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn ru16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn b_at(s:ints, i:int, n:int) -> int = (i >= 0 && i < n) ? u8(s, i) : -1;

// Unrolled bounded search for 0x00 byte in s[p..p+15] (zero nested iterate)
fn fnul_off(s:ints, p:int, n:int, o:int) -> int =
  b_at(s, p + o, n) == 0 ? o : -1;

fn fnul_4(s:ints, p:int, n:int, base:int) -> int =
  let a = fnul_off(s, p, n, base) in
  a >= 0 ? a :
  (let b = fnul_off(s, p, n, base + 1) in
   b >= 0 ? b :
   (let c = fnul_off(s, p, n, base + 2) in
    c >= 0 ? c : fnul_off(s, p, n, base + 3)));

fn find_nul_16(s:ints, p:int, n:int) -> int =
  let g0 = fnul_4(s, p, n, 0) in
  g0 >= 0 ? g0 :
  (let g1 = fnul_4(s, p, n, 4) in
   g1 >= 0 ? g1 :
   (let g2 = fnul_4(s, p, n, 8) in
    g2 >= 0 ? g2 : fnul_4(s, p, n, 12)));

// ---------------------------------------------------------------------------
// Line-link parser (flat iterate over at most 16 lines)
// ---------------------------------------------------------------------------
fn fail_at(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1033, 1);

fn finish_eof(s:ints, p:int) -> ints =
  let lc = r(s, 1026) in
  lc == 0 ? fail_at(s, 2) :
  w(w(w(s, 1033, 1), 1034, 1), 1037, p + 2);

fn commit_line(s:ints, p:int, next_ptr:int, lnum:int, blen:int) -> ints =
  let lc = r(s, 1026) in
  let flp = lc == 0 ? next_ptr : r(s, 1030) in
  let fln = lc == 0 ? lnum : r(s, 1031) in
  let tb = r(s, 1036) + blen in
  let s1 = w(w(w(w(s, 1026, lc + 1), 1027, p + 4 + blen + 1), 1028, next_ptr), 1029, lnum) in
  w(w(w(w(s1, 1030, flp), 1031, fln), 1032, lnum), 1036, tb);

fn parse_line_body(s:ints, p:int, n:int, next_ptr:int, lnum:int) -> ints =
  let blen = find_nul_16(s, p + 4, n) in
  blen == 0 ? fail_at(s, 6) :
  (blen < 0 ? fail_at(s, 7) :
   commit_line(s, p, next_ptr, lnum, blen));

fn parse_line_hdr(s:ints, p:int, n:int, next_ptr:int) -> ints =
  let prev_ptr = r(s, 1028) in
  let prev_ln = r(s, 1029) in
  let lnum = ru16(s, p + 2) in
  next_ptr <= prev_ptr ? fail_at(s, 3) :
  (lnum > 65529 ? fail_at(s, 4) :
   (lnum <= prev_ln ? fail_at(s, 5) :
    parse_line_body(s, p, n, next_ptr, lnum)));

fn parse_line_at(s:ints, p:int, n:int) -> ints =
  p + 2 > n ? fail_at(s, 1) :
  (let next_ptr = ru16(s, p) in
   next_ptr == 0 ? finish_eof(s, p) :
   (p + 4 > n ? fail_at(s, 1) :
    parse_line_hdr(s, p, n, next_ptr)));

fn line_step(s:ints, _i:int, n:int) -> ints =
  r(s, 1033) == 1 ? s : parse_line_at(s, r(s, 1027), n);

fn finalize_n88(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1034) == 0 ? fail_at(s, 8) : s);

fn init_n88(s:ints, n:int) -> ints =
  let prot = (n >= 1 && u8(s, 0) == 255) ? 1 : 0 in
  let start = prot in
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(w(w(s0, 1025, prot), 1027, start), 1029, -1) in
  let s2 = w(s1, 1035, n) in
  n - start < 2 ? fail_at(s2, 1) : s2;

fn parse_n88(s:ints, n:int) -> ints =
  finalize_n88(iterate(line_step, 16, init_n88(s, n), n));

// ---------------------------------------------------------------------------
// Test buffer builders (s[0..127])
// ---------------------------------------------------------------------------
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);

// Write a 3-byte body line: [next_ptr:2][line_num:2][b0][b1][b2][0x00] (8 B)
fn wr_line3(s:ints, p:int, np:int, ln:int, b0:int, b1:int, b2:int) -> ints =
  let s1 = wu16(wu16(s, p, np), p + 2, ln) in
  w(w(w(w(s1, p + 4, b0), p + 5, b1), p + 6, b2), p + 7, 0);

// Write a 2-byte body line: [next_ptr:2][line_num:2][b0][b1][0x00] (7 B)
fn wr_line2(s:ints, p:int, np:int, ln:int, b0:int, b1:int) -> ints =
  let s1 = wu16(wu16(s, p, np), p + 2, ln) in
  w(w(w(s1, p + 4, b0), p + 5, b1), p + 6, 0);

// Valid 1-line unprotected: 8 + 2 = 10 B
// Line 10: next_ptr=0x8008, body=[0x91, 0x22, 0x41] (PRINT "A")
fn put_1line(s:ints) -> ints =
  wu16(wr_line3(zero_range(s, 0, 64), 0, 32776, 10, 145, 34, 65), 8, 0);

// Valid 2-line unprotected: 8 + 7 + 2 = 17 B
// Line 10: next_ptr=0x8008, body=[0x91,0x22,0x41]
// Line 20: next_ptr=0x800F, body=[0x81,0x20]
fn put_2line(s:ints) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wr_line3(s0, 0, 32776, 10, 145, 34, 65) in
  let s2 = wr_line2(s1, 8, 32783, 20, 129, 32) in
  wu16(s2, 15, 0);

// Valid 3-line protected (leading 0xFF): 1 + 8 + 7 + 7 + 2 = 25 B
fn put_3line_prot(s:ints) -> ints =
  let s0 = w(zero_range(s, 0, 64), 0, 255) in
  let s1 = wr_line3(s0, 1, 32776, 10, 145, 34, 65) in
  let s2 = wr_line2(s1, 9, 32783, 100, 129, 32) in
  let s3 = wr_line2(s2, 16, 32790, 65529, 130, 33) in
  wu16(s3, 23, 0);

// Valid boundary line_num == 0 and 65529 (17 B)
fn put_ln_bounds(s:ints) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wr_line3(s0, 0, 32776, 0, 145, 34, 65) in
  let s2 = wr_line2(s1, 8, 32783, 65529, 129, 32) in
  wu16(s2, 15, 0);

// Valid 16-byte body (exact max bounded scan? 15 non-zero + 0x00 at offset 15)
fn put_body15(s:ints) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wu16(wu16(s0, 0, 32788), 2, 10) in
  let s2 = w(w(w(w(s1, 4, 65), 5, 65), 6, 65), 7, 65) in
  let s3 = w(w(w(w(s2, 8, 65), 9, 65), 10, 65), 11, 65) in
  let s4 = w(w(w(w(s3, 12, 65), 13, 65), 14, 65), 15, 65) in
  let s5 = w(w(w(w(s4, 16, 65), 17, 65), 18, 65), 19, 0) in
  wu16(s5, 20, 0);

// Missing 0x00 terminator (16 non-zero bytes in body)
fn put_body_nonul(s:ints) -> ints =
  let s0 = put_body15(s) in
  w(s0, 19, 65);

fn chk_eq(s:ints, idx:int, slot:int, expect:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-Test Vectors (groups h0, h1, g0, g1)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid 1-line unprotected -> err=0
  let s0 = chk_eq(parse_n88(put_1line(s), 10), 0, 1024, 0) in
  // 1: protected==0
  let s1 = chk_eq(s0, 1, 1025, 0) in
  // 2: line_count==1
  let s2 = chk_eq(s1, 2, 1026, 1) in
  // 3: first_next_ptr==32776
  let s3 = chk_eq(s2, 3, 1030, 32776) in
  // 4: first_line_num==10
  let s4 = chk_eq(s3, 4, 1031, 10) in
  // 5: last_line_num==10
  let s5 = chk_eq(s4, 5, 1032, 10) in
  // 6: saw_eof==1
  let s6 = chk_eq(s5, 6, 1034, 1) in
  // 7: total_body_bytes==3
  let s7 = chk_eq(s6, 7, 1036, 3) in
  // 8: end_pos==10
  let s8 = chk_eq(s7, 8, 1037, 10) in
  // 9: valid 2-line unprotected -> err=0
  let s9 = chk_eq(parse_n88(put_2line(s8), 17), 9, 1024, 0) in
  // 10: 2-line line_count==2
  let s10 = chk_eq(s9, 10, 1026, 2) in
  // 11: 2-line last_line_num==20
  chk_eq(s10, 11, 1032, 20);

fn run_h1(s:ints) -> ints =
  // 12: 2-line total_body_bytes==5
  let s12 = chk_eq(s, 12, 1036, 5) in
  // 13: 2-line end_pos==17
  let s13 = chk_eq(s12, 13, 1037, 17) in
  // 14: valid 3-line protected (0xFF) -> err=0
  let s14 = chk_eq(parse_n88(put_3line_prot(s13), 25), 14, 1024, 0) in
  // 15: protected==1
  let s15 = chk_eq(s14, 15, 1025, 1) in
  // 16: 3-line line_count==3
  let s16 = chk_eq(s15, 16, 1026, 3) in
  // 17: 3-line first_line_num==10
  let s17 = chk_eq(s16, 17, 1031, 10) in
  // 18: 3-line last_line_num==65529
  let s18 = chk_eq(s17, 18, 1032, 65529) in
  // 19: 3-line total_body_bytes==7
  let s19 = chk_eq(s18, 19, 1036, 7) in
  // 20: 3-line end_pos==25
  let s20 = chk_eq(s19, 20, 1037, 25) in
  // 21: boundary line_num 0 and 65529 -> err=0
  let s21 = chk_eq(parse_n88(put_ln_bounds(s20), 17), 21, 1024, 0) in
  // 22: first_line_num==0
  let s22 = chk_eq(s21, 22, 1031, 0) in
  // 23: last_line_num==65529
  chk_eq(s22, 23, 1032, 65529);

fn run_g0(s:ints) -> ints =
  // 24: valid 15-byte body (nul at off 15) -> err=0
  let s24 = chk_eq(parse_n88(put_body15(s), 22), 24, 1024, 0) in
  // 25: 15-byte body total_body_bytes==15
  let s25 = chk_eq(s24, 25, 1036, 15) in
  // 26: reject empty stream (len=0) -> err=1
  let s26 = chk_eq(parse_n88(zero_range(s25, 0, 16), 0), 26, 1024, 1) in
  // 27: reject 1-byte unprotected -> err=1
  let s27 = chk_eq(parse_n88(zero_range(s26, 0, 16), 1), 27, 1024, 1) in
  // 28: reject 0xFF alone (len=1) -> err=1
  let s28 = chk_eq(parse_n88(w(zero_range(s27, 0, 16), 0, 255), 1), 28, 1024, 1) in
  // 29: reject 0xFF + 1 byte (len=2) -> err=1
  let s29 = chk_eq(parse_n88(w(zero_range(s28, 0, 16), 0, 255), 2), 29, 1024, 1) in
  // 30: reject empty program (0x0000 only) -> err=2
  let s30 = chk_eq(parse_n88(zero_range(s29, 0, 16), 2), 30, 1024, 2) in
  // 31: reject protected empty program (0xFF 0x00 0x00) -> err=2
  let s31 = chk_eq(parse_n88(w(zero_range(s30, 0, 16), 0, 255), 3), 31, 1024, 2) in
  // 32: reject truncated line header (len=3) -> err=1
  let s32 = chk_eq(parse_n88(put_1line(s31), 3), 32, 1024, 1) in
  // 33: reject equal next_ptr (32776 == 32776) -> err=3
  let s33 = chk_eq(parse_n88(wu16(put_2line(s32), 8, 32776), 17), 33, 1024, 3) in
  // 34: reject decreasing next_ptr (32775 < 32776) -> err=3
  chk_eq(parse_n88(wu16(put_2line(s33), 8, 32775), 17), 34, 1024, 3);

fn run_g1(s:ints) -> ints =
  // 35: reject line_num == 65530 (> 65529) -> err=4
  let s35 = chk_eq(parse_n88(wu16(put_1line(s), 2, 65530), 10), 35, 1024, 4) in
  // 36: reject line_num == 65535 (> 65529) -> err=4
  let s36 = chk_eq(parse_n88(wu16(put_1line(s35), 2, 65535), 10), 36, 1024, 4) in
  // 37: reject equal line_num (10 == 10) -> err=5
  let s37 = chk_eq(parse_n88(wu16(put_2line(s36), 10, 10), 17), 37, 1024, 5) in
  // 38: reject decreasing line_num (5 < 10) -> err=5
  let s38 = chk_eq(parse_n88(wu16(put_2line(s37), 10, 5), 17), 38, 1024, 5) in
  // 39: reject empty line body (0x00 at offset 4) -> err=6
  let s39 = chk_eq(parse_n88(w(put_1line(s38), 4, 0), 10), 39, 1024, 6) in
  // 40: reject missing 0x00 end-of-line (replaced with 0x41) -> err=7
  let s40 = chk_eq(parse_n88(put_body_nonul(s39), 22), 40, 1024, 7) in
  // 41: reject truncated before 0x00 end-of-line (len=6) -> err=7
  let s41 = chk_eq(parse_n88(put_1line(s40), 6), 41, 1024, 7) in
  // 42: reject missing 0x0000 EOF link (truncated at len=8) -> err=1
  let s42 = chk_eq(parse_n88(put_1line(s41), 8), 42, 1024, 1) in
  // 43: reject truncated EOF link (len=9, only 1 zero byte) -> err=1
  chk_eq(parse_n88(put_1line(s42), 9), 43, 1024, 1);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1312307266);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
