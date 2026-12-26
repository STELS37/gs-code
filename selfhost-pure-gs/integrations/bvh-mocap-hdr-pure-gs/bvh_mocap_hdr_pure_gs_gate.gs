// Biovision BVH Motion-Capture Header & Frame-Count Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input BVH ASCII bytes (0..255)
//   s[1024..1045] : parser state & outputs
//     1024=err, 1025=saw_hierarchy, 1026=saw_root, 1027=saw_offset,
//     1028=saw_channels, 1029=saw_motion, 1030=saw_frames, 1031=saw_frametime,
//     1032=brace_depth, 1033=open_braces, 1034=close_braces, 1035=frames,
//     1036=line_start, 1037=in_len, 1038=joint_count, 1039=end_site_count,
//     1040=bad_ctrl, 1041=brace_underflow, 1042=frametime_ok, 1043=frames_bad,
//     1044=seen_first_tok, 1045=unclosed_at_motion
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, motion_ok, abi_ver=1, magic=0x42564831)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0  = OK
//   1  = empty or truncated input (< 32 B)
//   2  = non-printable / control character
//   3  = missing "HIERARCHY" header at start
//   4  = missing "ROOT " node
//   5  = brace underflow ("}" when depth == 0)
//   6  = unclosed brace block (depth != 0)
//   7  = missing "OFFSET"
//   8  = missing "CHANNELS"
//   9  = missing "MOTION"
//   10 = missing "Frames:"
//   11 = invalid or zero "Frames:"
//   12 = missing or invalid "Frame Time:"

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn b_at(s:ints, i:int, n:int) -> int = (i >= 0 && i < n) ? r(s, i) : -1;

fn is_space(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_ws_or_eof(c:int) -> int = (c == -1 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_printable(c:int) -> int =
  (c == 9 || c == 10 || c == 13 || (c >= 32 && c <= 126)) ? 1 : 0;

// ---------------------------------------------------------------------------
// Keyword matchers (pure reads, zero mutation)
// ---------------------------------------------------------------------------
fn m_hierarchy(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 72 && b_at(s, i+1, n) == 73 && b_at(s, i+2, n) == 69 &&
   b_at(s, i+3, n) == 82 && b_at(s, i+4, n) == 65 && b_at(s, i+5, n) == 82 &&
   b_at(s, i+6, n) == 67 && b_at(s, i+7, n) == 72 && b_at(s, i+8, n) == 89 &&
   is_ws_or_eof(b_at(s, i+9, n)) == 1) ? 1 : 0;

fn m_root(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 82 && b_at(s, i+1, n) == 79 && b_at(s, i+2, n) == 79 &&
   b_at(s, i+3, n) == 84 && is_space(b_at(s, i+4, n)) == 1) ? 1 : 0;

fn m_joint(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 74 && b_at(s, i+1, n) == 79 && b_at(s, i+2, n) == 73 &&
   b_at(s, i+3, n) == 78 && b_at(s, i+4, n) == 84 && is_space(b_at(s, i+5, n)) == 1) ? 1 : 0;

fn m_end_site(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 69 && b_at(s, i+1, n) == 110 && b_at(s, i+2, n) == 100 &&
   b_at(s, i+3, n) == 32 && b_at(s, i+4, n) == 83 && b_at(s, i+5, n) == 105 &&
   b_at(s, i+6, n) == 116 && b_at(s, i+7, n) == 101 &&
   (is_ws_or_eof(b_at(s, i+8, n)) == 1 || b_at(s, i+8, n) == 123)) ? 1 : 0;

fn m_offset(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 79 && b_at(s, i+1, n) == 70 && b_at(s, i+2, n) == 70 &&
   b_at(s, i+3, n) == 83 && b_at(s, i+4, n) == 69 && b_at(s, i+5, n) == 84 &&
   is_space(b_at(s, i+6, n)) == 1) ? 1 : 0;

fn m_channels(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 67 && b_at(s, i+1, n) == 72 && b_at(s, i+2, n) == 65 &&
   b_at(s, i+3, n) == 78 && b_at(s, i+4, n) == 78 && b_at(s, i+5, n) == 69 &&
   b_at(s, i+6, n) == 76 && b_at(s, i+7, n) == 83 && is_space(b_at(s, i+8, n)) == 1) ? 1 : 0;

fn m_motion(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 77 && b_at(s, i+1, n) == 79 && b_at(s, i+2, n) == 84 &&
   b_at(s, i+3, n) == 73 && b_at(s, i+4, n) == 79 && b_at(s, i+5, n) == 78 &&
   is_ws_or_eof(b_at(s, i+6, n)) == 1) ? 1 : 0;

fn m_frames(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 70 && b_at(s, i+1, n) == 114 && b_at(s, i+2, n) == 97 &&
   b_at(s, i+3, n) == 109 && b_at(s, i+4, n) == 101 && b_at(s, i+5, n) == 115 &&
   b_at(s, i+6, n) == 58) ? 1 : 0;

fn m_frametime(s:ints, i:int, n:int) -> int =
  (b_at(s, i, n) == 70 && b_at(s, i+1, n) == 114 && b_at(s, i+2, n) == 97 &&
   b_at(s, i+3, n) == 109 && b_at(s, i+4, n) == 101 && b_at(s, i+5, n) == 32 &&
   b_at(s, i+6, n) == 84 && b_at(s, i+7, n) == 105 && b_at(s, i+8, n) == 109 &&
   b_at(s, i+9, n) == 101 && b_at(s, i+10, n) == 58) ? 1 : 0;

// ---------------------------------------------------------------------------
// Small linear numeric helpers (no nested iterate, no eager ternary ints_set)
// ---------------------------------------------------------------------------
fn skip_sp1(s:ints, p:int, n:int) -> int = is_space(b_at(s, p, n)) == 1 ? p + 1 : p;
fn skip_sp4(s:ints, p:int, n:int) -> int =
  let p1 = skip_sp1(s, p, n) in
  let p2 = skip_sp1(s, p1, n) in
  let p3 = skip_sp1(s, p2, n) in
  skip_sp1(s, p3, n);

fn parse_frames_val(s:ints, p:int, n:int) -> ints =
  let q = skip_sp4(s, p, n) in
  let c0 = b_at(s, q, n) in
  let d0 = is_digit(c0) in
  let v0 = d0 == 1 ? (c0 - 48) : 0 in
  let c1 = d0 == 1 ? b_at(s, q+1, n) : -1 in
  let d1 = is_digit(c1) in
  let v1 = d1 == 1 ? (v0 * 10 + (c1 - 48)) : v0 in
  let c2 = d1 == 1 ? b_at(s, q+2, n) : -1 in
  let d2 = is_digit(c2) in
  let v2 = d2 == 1 ? (v1 * 10 + (c2 - 48)) : v1 in
  let c3 = d2 == 1 ? b_at(s, q+3, n) : -1 in
  let d3 = is_digit(c3) in
  let v3 = d3 == 1 ? (v2 * 10 + (c3 - 48)) : v2 in
  let c4 = d3 == 1 ? b_at(s, q+4, n) : -1 in
  let d4 = is_digit(c4) in
  let v4 = d4 == 1 ? (v3 * 10 + (c4 - 48)) : v3 in
  let c5 = d4 == 1 ? b_at(s, q+5, n) : -1 in
  let d5 = is_digit(c5) in
  let v5 = d5 == 1 ? (v4 * 10 + (c5 - 48)) : v4 in
  let c6 = d5 == 1 ? b_at(s, q+6, n) : -1 in
  let d6 = is_digit(c6) in
  let v6 = d6 == 1 ? (v5 * 10 + (c6 - 48)) : v5 in
  let end_pos = q + d0 + d1 + d2 + d3 + d4 + d5 + d6 in
  let ec = b_at(s, end_pos, n) in
  let bad = (d0 == 0 || is_ws_or_eof(ec) == 0 || v6 < 1) ? 1 : 0 in
  w(w(w(s, 1030, 1), 1035, v6), 1043, bad);

fn parse_frametime_val(s:ints, p:int, n:int) -> ints =
  let q = skip_sp4(s, p, n) in
  let c0 = b_at(s, q, n) in
  let c1 = b_at(s, q+1, n) in
  let ok = (is_digit(c0) == 1 || (c0 == 46 && is_digit(c1) == 1)) ? 1 : 0 in
  w(w(s, 1031, 1), 1042, ok);

// ---------------------------------------------------------------------------
// Single-pass flat scanner step (s[1024..1045])
// ---------------------------------------------------------------------------
fn set_bad_ctrl(s:ints, c:int) -> ints =
  is_printable(c) == 0 ? w(s, 1040, 1) : s;

fn set_open_brace(s:ints) -> ints =
  w(w(s, 1032, r(s, 1032) + 1), 1033, r(s, 1033) + 1);

fn set_close_brace(s:ints) -> ints =
  let d = r(s, 1032) - 1 in
  let uf = d < 0 ? 1 : r(s, 1041) in
  w(w(w(s, 1032, d), 1034, r(s, 1034) + 1), 1041, uf);

fn upd_braces(s:ints, c:int) -> ints =
  c == 123 ? set_open_brace(s) :
  (c == 125 ? set_close_brace(s) : s);

fn mark_hierarchy(s:ints) -> ints =
  r(s, 1044) == 0 ? w(s, 1025, 1) : s;

fn mark_root(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1026, 1) : s;

fn mark_joint(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1038, r(s, 1038) + 1) : s;

fn mark_end_site(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1039, r(s, 1039) + 1) : s;

fn mark_offset(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1027, 1) : s;

fn mark_channels(s:ints) -> ints =
  r(s, 1029) == 0 ? w(s, 1028, 1) : s;

fn mark_motion(s:ints) -> ints =
  let u = r(s, 1032) != 0 ? 1 : r(s, 1045) in
  w(w(s, 1029, 1), 1045, u);

fn mark_frames(s:ints, i:int, n:int) -> ints =
  r(s, 1029) == 1 ? parse_frames_val(s, i + 7, n) : s;

fn mark_frametime(s:ints, i:int, n:int) -> ints =
  r(s, 1029) == 1 ? parse_frametime_val(s, i + 11, n) : s;

fn check_line_tok(s:ints, i:int, n:int) -> ints =
  m_hierarchy(s, i, n) == 1 ? mark_hierarchy(s) :
  (m_root(s, i, n) == 1 ? mark_root(s) :
  (m_joint(s, i, n) == 1 ? mark_joint(s) :
  (m_end_site(s, i, n) == 1 ? mark_end_site(s) :
  (m_offset(s, i, n) == 1 ? mark_offset(s) :
  (m_channels(s, i, n) == 1 ? mark_channels(s) :
  (m_motion(s, i, n) == 1 ? mark_motion(s) :
  (m_frames(s, i, n) == 1 ? mark_frames(s, i, n) :
  (m_frametime(s, i, n) == 1 ? mark_frametime(s, i, n) : s))))))));

fn on_non_ws(s:ints, i:int, n:int) -> ints =
  let s1 = r(s, 1036) == 1 ? check_line_tok(s, i, n) : s in
  w(w(s1, 1036, 0), 1044, 1);

fn upd_tok_and_ls(s:ints, i:int, n:int, c:int) -> ints =
  is_eol(c) == 1 ? w(s, 1036, 1) :
  (is_space(c) == 1 ? s : on_non_ws(s, i, n));

fn scan_step(s:ints, i:int, n:int) -> ints =
  let c = r(s, i) in
  let s1 = set_bad_ctrl(s, c) in
  let s2 = upd_braces(s1, c) in
  upd_tok_and_ls(s2, i, n, c);

fn init_parser(s:ints, n:int) -> ints =
  w(w(zero_range(s, 1024, 24), 1036, 1), 1037, n);

fn finalize_err(s:ints, n:int) -> ints =
  let e =
    n < 32 ? 1 :
    (r(s, 1040) != 0 ? 2 :
    (r(s, 1025) == 0 ? 3 :
    (r(s, 1026) == 0 ? 4 :
    (r(s, 1041) != 0 ? 5 :
    ((r(s, 1032) != 0 || r(s, 1045) != 0) ? 6 :
    (r(s, 1027) == 0 ? 7 :
    (r(s, 1028) == 0 ? 8 :
    (r(s, 1029) == 0 ? 9 :
    (r(s, 1030) == 0 ? 10 :
    (r(s, 1043) != 0 ? 11 :
    ((r(s, 1031) == 0 || r(s, 1042) == 0) ? 12 : 0))))))))))) in
  w(s, 1024, e);

fn parse_bvh(s:ints, n:int) -> ints =
  finalize_err(iterate(scan_step, n, init_parser(s, n), n), n);

// ---------------------------------------------------------------------------
// Test buffer builders (pure ASCII writes into s[0..511])
// ---------------------------------------------------------------------------
fn ch(s:ints, p:int, c:int) -> ints = w(s, p, c);
fn nl(s:ints, p:int) -> ints = w(s, p, 10);
fn crlf(s:ints, p:int) -> ints = w(w(s, p, 13), p+1, 10);

fn wr_HIERARCHY(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, p, 72), p+1, 73), p+2, 69), p+3, 82), p+4, 65), p+5, 82), p+6, 67), p+7, 72), p+8, 89);

fn wr_hierarchy_lc(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, p, 104), p+1, 105), p+2, 101), p+3, 114), p+4, 97), p+5, 114), p+6, 99), p+7, 104), p+8, 121);

fn wr_ROOT_H(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s, p, 82), p+1, 79), p+2, 79), p+3, 84), p+4, 32), p+5, 72);

fn wr_JOINT_S(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(s, p, 74), p+1, 79), p+2, 73), p+3, 78), p+4, 84), p+5, 32), p+6, 83);

fn wr_EndSite(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(s, p, 69), p+1, 110), p+2, 100), p+3, 32), p+4, 83), p+5, 105), p+6, 116), p+7, 101);

fn wr_OFFSET_0(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, p, 79), p+1, 70), p+2, 70), p+3, 83), p+4, 69), p+5, 84), p+6, 32), p+7, 48), p+8, 32);

fn wr_CHANNELS_3(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s, p, 67), p+1, 72), p+2, 65), p+3, 78), p+4, 78), p+5, 69), p+6, 76), p+7, 83), p+8, 32), p+9, 51);

fn wr_MOTION(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s, p, 77), p+1, 79), p+2, 84), p+3, 73), p+4, 79), p+5, 78);

fn wr_Frames(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(s, p, 70), p+1, 114), p+2, 97), p+3, 109), p+4, 101), p+5, 115), p+6, 58), p+7, 32);

fn wr_FrameTime(s:ints, p:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s, p, 70), p+1, 114), p+2, 97), p+3, 109), p+4, 101), p+5, 32), p+6, 84), p+7, 105), p+8, 109), p+9, 101), p+10, 58), p+11, 32);

fn wr_ft_val(s:ints, p:int) -> ints =
  w(w(w(w(s, p, 48), p+1, 46), p+2, 48), p+3, 51);

fn put_valid_min(s:ints) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = nl(wr_HIERARCHY(s0, 0), 9) in
  let s2 = nl(wr_ROOT_H(s1, 10), 16) in
  let s3 = nl(ch(s2, 17, 123), 18) in
  let s4 = nl(wr_OFFSET_0(s3, 19), 28) in
  let s5 = nl(wr_CHANNELS_3(s4, 29), 39) in
  let s6 = nl(ch(s5, 40, 125), 41) in
  let s7 = nl(wr_MOTION(s6, 42), 48) in
  let s8 = nl(ch(wr_Frames(s7, 49), 57, 49), 58) in
  nl(wr_ft_val(wr_FrameTime(s8, 59), 71), 75);

fn put_valid_multi(s:ints) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = nl(wr_HIERARCHY(s0, 0), 9) in
  let s2 = nl(wr_ROOT_H(s1, 10), 16) in
  let s3 = nl(ch(s2, 17, 123), 18) in
  let s4 = nl(wr_OFFSET_0(s3, 19), 28) in
  let s5 = nl(wr_CHANNELS_3(s4, 29), 39) in
  let s6 = nl(wr_JOINT_S(s5, 40), 47) in
  let s7 = nl(ch(s6, 48, 123), 49) in
  let s8 = nl(wr_OFFSET_0(s7, 50), 59) in
  let s9 = nl(wr_EndSite(s8, 60), 68) in
  let s10 = nl(ch(s9, 69, 123), 70) in
  let s11 = nl(wr_OFFSET_0(s10, 71), 80) in
  let s12 = nl(ch(s11, 81, 125), 82) in
  let s13 = nl(ch(s12, 83, 125), 84) in
  let s14 = nl(ch(s13, 85, 125), 86) in
  let s15 = nl(wr_MOTION(s14, 87), 93) in
  let s16 = nl(w(w(w(wr_Frames(s15, 94), 102, 49), 103, 50), 104, 48), 105) in
  nl(wr_ft_val(wr_FrameTime(s16, 106), 118), 122);

fn put_valid_crlf_ws(s:ints) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = w(w(s0, 0, 10), 1, 32) in
  let s2 = crlf(wr_HIERARCHY(s1, 2), 11) in
  let s3 = crlf(wr_ROOT_H(s2, 13), 19) in
  let s4 = crlf(ch(s3, 21, 123), 22) in
  let s5 = crlf(wr_OFFSET_0(s4, 24), 33) in
  let s6 = crlf(wr_CHANNELS_3(s5, 35), 45) in
  let s7 = crlf(ch(s6, 47, 125), 48) in
  let s8 = crlf(wr_MOTION(s7, 50), 56) in
  let s9 = crlf(ch(wr_Frames(s8, 58), 66, 55), 67) in
  crlf(wr_ft_val(wr_FrameTime(s9, 69), 81), 85);

fn chk_eq(s:ints, idx:int, slot:int, expect:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-Test Vectors (groups h0, h1, g0, g1)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  let s0 = chk_eq(parse_bvh(put_valid_min(s), 76), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 1) in
  let s2 = chk_eq(s1, 2, 1026, 1) in
  let s3 = chk_eq(s2, 3, 1027, 1) in
  let s4 = chk_eq(s3, 4, 1028, 1) in
  let s5 = chk_eq(s4, 5, 1029, 1) in
  let s6 = chk_eq(s5, 6, 1030, 1) in
  let s7 = chk_eq(s6, 7, 1031, 1) in
  let s8 = chk_eq(s7, 8, 1032, 0) in
  let s9 = chk_eq(s8, 9, 1033, 1) in
  let s10 = chk_eq(s9, 10, 1034, 1) in
  chk_eq(s10, 11, 1035, 1);

fn run_h1(s:ints) -> ints =
  let s12 = chk_eq(parse_bvh(put_valid_multi(s), 123), 12, 1024, 0) in
  let s13 = chk_eq(s12, 13, 1033, 3) in
  let s14 = chk_eq(s13, 14, 1034, 3) in
  let s15 = chk_eq(s14, 15, 1035, 120) in
  let s16 = chk_eq(s15, 16, 1038, 1) in
  let s17 = chk_eq(s16, 17, 1039, 1) in
  let s18 = chk_eq(parse_bvh(put_valid_crlf_ws(s17), 87), 18, 1024, 0) in
  let s19 = chk_eq(s18, 19, 1035, 7) in
  let s20 = chk_eq(parse_bvh(zero_range(s19, 0, 16), 0), 20, 1024, 1) in
  let s21 = chk_eq(parse_bvh(put_valid_min(s20), 31), 21, 1024, 1) in
  let s22 = chk_eq(parse_bvh(w(put_valid_min(s21), 0, 88), 76), 22, 1024, 3) in
  chk_eq(parse_bvh(wr_hierarchy_lc(put_valid_min(s22), 0), 76), 23, 1024, 3);

fn run_g0(s:ints) -> ints =
  let s24 = chk_eq(parse_bvh(w(put_valid_min(s), 10, 88), 76), 24, 1024, 4) in
  let s25 = chk_eq(parse_bvh(w(w(put_valid_min(s24), 17, 125), 40, 123), 76), 25, 1024, 5) in
  let s26 = chk_eq(parse_bvh(w(put_valid_min(s25), 40, 32), 76), 26, 1024, 6) in
  let s27 = chk_eq(parse_bvh(w(put_valid_min(s26), 18, 123), 76), 27, 1024, 6) in
  let s28 = chk_eq(parse_bvh(w(put_valid_min(s27), 19, 88), 76), 28, 1024, 7) in
  let s29 = chk_eq(parse_bvh(w(put_valid_min(s28), 29, 88), 76), 29, 1024, 8) in
  let s30 = chk_eq(parse_bvh(w(put_valid_min(s29), 42, 88), 76), 30, 1024, 9) in
  let s31 = chk_eq(parse_bvh(w(put_valid_min(s30), 49, 88), 76), 31, 1024, 10) in
  let s32 = chk_eq(parse_bvh(w(put_valid_min(s31), 57, 48), 76), 32, 1024, 11) in
  let s33 = chk_eq(parse_bvh(w(put_valid_min(s32), 57, 97), 76), 33, 1024, 11) in
  chk_eq(parse_bvh(w(put_valid_min(s33), 57, 45), 76), 34, 1024, 11);

fn run_g1(s:ints) -> ints =
  let s35 = chk_eq(parse_bvh(w(put_valid_min(s), 57, 32), 76), 35, 1024, 11) in
  let s36 = chk_eq(parse_bvh(w(put_valid_min(s35), 59, 88), 76), 36, 1024, 12) in
  let s37 = chk_eq(parse_bvh(w(w(put_valid_min(s36), 71, 97), 72, 98), 76), 37, 1024, 12) in
  let s38 = chk_eq(parse_bvh(w(w(w(w(put_valid_min(s37), 71, 32), 72, 32), 73, 32), 74, 32), 76), 38, 1024, 12) in
  let s39 = chk_eq(parse_bvh(w(put_valid_min(s38), 16, 0), 76), 39, 1024, 2) in
  let s40 = chk_eq(parse_bvh(w(put_valid_min(s39), 16, 7), 76), 40, 1024, 2) in
  let s41 = chk_eq(parse_bvh(w(put_valid_min(s40), 16, 27), 76), 41, 1024, 2) in
  let s42 = chk_eq(parse_bvh(w(put_valid_min(s41), 16, 127), 76), 42, 1024, 2) in
  chk_eq(parse_bvh(w(put_valid_min(s42), 16, 128), 76), 43, 1024, 2);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1112942641);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
