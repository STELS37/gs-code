// Pure-GS zero-libc Motorola S-record (.srec/.mot) parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/srec-moto-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..1023]    : input byte buffer (1 byte per i32 word, & 255)
//   s[2000..2039] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1397900611)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 1024, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 40, s, 2000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

// Strict uppercase ASCII hex digit -> 0..15, else -1
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) : -1);

fn hex_byte(s:ints, off:int) -> int =
  let hi = hex_val(rb(s, off)) in
  let lo = hex_val(rb(s, off + 1)) in
  (hi < 0 || lo < 0) ? -1 : (hi * 16 + lo);

fn addr_len_for_type(t:int) -> int =
  (t == 0 || t == 1 || t == 5 || t == 9) ? 2 :
  ((t == 2 || t == 6 || t == 8) ? 3 :
  ((t == 3 || t == 7) ? 4 : -1));

fn expected_term_for_width(dw:int) -> int =
  (dw == 2) ? 9 : ((dw == 3) ? 8 : ((dw == 4) ? 7 : 0));

// ---------------------------------------------------------------------------
// Line scanner (strict control-byte & bare-CR rejection)
// ---------------------------------------------------------------------------
fn scan_line_step(s:ints, i:int, unused:int) -> ints =
  let stop = r(s, 2013) in
  let err = r(s, 2002) in
  let pos = r(s, 2001) in
  let blen = r(s, 2000) in
  (stop != 0 || err != 0 || pos >= blen) ? s :
  let c = rb(s, pos) in
  let ln = r(s, 2012) in
  (c == 10) ? w(w(s, 2001, pos + 1), 2013, 1) :
  ((c == 13) ?
    ((pos + 1 < blen && rb(s, pos + 1) == 10) ?
      w(w(s, 2001, pos + 2), 2013, 1) :
      w(w(s, 2002, 1), 2013, 1)) :
  ((c < 32 || c > 126) ? w(w(s, 2002, 1), 2013, 1) :
    w(w(s, 2001, pos + 1), 2012, ln + 1)));

// Sum hex byte pairs starting at line_start+2 for count=(byte_count+1) bytes
fn sum_hex_step(s:ints, i:int, total_bytes:int) -> ints =
  let bad = r(s, 2014) in
  (bad != 0 || i >= total_bytes) ? s :
  let off = r(s, 2011) + 2 + i * 2 in
  let b = hex_byte(s, off) in
  let cur = r(s, 2015) in
  (b < 0) ? w(s, 2014, 1) : w(s, 2015, cur + b);

// Parse address/count integer from hex bytes (2 or 3 bytes)
fn read_addr_be(s:ints, start:int, nbytes:int) -> int =
  let b0 = hex_byte(s, start) in
  let b1 = hex_byte(s, start + 2) in
  (nbytes == 2) ? (b0 * 256 + b1) :
  let b2 = hex_byte(s, start + 4) in
  (b0 * 65536 + b1 * 256 + b2);

// ---------------------------------------------------------------------------
// Per-line semantic & security checks
// ---------------------------------------------------------------------------
fn __l_commit_s0(s:ints) -> ints =
  let lc = r(s, 2003) in
  w(w(s, 2004, 1), 2003, lc + 1);

fn __l_commit_data(s:ints, ab:int, bc:int) -> ints =
  let dw = r(s, 2006) in
  let dc = r(s, 2005) in
  let td = r(s, 2010) in
  let lc = r(s, 2003) in
  let db = bc - ab - 1 in
  (dw != 0 && dw != ab) ? w(s, 2002, 11) :
  w(w(w(w(s, 2006, ab), 2005, dc + 1), 2010, td + db), 2003, lc + 1);

fn __l_commit_s56(s:ints, t:int, ab:int, bc:int) -> ints =
  let exp_bc = ab + 1 in
  let dc = r(s, 2005) in
  let lc = r(s, 2003) in
  let v = read_addr_be(s, r(s, 2011) + 4, ab) in
  (bc != exp_bc) ? w(s, 2002, 7) :
  ((v != dc) ? w(s, 2002, 8) :
  w(w(w(s, 2008, 1), 2009, v), 2003, lc + 1));

fn __l_commit_term(s:ints, t:int, ab:int, bc:int) -> ints =
  let exp_bc = ab + 1 in
  let dw = r(s, 2006) in
  let exp_t = expected_term_for_width(dw) in
  let lc = r(s, 2003) in
  (bc != exp_bc) ? w(s, 2002, 7) :
  ((exp_t != 0 && t != exp_t) ? w(s, 2002, 9) :
  w(w(s, 2007, t), 2003, lc + 1));

fn __l_after_csum(s:ints, t:int, ab:int, bc:int) -> ints =
  let bad = r(s, 2014) in
  let csum = r(s, 2015) in
  (bad != 0) ? w(s, 2002, 4) :
  (((csum & 255) != 255) ? w(s, 2002, 6) :
  ((t == 0) ? __l_commit_s0(s) :
  ((t == 1 || t == 2 || t == 3) ? __l_commit_data(s, ab, bc) :
  ((t == 5 || t == 6) ? __l_commit_s56(s, t, ab, bc) :
  __l_commit_term(s, t, ab, bc)))));

fn __l_check_line_hex(s:ints, t:int, ab:int, bc:int) -> ints =
  let s1 = iterate(sum_hex_step, 40, w(w(s, 2014, 0), 2015, 0), bc + 1) in
  __l_after_csum(s1, t, ab, bc);

fn __l_check_line_bc(s:ints, t:int, ab:int, ln:int) -> ints =
  let bc = hex_byte(s, r(s, 2011) + 2) in
  (bc < 0) ? w(s, 2002, 4) :
  ((bc < ab + 1 || bc > 39 || 4 + bc * 2 != ln) ? w(s, 2002, 5) :
  __l_check_line_hex(w(s, 2016, bc), t, ab, bc));

fn __l_validate_line(s:ints) -> ints =
  let err = r(s, 2002) in
  let start = r(s, 2011) in
  let ln = r(s, 2012) in
  let term = r(s, 2007) in
  let lc = r(s, 2003) in
  (err != 0 || ln == 0) ? s :
  ((term != 0) ? w(s, 2002, 12) :
  ((lc >= 32) ? w(s, 2002, 10) :
  ((rb(s, start) != 83) ? w(s, 2002, 2) :
  ((ln < 4) ? w(s, 2002, 5) :
  let tch = rb(s, start + 1) in
  let t = tch - 48 in
  let ab = addr_len_for_type(t) in
  (tch < 48 || tch > 57 || ab < 0) ? w(s, 2002, 3) :
  __l_check_line_bc(w(s, 2018, t), t, ab, ln)))));

fn parse_line_step(s:ints, i:int, unused:int) -> ints =
  let err = r(s, 2002) in
  let pos = r(s, 2001) in
  let blen = r(s, 2000) in
  (err != 0 || pos >= blen) ? s :
  let s1 = w(w(w(s, 2011, pos), 2012, 0), 2013, 0) in
  __l_validate_line(iterate(scan_line_step, 128, s1, 0));

fn __l_finalize_srec(s:ints) -> ints =
  (r(s, 2002) != 0) ? s :
  ((r(s, 2007) == 0) ? w(s, 2002, 13) : s);

fn parse_srec(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 2000, buf_len) in
  __l_finalize_srec(iterate(parse_line_step, 40, s1, 0));

// ---------------------------------------------------------------------------
// S-record ASCII fixture encoder (pure-GS, computes exact checksum)
// ---------------------------------------------------------------------------
fn hex_char(n:int) -> int = (n < 10) ? (48 + n) : (55 + n);

fn put_hex_byte(s:ints, off:int, b:int) -> ints =
  let v = b & 255 in
  w(w(s, off, hex_char(v / 16)), off + 1, hex_char(v & 15));

// Append "S<t><bc><addr><data><cksum>\n" starting at s[2030] cursor
fn __l_app_srec_end(s:ints, cur:int, sum:int) -> ints =
  let ck = 255 - (sum & 255) in
  let s1 = put_hex_byte(s, cur, ck) in
  w(w(s1, cur + 2, 10), 2030, cur + 3);

// Append 1-line S-record with 0 data bytes (S0/S5/S6/S7/S8/S9)
fn app_srec0(s:ints, t:int, ab:int, a0:int, a1:int, a2:int, a3:int) -> ints =
  let p = r(s, 2030) in
  let bc = ab + 1 in
  let s1 = put_hex_byte(w(w(s, p, 83), p + 1, 48 + t), p + 2, bc) in
  let s2 = put_hex_byte(put_hex_byte(s1, p + 4, a0), p + 6, a1) in
  let sum2 = bc + a0 + a1 in
  (ab == 2) ? __l_app_srec_end(s2, p + 8, sum2) :
  ((ab == 3) ? __l_app_srec_end(put_hex_byte(s2, p + 8, a2), p + 10, sum2 + a2) :
  __l_app_srec_end(put_hex_byte(put_hex_byte(s2, p + 8, a2), p + 10, a3), p + 12, sum2 + a2 + a3));

// Append 1-line S-record with 2 data bytes (S1/S2/S3)
fn app_srec2(s:ints, t:int, ab:int, a0:int, a1:int, d0:int, d1:int) -> ints =
  let p = r(s, 2030) in
  let bc = ab + 3 in
  let s1 = put_hex_byte(w(w(s, p, 83), p + 1, 48 + t), p + 2, bc) in
  let s2 = put_hex_byte(put_hex_byte(s1, p + 4, a0), p + 6, a1) in
  let sum2 = bc + a0 + a1 + d0 + d1 in
  (ab == 2) ?
    __l_app_srec_end(put_hex_byte(put_hex_byte(s2, p + 8, d0), p + 10, d1), p + 12, sum2) :
  ((ab == 3) ?
    __l_app_srec_end(put_hex_byte(put_hex_byte(put_hex_byte(s2, p + 8, 0), p + 10, d0), p + 12, d1), p + 14, sum2) :
    __l_app_srec_end(put_hex_byte(put_hex_byte(put_hex_byte(put_hex_byte(s2, p + 8, 0), p + 10, 0), p + 12, d0), p + 14, d1), p + 16, sum2));

// Append 1-line S-record with 1 data byte (S1)
fn app_srec1(s:ints, t:int, a0:int, a1:int, d0:int) -> ints =
  let p = r(s, 2030) in
  let bc = 4 in
  let s1 = put_hex_byte(w(w(s, p, 83), p + 1, 48 + t), p + 2, bc) in
  let s2 = put_hex_byte(put_hex_byte(put_hex_byte(s1, p + 4, a0), p + 6, a1), p + 8, d0) in
  __l_app_srec_end(s2, p + 10, bc + a0 + a1 + d0);

fn start_fix(s:ints) -> ints = w(init_region(s), 2030, 0);

// Valid S0 + S1(2) + S1(1) + S5(2) + S9
fn fix_s1_full(s:ints) -> ints =
  app_srec0(app_srec0(app_srec1(app_srec2(app_srec0(start_fix(s),
    0, 2, 0, 0, 0, 0),
    1, 2, 16, 0, 65, 66),
    1, 16, 2, 67),
    5, 2, 0, 2, 0, 0),
    9, 2, 0, 0, 0, 0);

// Valid S0 + S2(2) + S6(1) + S8
fn fix_s2_full(s:ints) -> ints =
  app_srec0(app_srec0(app_srec2(app_srec0(start_fix(s),
    0, 2, 0, 0, 0, 0),
    2, 3, 0, 16, 17, 34),
    6, 3, 0, 0, 1, 0),
    8, 3, 0, 0, 0, 0);

// Valid S0 + S3(2) + S7
fn fix_s3_full(s:ints) -> ints =
  app_srec0(app_srec2(app_srec0(start_fix(s),
    0, 2, 0, 0, 0, 0),
    3, 4, 0, 0, 170, 187),
    7, 4, 0, 0, 0, 0);

// Valid S1 + S9 (no S0/S5)
fn fix_s1_min(s:ints) -> ints =
  app_srec0(app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2), 9, 2, 0, 0, 0, 0);

// Build S0 + N * S1 + S9
fn app_s1_n_step(s:ints, i:int, n:int) -> ints =
  (i >= n) ? s : app_srec2(s, 1, 2, 0, i & 255, 1, 2);

fn fix_n_lines(s:ints, n_data:int) -> ints =
  app_srec0(iterate(app_s1_n_step, 32, app_srec0(start_fix(s), 0, 2, 0, 0, 0, 0), n_data), 9, 2, 0, 0, 0, 0);

// Convert LF at off -> CRLF (shift +1 not needed for single line, use helper)
fn fix_crlf_min(s:ints) -> ints =
  let a = app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2) in // 15 bytes, LF at 14
  let p = r(a, 2030) in
  let b = w(w(a, p - 1, 13), p, 10) in
  app_srec0(w(b, 2030, p + 1), 9, 2, 0, 0, 0, 0);

// Insert empty line before S9
fn fix_blank_line(s:ints) -> ints =
  let a = app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2) in
  let p = r(a, 2030) in
  app_srec0(w(w(a, p, 10), 2030, p + 1), 9, 2, 0, 0, 0, 0);

// Helper to parse using cursor saved in s[2030]
fn parse_cur(s:ints) -> ints = parse_srec(s, r(s, 2030));

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 2002), 0)),
    2, eq(r(s, 2003), 5)),
    3, eq(r(s, 2004), 1)),
    4, eq(r(s, 2005), 2)),
    5, eq(r(s, 2006), 2)),
    6, eq(r(s, 2007), 9)),
    7, eq(r(s, 2009), 2)),
    8, eq(r(s, 2010), 3));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_cur(fix_s1_full(s)));

fn __l_c9_13(s:ints) -> ints =
  rec(rec(rec(rec(rec(s,
    9, eq(r(s, 2002), 0)),
    10, eq(r(s, 2005), 1)),
    11, eq(r(s, 2006), 3)),
    12, eq(r(s, 2007), 8)),
    13, eq(r(s, 2009), 1));
fn run_c9_13(s:ints) -> ints = __l_c9_13(parse_cur(fix_s2_full(s)));

fn __l_c14_18(s:ints) -> ints =
  rec(rec(rec(rec(rec(s,
    14, eq(r(s, 2002), 0)),
    15, eq(r(s, 2005), 1)),
    16, eq(r(s, 2006), 4)),
    17, eq(r(s, 2007), 7)),
    18, eq(r(s, 2010), 2));
fn run_c14_18(s:ints) -> ints = __l_c14_18(parse_cur(fix_s3_full(s)));

fn __l_c19(s:ints) -> ints = rec(s, 19, (r(s, 2002) == 0 && r(s, 2003) == 2) ? 1 : 0);
fn run_c19(s:ints) -> ints = __l_c19(parse_cur(fix_crlf_min(s)));

fn __l_c20(s:ints) -> ints = rec(s, 20, (r(s, 2002) == 0 && r(s, 2003) == 2) ? 1 : 0);
fn run_c20(s:ints) -> ints = __l_c20(parse_cur(fix_blank_line(s)));

fn __l_c21_22(s:ints) -> ints =
  rec(rec(s, 21, eq(r(s, 2002), 0)), 22, eq(r(s, 2004), 0));
fn run_c21_22(s:ints) -> ints = __l_c21_22(parse_cur(fix_s1_min(s)));

fn __l_c23_24(s:ints) -> ints =
  rec(rec(s, 23, eq(r(s, 2002), 0)), 24, eq(r(s, 2003), 32));
fn run_c23_24(s:ints) -> ints = __l_c23_24(parse_cur(fix_n_lines(s, 30)));

// Negative guards 25..42
fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 2002), 1));
fn run_c25(s:ints) -> ints = __l_c25(parse_cur(w(fix_s1_min(s), 4, 1))); // ctrl byte 0x01

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 2002), 1));
fn run_c26(s:ints) -> ints = __l_c26(parse_cur(w(fix_s1_min(s), 14, 13))); // bare CR

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 2002), 2));
fn run_c27(s:ints) -> ints = __l_c27(parse_cur(w(fix_s1_min(s), 0, 88))); // 'X'

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 2002), 3));
fn run_c28(s:ints) -> ints = __l_c28(parse_cur(w(fix_s1_min(s), 1, 52))); // 'S4' reserved

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 2002), 3));
fn run_c29(s:ints) -> ints = __l_c29(parse_cur(w(fix_s1_min(s), 1, 65))); // 'SA' invalid

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 2002), 4));
fn run_c30(s:ints) -> ints = __l_c30(parse_cur(w(fix_s1_min(s), 3, 97))); // lowercase 'a'

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 2002), 4));
fn run_c31(s:ints) -> ints = __l_c31(parse_cur(w(fix_s1_min(s), 3, 71))); // non-hex 'G'

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 2002), 5));
fn run_c32(s:ints) -> ints = __l_c32(parse_srec(fix_s1_min(s), 13)); // odd/truncated len

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 2002), 5));
fn run_c33(s:ints) -> ints = __l_c33(parse_cur(w(w(fix_s1_min(s), 2, 48), 3, 50))); // bc=02 < 3

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 2002), 5));
fn run_c34(s:ints) -> ints = __l_c34(parse_cur(w(w(fix_s1_min(s), 2, 48), 3, 54))); // bc=06 != line_len

fn __l_c35_mut(s:ints) -> ints =
  let b13 = rb(s, 13) in
  w(s, 13, (b13 == 48) ? 49 : 48); // flip checksum digit
fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 2002), 6));
fn run_c35(s:ints) -> ints = __l_c35(parse_cur(__l_c35_mut(fix_s1_min(s))));

fn __l_c36_build(s:ints) -> ints =
  app_srec0(app_srec2(app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2), 5, 2, 0, 1, 0, 0), 9, 2, 0, 0, 0, 0);
fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 2002), 7));
fn run_c36(s:ints) -> ints = __l_c36(parse_cur(__l_c36_build(s))); // S5 with bc=5

fn __l_c37_build(s:ints) -> ints =
  app_srec0(app_srec0(app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2), 5, 2, 0, 2, 0, 0), 9, 2, 0, 0, 0, 0);
fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 2002), 8));
fn run_c37(s:ints) -> ints = __l_c37(parse_cur(__l_c37_build(s))); // S5 count=2 != 1

fn __l_c38_build(s:ints) -> ints =
  app_srec0(app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2), 8, 3, 0, 0, 0, 0);
fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 2002), 9));
fn run_c38(s:ints) -> ints = __l_c38(parse_cur(__l_c38_build(s))); // S1 + S8 mismatch

fn __l_c39_build(s:ints) -> ints =
  app_srec0(app_srec2(app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2), 2, 3, 0, 0, 1, 2), 8, 3, 0, 0, 0, 0);
fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 2002), 11));
fn run_c39(s:ints) -> ints = __l_c39(parse_cur(__l_c39_build(s))); // mix S1 + S2

fn __l_c40_build(s:ints) -> ints =
  app_srec2(fix_s1_min(s), 1, 2, 0, 0, 3, 4);
fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 2002), 12));
fn run_c40(s:ints) -> ints = __l_c40(parse_cur(__l_c40_build(s))); // line after S9

fn __l_c41_build(s:ints) -> ints =
  app_srec2(start_fix(s), 1, 2, 0, 0, 1, 2);
fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 2002), 13));
fn run_c41(s:ints) -> ints = __l_c41(parse_cur(__l_c41_build(s))); // missing terminator

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 2002), 10));
fn run_c42(s:ints) -> ints = __l_c42(parse_cur(fix_n_lines(s, 31))); // 33 lines > 32

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 2028) in
  (ok == 1) ? w(s, 2028, cur + 1) : w(s, 2029, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 2028) in
  let last_fail = r(s, 2029) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1397900611); // "SREC"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 2028, 0), 2029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c23_24(run_c21_22(run_c20(run_c19(run_c14_18(run_c9_13(run_c1_8(s)))))));
fn run_p2(s:ints) -> ints =
  run_c33(run_c32(run_c31(run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(s)))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(s)))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
