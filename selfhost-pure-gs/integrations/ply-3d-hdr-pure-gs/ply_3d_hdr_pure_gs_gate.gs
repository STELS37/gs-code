// Pure-GS zero-libc strict Stanford PLY 3D Mesh header parser and security
// verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

// Byte reader from PLY buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// State slots s[0..15]:
//  0: mode (0=SCAN_LINE, 1=VALIDATE_LINE, 7=DONE_OK,
//           25=GEN_LINES, 26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: pos (byte offset in s[2000..])
//  2: line_no (1-based completed line count)
//  3: has_elem (0/1)
//  4: has_fmt (0/1)
//  5: llen (current line length in s[3000..])
//  6: gen_rem (remaining generated lines for case 12/21)
//  7: gen_next_mode (mode after GEN_LINES finishes)
//  8: err (0=OK, 1..12)
//  9: cur_case_id (0..41)
// 10: buf_len
// 11: in_tok (0/1)
// 12: ntok (number of space-separated tokens on current line)
// 13: write_pos (cursor used by loader helpers)
//
// Line buffer: s[3000..3127]
// Token descriptors (up to 6 tokens): s[3200 + i*2] = start, s[3201 + i*2] = len
// Results summary: s[7936..7943] = (1, 42, pass, fail, 1, 1, 1, MAGIC)
// Per-case flags: s[7944..7985] (1=PASS, 0=FAIL)
// Per-case got error code: s[7986..8027]

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// Token accessors
fn ts(s:ints, i:int) -> int = r(s, 3200 + i * 2);
fn tl(s:ints, i:int) -> int = r(s, 3201 + i * 2);
fn tc(s:ints, i:int, k:int) -> int = r(s, 3000 + ts(s, i) + k);

// Exact token matchers
fn eq3(s:ints, i:int, a:int, b:int, c:int) -> int =
  (tl(s, i) == 3 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c) ? 1 : 0;

fn eq4(s:ints, i:int, a:int, b:int, c:int, d:int) -> int =
  (tl(s, i) == 4 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c && tc(s, i, 3) == d) ? 1 : 0;

fn eq5(s:ints, i:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (tl(s, i) == 5 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c && tc(s, i, 3) == d && tc(s, i, 4) == e) ? 1 : 0;

fn eq6(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (tl(s, i) == 6 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c && tc(s, i, 3) == d && tc(s, i, 4) == e && tc(s, i, 5) == f) ? 1 : 0;

fn eq7(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (tl(s, i) == 7 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c && tc(s, i, 3) == d && tc(s, i, 4) == e && tc(s, i, 5) == f && tc(s, i, 6) == g) ? 1 : 0;

fn eq8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (tl(s, i) == 8 && tc(s, i, 0) == a && tc(s, i, 1) == b && tc(s, i, 2) == c && tc(s, i, 3) == d && tc(s, i, 4) == e && tc(s, i, 5) == f && tc(s, i, 6) == g && tc(s, i, 7) == h) ? 1 : 0;

// "end_header" (10 chars)
fn is_end_header(s:ints, i:int) -> int =
  (tl(s, i) == 10
   && tc(s, i, 0) == 101 && tc(s, i, 1) == 110 && tc(s, i, 2) == 100 && tc(s, i, 3) == 95
   && tc(s, i, 4) == 104 && tc(s, i, 5) == 101 && tc(s, i, 6) == 97 && tc(s, i, 7) == 100
   && tc(s, i, 8) == 101 && tc(s, i, 9) == 114) ? 1 : 0;

// "binary_little_endian" (20 chars)
fn is_fmt_ble(s:ints, i:int) -> int =
  (tl(s, i) == 20
   && tc(s, i, 0) == 98 && tc(s, i, 1) == 105 && tc(s, i, 2) == 110 && tc(s, i, 3) == 97
   && tc(s, i, 4) == 114 && tc(s, i, 5) == 121 && tc(s, i, 6) == 95 && tc(s, i, 7) == 108
   && tc(s, i, 8) == 105 && tc(s, i, 9) == 116 && tc(s, i, 10) == 116 && tc(s, i, 11) == 108
   && tc(s, i, 12) == 101 && tc(s, i, 13) == 95 && tc(s, i, 14) == 101 && tc(s, i, 15) == 110
   && tc(s, i, 16) == 100 && tc(s, i, 17) == 105 && tc(s, i, 18) == 97 && tc(s, i, 19) == 110) ? 1 : 0;

// "binary_big_endian" (17 chars)
fn is_fmt_bbe(s:ints, i:int) -> int =
  (tl(s, i) == 17
   && tc(s, i, 0) == 98 && tc(s, i, 1) == 105 && tc(s, i, 2) == 110 && tc(s, i, 3) == 97
   && tc(s, i, 4) == 114 && tc(s, i, 5) == 121 && tc(s, i, 6) == 95 && tc(s, i, 7) == 98
   && tc(s, i, 8) == 105 && tc(s, i, 9) == 103 && tc(s, i, 10) == 95 && tc(s, i, 11) == 101
   && tc(s, i, 12) == 110 && tc(s, i, 13) == 100 && tc(s, i, 14) == 105 && tc(s, i, 15) == 97
   && tc(s, i, 16) == 110) ? 1 : 0;

fn is_valid_fmt(s:ints, i:int) -> int =
  (eq5(s, i, 97, 115, 99, 105, 105) == 1 || is_fmt_ble(s, i) == 1 || is_fmt_bbe(s, i) == 1) ? 1 : 0;

// Integer type allowlist: char, uchar, short, ushort, int, uint, int8, uint8, int16, uint16, int32, uint32
fn is_int_type(s:ints, i:int) -> int =
  (eq4(s, i, 99, 104, 97, 114) == 1
   || eq5(s, i, 117, 99, 104, 97, 114) == 1
   || eq5(s, i, 115, 104, 111, 114, 116) == 1
   || eq6(s, i, 117, 115, 104, 111, 114, 116) == 1
   || eq3(s, i, 105, 110, 116) == 1
   || eq4(s, i, 117, 105, 110, 116) == 1
   || eq4(s, i, 105, 110, 116, 56) == 1
   || eq5(s, i, 117, 105, 110, 116, 56) == 1
   || eq5(s, i, 105, 110, 116, 49, 54) == 1
   || eq6(s, i, 117, 105, 110, 116, 49, 54) == 1
   || eq5(s, i, 105, 110, 116, 51, 50) == 1
   || eq6(s, i, 117, 105, 110, 116, 51, 50) == 1) ? 1 : 0;

// Float type allowlist: float, double, float32, float64
fn is_flt_type(s:ints, i:int) -> int =
  (eq5(s, i, 102, 108, 111, 97, 116) == 1
   || eq6(s, i, 100, 111, 117, 98, 108, 101) == 1
   || eq7(s, i, 102, 108, 111, 97, 116, 51, 50) == 1
   || eq7(s, i, 102, 108, 111, 97, 116, 54, 52) == 1) ? 1 : 0;

fn is_scalar_type(s:ints, i:int) -> int =
  (is_int_type(s, i) == 1 || is_flt_type(s, i) == 1) ? 1 : 0;

// Parse unsigned decimal count 0 <= v <= 1000000 (returns -1 on invalid)
fn dv(c:int) -> int = (c >= 48 && c <= 57) ? (c - 48) : -1;

fn parse_count_1e6(s:ints, i:int) -> int =
  let l = tl(s, i) in
  (l <= 0 || l > 7) ? -1
  : (l == 1) ? dv(tc(s, i, 0))
  : (tc(s, i, 0) == 48) ? -1
  : (let d0 = dv(tc(s, i, 0)) in
     let d1 = dv(tc(s, i, 1)) in
     (d0 < 0 || d1 < 0) ? -1
     : (l == 2) ? (d0 * 10 + d1)
     : (let d2 = dv(tc(s, i, 2)) in
        (d2 < 0) ? -1
        : (l == 3) ? (d0 * 100 + d1 * 10 + d2)
        : (let d3 = dv(tc(s, i, 3)) in
           (d3 < 0) ? -1
           : (l == 4) ? (d0 * 1000 + d1 * 100 + d2 * 10 + d3)
           : (let d4 = dv(tc(s, i, 4)) in
              (d4 < 0) ? -1
              : (l == 5) ? (d0 * 10000 + d1 * 1000 + d2 * 100 + d3 * 10 + d4)
              : (let d5 = dv(tc(s, i, 5)) in
                 (d5 < 0) ? -1
                 : (l == 6) ? (d0 * 100000 + d1 * 10000 + d2 * 1000 + d3 * 100 + d4 * 10 + d5)
                 : (let d6 = dv(tc(s, i, 6)) in
                    (d6 < 0) ? -1
                    : (let v = d0 * 1000000 + d1 * 100000 + d2 * 10000 + d3 * 1000 + d4 * 100 + d5 * 10 + d6 in
                       (v <= 1000000) ? v : -1)))))));

fn next_line(s:ints) -> ints =
  w(w(w(w(s, 5, 0), 11, 0), 12, 0), 0, 0);

// Validate completed line
fn validate_line_body(s:ints, ln:int) -> ints =
  let nt = r(s, 12) in
  (ln == 1)
    ? ((nt == 1 && eq3(s, 0, 112, 108, 121) == 1) ? next_line(s) : fail(s, 1))
  : (ln == 2)
    ? ((nt == 3 && eq6(s, 0, 102, 111, 114, 109, 97, 116) == 1
        && is_valid_fmt(s, 1) == 1 && eq3(s, 2, 49, 46, 48) == 1)
       ? next_line(w(s, 4, 1)) : fail(s, 5))
  : (nt == 0) ? fail(s, 12)
  : (eq6(s, 0, 102, 111, 114, 109, 97, 116) == 1) ? fail(s, 6)
  : (is_end_header(s, 0) == 1)
    ? ((nt != 1) ? fail(s, 12) : (r(s, 3) == 0) ? fail(s, 11) : w(w(s, 8, 0), 0, 26))
  : (eq7(s, 0, 99, 111, 109, 109, 101, 110, 116) == 1) ? next_line(s)
  : (eq8(s, 0, 111, 98, 106, 95, 105, 110, 102, 111) == 1) ? next_line(s)
  : (eq7(s, 0, 101, 108, 101, 109, 101, 110, 116) == 1)
    ? ((nt != 3 || tl(s, 1) == 0 || parse_count_1e6(s, 2) < 0)
       ? fail(s, 8) : next_line(w(s, 3, 1)))
  : (eq8(s, 0, 112, 114, 111, 112, 101, 114, 116, 121) == 1)
    ? ((r(s, 3) == 0) ? fail(s, 9)
       : (nt >= 2 && eq4(s, 1, 108, 105, 115, 116) == 1)
         ? ((nt == 5 && is_int_type(s, 2) == 1 && is_scalar_type(s, 3) == 1 && tl(s, 4) > 0)
            ? next_line(s) : fail(s, 10))
         : ((nt == 3 && is_scalar_type(s, 1) == 1 && tl(s, 2) > 0)
            ? next_line(s) : fail(s, 10)))
  : fail(s, 7);

fn step_validate(s:ints) -> ints =
  let ln = r(s, 2) + 1 in
  (ln > 64) ? fail(s, 3) : validate_line_body(w(s, 2, ln), ln);

// Single-use linear helpers for adding bytes while scanning a line
fn add_tok_start(s:ints, ll:int, nt:int) -> ints =
  (nt < 6) ? w(w(s, 3200 + nt * 2, ll), 3201 + nt * 2, 1) : s;

fn add_tok_cont(s:ints, nt:int) -> ints =
  let idx = 3201 + (nt - 1) * 2 in
  let v = r(s, idx) + 1 in
  (nt <= 6 && nt > 0) ? w(s, idx, v) : s;

fn __l_tok_branch(s1:ints, c:int, ll:int, nt:int, it:int) -> ints =
  (c == 32)
    ? ((it == 1) ? w(s1, 11, 0) : s1)
    : ((it == 0) ? w(w(add_tok_start(s1, ll, nt), 12, nt + 1), 11, 1) : add_tok_cont(s1, nt));

fn store_char_tok(s:ints, c:int, ll:int, p:int) -> ints =
  let nt = r(s, 12) in
  let it = r(s, 11) in
  __l_tok_branch(w(w(w(s, 3000 + ll, c), 5, ll + 1), 1, p + 1), c, ll, nt, it);

fn step_scan(s:ints) -> ints =
  let p = r(s, 1) in
  let blen = r(s, 10) in
  (p >= blen) ? fail(s, 4)
  : (let c = rb(s, p) in
     (c == 10) ? w(w(s, 1, p + 1), 0, 1)
     : (c == 13)
       ? ((p + 1 < blen && rb(s, p + 1) == 10) ? w(w(s, 1, p + 2), 0, 1) : fail(s, 2))
     : (c < 32 || c >= 127) ? fail(s, 2)
     : (let ll = r(s, 5) in
        (ll >= 120) ? fail(s, 7) : store_char_tok(s, c, ll, p)));

// Helper writers for building test buffers in s[2000..]
fn pb(s:ints, o:int, v:int) -> ints = w(s, 2000 + o, v);

fn emit1(s:ints, a:int) -> ints =
  let p = r(s, 13) in w(pb(s, p, a), 13, p + 1);

fn emit4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  let p = r(s, 13) in
  w(pb(pb(pb(pb(s, p, a), p + 1, b), p + 2, c), p + 3, d), 13, p + 4);

fn put_c4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn e_ply_lf(s:ints) -> ints = emit4(s, 112, 108, 121, 10);
fn e_ply_crlf(s:ints) -> ints =
  let p = r(s, 13) in w(pb(put_c4(s, p, 112, 108, 121, 13), p + 4, 10), 13, p + 5);

fn e_fmt_ascii(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 97) in
  let s3 = put_c4(s2, p + 8, 115, 99, 105, 105) in
  let s4 = put_c4(s3, p + 12, 32, 49, 46, 48) in
  w(pb(s4, p + 16, 10), 13, p + 17);

fn e_fmt_ascii_crlf(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 97) in
  let s3 = put_c4(s2, p + 8, 115, 99, 105, 105) in
  let s4 = put_c4(s3, p + 12, 32, 49, 46, 48) in
  w(pb(pb(s4, p + 16, 13), p + 17, 10), 13, p + 18);

fn e_fmt_ble(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 98) in
  let s3 = put_c4(s2, p + 8, 105, 110, 97, 114) in
  let s4 = put_c4(s3, p + 12, 121, 95, 108, 105) in
  let s5 = put_c4(s4, p + 16, 116, 116, 108, 101) in
  let s6 = put_c4(s5, p + 20, 95, 101, 110, 100) in
  let s7 = put_c4(s6, p + 24, 105, 97, 110, 32) in
  let s8 = put_c4(s7, p + 28, 49, 46, 48, 10) in
  w(s8, 13, p + 32);

fn e_fmt_bbe(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 98) in
  let s3 = put_c4(s2, p + 8, 105, 110, 97, 114) in
  let s4 = put_c4(s3, p + 12, 121, 95, 98, 105) in
  let s5 = put_c4(s4, p + 16, 103, 95, 101, 110) in
  let s6 = put_c4(s5, p + 20, 100, 105, 97, 110) in
  let s7 = put_c4(s6, p + 24, 32, 49, 46, 48) in
  w(pb(s7, p + 28, 10), 13, p + 29);

fn e_fmt_badname(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 98) in
  let s3 = put_c4(s2, p + 8, 105, 110, 97, 114) in
  let s4 = put_c4(s3, p + 12, 121, 32, 49, 46) in
  w(pb(pb(s4, p + 16, 48), p + 17, 10), 13, p + 18);

fn e_fmt_v2(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 102, 111, 114, 109) in
  let s2 = put_c4(s1, p + 4, 97, 116, 32, 97) in
  let s3 = put_c4(s2, p + 8, 115, 99, 105, 105) in
  let s4 = put_c4(s3, p + 12, 32, 50, 46, 48) in
  w(pb(s4, p + 16, 10), 13, p + 17);

fn e_elem_v3(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 108, 101, 109) in
  let s2 = put_c4(s1, p + 4, 101, 110, 116, 32) in
  let s3 = put_c4(s2, p + 8, 118, 32, 51, 10) in
  w(s3, 13, p + 12);

fn e_elem_v0(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 108, 101, 109) in
  let s2 = put_c4(s1, p + 4, 101, 110, 116, 32) in
  let s3 = put_c4(s2, p + 8, 118, 32, 48, 10) in
  w(s3, 13, p + 12);

fn e_elem_v3_crlf(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 108, 101, 109) in
  let s2 = put_c4(s1, p + 4, 101, 110, 116, 32) in
  let s3 = put_c4(s2, p + 8, 118, 32, 51, 13) in
  w(pb(s3, p + 12, 10), 13, p + 13);

fn e_elem_prefix(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 108, 101, 109) in
  let s2 = put_c4(s1, p + 4, 101, 110, 116, 32) in
  let s3 = pb(pb(s2, p + 8, 118), p + 9, 32) in
  w(s3, 13, p + 10);

fn e_prop_fx(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 112, 114, 111, 112) in
  let s2 = put_c4(s1, p + 4, 101, 114, 116, 121) in
  let s3 = put_c4(s2, p + 8, 32, 102, 108, 111) in
  let s4 = put_c4(s3, p + 12, 97, 116, 32, 120) in
  w(pb(s4, p + 16, 10), 13, p + 17);

fn e_prop_fx_crlf(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 112, 114, 111, 112) in
  let s2 = put_c4(s1, p + 4, 101, 114, 116, 121) in
  let s3 = put_c4(s2, p + 8, 32, 102, 108, 111) in
  let s4 = put_c4(s3, p + 12, 97, 116, 32, 120) in
  w(pb(pb(s4, p + 16, 13), p + 17, 10), 13, p + 18);

fn e_prop_prefix(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 112, 114, 111, 112) in
  let s2 = put_c4(s1, p + 4, 101, 114, 116, 121) in
  w(pb(s2, p + 8, 32), 13, p + 9);

fn e_end(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 110, 100, 95) in
  let s2 = put_c4(s1, p + 4, 104, 101, 97, 100) in
  w(pb(pb(pb(s2, p + 8, 101), p + 9, 114), p + 10, 10), 13, p + 11);

fn e_end_crlf(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 101, 110, 100, 95) in
  let s2 = put_c4(s1, p + 4, 104, 101, 97, 100) in
  w(put_c4(s2, p + 8, 101, 114, 13, 10), 13, p + 12);

fn e_comment(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 99, 111, 109, 109) in
  let s2 = put_c4(s1, p + 4, 101, 110, 116, 32) in
  w(pb(pb(s2, p + 8, 99), p + 9, 10), 13, p + 10);

fn e_obj_info(s:ints) -> ints =
  let p = r(s, 13) in
  let s1 = put_c4(s, p, 111, 98, 106, 95) in
  let s2 = put_c4(s1, p + 4, 105, 110, 102, 111) in
  w(pb(pb(pb(s2, p + 8, 32), p + 9, 120), p + 10, 10), 13, p + 11);

// Emit ASCII word helpers
fn e_sp(s:ints) -> ints = emit1(s, 32);
fn e_lf(s:ints) -> ints = emit1(s, 10);
fn e_x(s:ints) -> ints = emit1(s, 120);

fn e_1e6(s:ints) -> ints =
  let p = r(s, 13) in
  w(pb(pb(pb(put_c4(s, p, 49, 48, 48, 48), p + 4, 48), p + 5, 48), p + 6, 48), 13, p + 7);

fn e_1e6p1(s:ints) -> ints =
  let p = r(s, 13) in
  w(pb(pb(pb(put_c4(s, p, 49, 48, 48, 48), p + 4, 48), p + 5, 48), p + 6, 49), 13, p + 7);

fn e_prop_t_x(s:ints, a:int, b:int, c:int, d:int) -> ints =
  let p = r(s, 13) in
  let s1 = e_prop_prefix(s) in
  let s2 = put_c4(s1, p + 9, a, b, c, d) in
  w(pb(pb(pb(s2, p + 13, 32), p + 14, 120), p + 15, 10), 13, p + 16);

fn e_str3(s:ints, a:int, b:int, c:int) -> ints =
  let p = r(s, 13) in w(pb(pb(pb(s, p, a), p + 1, b), p + 2, c), 13, p + 3);
fn e_str4(s:ints, a:int, b:int, c:int, d:int) -> ints = emit4(s, a, b, c, d);
fn e_str5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints =
  let p = r(s, 13) in w(pb(put_c4(s, p, a, b, c, d), p + 4, e), 13, p + 5);
fn e_str6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  let p = r(s, 13) in w(pb(pb(put_c4(s, p, a, b, c, d), p + 4, e), p + 5, f), 13, p + 6);
fn e_str7(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints =
  let p = r(s, 13) in w(pb(pb(pb(put_c4(s, p, a, b, c, d), p + 4, e), p + 5, f), p + 6, g), 13, p + 7);

fn e_char(s:ints) -> ints = e_str4(s, 99, 104, 97, 114);
fn e_uchar(s:ints) -> ints = e_str5(s, 117, 99, 104, 97, 114);
fn e_short(s:ints) -> ints = e_str5(s, 115, 104, 111, 114, 116);
fn e_ushort(s:ints) -> ints = e_str6(s, 117, 115, 104, 111, 114, 116);
fn e_int(s:ints) -> ints = e_str3(s, 105, 110, 116);
fn e_uint(s:ints) -> ints = e_str4(s, 117, 105, 110, 116);
fn e_float(s:ints) -> ints = e_str5(s, 102, 108, 111, 97, 116);
fn e_double(s:ints) -> ints = e_str6(s, 100, 111, 117, 98, 108, 101);
fn e_int8(s:ints) -> ints = e_str4(s, 105, 110, 116, 56);
fn e_uint8(s:ints) -> ints = e_str5(s, 117, 105, 110, 116, 56);
fn e_int16(s:ints) -> ints = e_str5(s, 105, 110, 116, 49, 54);
fn e_uint16(s:ints) -> ints = e_str6(s, 117, 105, 110, 116, 49, 54);
fn e_int32(s:ints) -> ints = e_str5(s, 105, 110, 116, 51, 50);
fn e_uint32(s:ints) -> ints = e_str6(s, 117, 105, 110, 116, 51, 50);
fn e_float32(s:ints) -> ints = e_str7(s, 102, 108, 111, 97, 116, 51, 50);
fn e_float64(s:ints) -> ints = e_str7(s, 102, 108, 111, 97, 116, 54, 52);

fn e_list_prefix(s:ints) -> ints = e_str5(e_prop_prefix(s), 108, 105, 115, 116, 32);
fn e_p_end(s:ints) -> ints = e_lf(e_x(e_sp(s)));

fn e_base_ok(s:ints) -> ints = e_elem_v3(e_fmt_ascii(e_ply_lf(s)));
fn e_start_parse(s:ints) -> ints =
  let len = r(s, 13) in
  w(w(w(w(w(w(w(w(w(s, 10, len), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 11, 0), 12, 0), 0, 0);

// Generator state for 64-line (valid) and 65-line (invalid) cases
fn step_gen_lines(s:ints) -> ints =
  let rem = r(s, 6) in
  (rem > 0) ? w(e_comment(s), 6, rem - 1)
  : e_start_parse(e_end(s));

// Case builders (Group A: 0..13 valid)
fn load_a(s:ints, cid:int) -> ints =
  (cid == 0) ? e_start_parse(e_end(e_prop_fx(e_base_ok(s))))
  : (cid == 1) ? e_start_parse(e_end(e_prop_fx(e_elem_v3(e_fmt_ble(e_ply_lf(s))))))
  : (cid == 2) ? e_start_parse(e_end(e_prop_fx(e_elem_v3(e_fmt_bbe(e_ply_lf(s))))))
  : (cid == 3) ? e_start_parse(e_end_crlf(e_prop_fx_crlf(e_elem_v3_crlf(e_fmt_ascii_crlf(e_ply_crlf(s))))))
  : (cid == 4) ? e_start_parse(e_end(e_prop_fx(e_elem_v3(e_obj_info(e_comment(e_fmt_ascii(e_ply_lf(s))))))))
  : (cid == 5) ? e_start_parse(e_end(e_p_end(e_int(e_sp(e_uchar(e_list_prefix(e_elem_v3(e_prop_fx(e_base_ok(s))))))))))
  : (cid == 6) ? e_start_parse(e_end(e_prop_fx(e_elem_v0(e_fmt_ascii(e_ply_lf(s))))))
  : (cid == 7) ? e_start_parse(e_end(e_prop_fx(e_lf(e_1e6(e_elem_prefix(e_fmt_ascii(e_ply_lf(s))))))))
  : (cid == 8) ?
      e_start_parse(e_end(e_p_end(e_double(e_prop_prefix(e_p_end(e_float(e_prop_prefix(e_p_end(e_uint(e_prop_prefix(e_p_end(e_int(e_prop_prefix(e_p_end(e_ushort(e_prop_prefix(e_p_end(e_short(e_prop_prefix(e_p_end(e_uchar(e_prop_prefix(e_p_end(e_char(e_prop_prefix(e_base_ok(s)))))))))))))))))))))))))))
  : (cid == 9) ?
      e_start_parse(e_end(e_p_end(e_float64(e_prop_prefix(e_p_end(e_float32(e_prop_prefix(e_p_end(e_uint32(e_prop_prefix(e_p_end(e_int32(e_prop_prefix(e_p_end(e_uint16(e_prop_prefix(e_p_end(e_int16(e_prop_prefix(e_p_end(e_uint8(e_prop_prefix(e_p_end(e_int8(e_prop_prefix(e_base_ok(s)))))))))))))))))))))))))))
  : (cid == 10) ? e_start_parse(e_end(e_p_end(e_float32(e_sp(e_uint16(e_list_prefix(e_base_ok(s))))))))
  : (cid == 11) ? e_start_parse(e_end(e_p_end(e_uint8(e_sp(e_int32(e_list_prefix(e_base_ok(s))))))))
  : (cid == 12) ? w(w(e_base_ok(s), 6, 60), 0, 25) // 3 + 60 + 1(end_header) = 64 lines OK
  : e_start_parse(e_str4(e_end(e_prop_fx(e_base_ok(s))), 49, 32, 50, 10)); // trailing payload

// Case builders (Group B: 14..27 framing/control/format/directive)
fn load_b(s:ints, cid:int) -> ints =
  (cid == 14) ? e_start_parse(e_end(e_elem_v3(e_fmt_ascii(e_lf(e_str3(s, 111, 98, 106))))))
  : (cid == 15) ? e_start_parse(e_end(e_elem_v3(e_fmt_ascii(e_lf(emit4(s, 112, 108, 10, 10))))))
  : (cid == 16) ? e_start_parse(e_end(e_elem_v3(e_fmt_ascii(e_lf(e_str5(s, 112, 108, 121, 32, 120))))))
  : (cid == 17) ? e_start_parse(e_end(e_elem_v3(e_fmt_ascii(emit4(s, 112, 108, 121, 13)))))
  : (cid == 18) ? e_start_parse(e_end(emit1(e_base_ok(s), 0)))
  : (cid == 19) ? e_start_parse(e_end(emit1(e_base_ok(s), 9)))
  : (cid == 20) ? e_start_parse(e_end(emit1(e_base_ok(s), 128)))
  : (cid == 21) ? w(w(e_base_ok(s), 6, 61), 0, 25) // 3 + 61 + 1 = 65 lines -> err 3
  : (cid == 22) ? e_start_parse(e_prop_fx(e_base_ok(s))) // missing end_header -> err 4
  : (cid == 23) ? e_start_parse(e_end(e_elem_v3(e_fmt_badname(e_ply_lf(s))))) // err 5
  : (cid == 24) ? e_start_parse(e_end(e_elem_v3(e_fmt_v2(e_ply_lf(s))))) // err 5
  : (cid == 25) ? e_start_parse(e_end(e_elem_v3(e_fmt_ascii(e_comment(e_ply_lf(s)))))) // err 5
  : (cid == 26) ? e_start_parse(e_end(e_fmt_ascii(e_base_ok(s)))) // dup format -> err 6
  : e_start_parse(e_end(e_lf(e_str3(e_base_ok(s), 102, 111, 111)))); // unknown directive -> err 7

// Case builders (Group C: 28..41 element/property/anti-bomb)
fn load_c(s:ints, cid:int) -> ints =
  (cid == 28) ? e_start_parse(e_end(e_prop_fx(e_lf(e_1e6p1(e_elem_prefix(e_fmt_ascii(e_ply_lf(s)))))))) // err 8
  : (cid == 29) ? e_start_parse(e_end(e_prop_fx(e_lf(e_str4(e_str4(e_elem_prefix(e_fmt_ascii(e_ply_lf(s))), 57, 57, 57, 57), 57, 57, 57, 57))))) // err 8
  : (cid == 30) ? e_start_parse(e_end(e_prop_fx(e_lf(e_str3(e_elem_prefix(e_fmt_ascii(e_ply_lf(s))), 45, 53, 32))))) // err 8
  : (cid == 31) ? e_start_parse(e_end(e_prop_fx(e_lf(e_str3(e_elem_prefix(e_fmt_ascii(e_ply_lf(s))), 97, 98, 99))))) // err 8
  : (cid == 32) ? e_start_parse(e_end(e_prop_fx(e_lf(e_str7(e_fmt_ascii(e_ply_lf(s)), 101, 108, 101, 109, 101, 110, 116))))) // err 8
  : (cid == 33) ? e_start_parse(e_end(e_prop_fx(e_lf(e_str5(e_elem_prefix(e_fmt_ascii(e_ply_lf(s))), 51, 32, 52, 32, 53))))) // err 8
  : (cid == 34) ? e_start_parse(e_end(e_elem_v3(e_prop_fx(e_fmt_ascii(e_ply_lf(s)))))) // orphan property -> err 9
  : (cid == 35) ? e_start_parse(e_end(e_elem_v3(e_p_end(e_int(e_sp(e_uchar(e_list_prefix(e_fmt_ascii(e_ply_lf(s)))))))))) // orphan list -> err 9
  : (cid == 36) ? e_start_parse(e_end(e_p_end(e_str6(e_prop_prefix(e_base_ok(s)), 115, 116, 114, 105, 110, 103)))) // string -> err 10
  : (cid == 37) ? e_start_parse(e_end(e_lf(e_float(e_prop_prefix(e_base_ok(s)))))) // missing name -> err 10
  : (cid == 38) ? e_start_parse(e_end(e_p_end(e_int(e_sp(e_float(e_list_prefix(e_base_ok(s)))))))) // list float count -> err 10
  : (cid == 39) ? e_start_parse(e_end(e_p_end(e_str4(e_sp(e_uchar(e_list_prefix(e_base_ok(s)))), 98, 111, 111, 108)))) // list bool item -> err 10
  : (cid == 40) ? e_start_parse(e_end(e_lf(e_int(e_sp(e_uchar(e_list_prefix(e_base_ok(s)))))))) // list missing name -> err 10
  : e_start_parse(e_end(e_fmt_ascii(e_ply_lf(s)))); // zero elements -> err 11

fn expected_err(cid:int) -> int =
  (cid <= 13) ? 0
  : (cid <= 16) ? 1
  : (cid <= 20) ? 2
  : (cid == 21) ? 3
  : (cid == 22) ? 4
  : (cid <= 25) ? 5
  : (cid == 26) ? 6
  : (cid == 27) ? 7
  : (cid <= 33) ? 8
  : (cid <= 35) ? 9
  : (cid <= 40) ? 10
  : 11;

fn __l_dispatch_load(s0:ints, cid:int) -> ints =
  (cid < 14) ? load_a(s0, cid)
  : (cid < 28) ? load_b(s0, cid)
  : load_c(s0, cid);

fn step_load(s:ints) -> ints =
  let cid = r(s, 9) in
  (cid >= 42) ? w(s, 0, 28)
  : __l_dispatch_load(w(w(s, 13, 0), 8, 0), cid);

fn step_case_done(s:ints) -> ints =
  let cid = r(s, 9) in
  let got = r(s, 8) in
  let exp = expected_err(cid) in
  let ok = (got == exp) ? 1 : 0 in
  let p_cnt = r(s, 7938) + ok in
  let f_cnt = r(s, 7939) + (1 - ok) in
  w(w(w(w(w(w(s, 7944 + cid, ok), 7986 + cid, got), 7938, p_cnt), 7939, f_cnt), 9, cid + 1), 0, 27);

fn step(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? step_load(s)
  : (m == 26) ? step_case_done(s)
  : (m == 25) ? step_gen_lines(s)
  : (m == 0) ? step_scan(s)
  : (m == 1) ? step_validate(s)
  : s;

fn init_and_run(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7938, 0), 7939, 0), 7940, 1), 7941, 1), 7942, 1), 7943, 1347176755) in
  let s2 = w(w(s1, 9, 0), 0, 27) in
  iterate(step, 40000, s2);

fn main(s:ints) -> ints = init_and_run(s);
