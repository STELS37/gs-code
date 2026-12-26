// ===========================================================================
// Adobe BDF 2.1 / 2.2 Bitmap Font Header Pure-GS Zero-Libc Guard
// Strict linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// ===========================================================================
// Layout:
//   s[0..7]       : summary (1, total, pass_cnt, fail_cnt, det, zero_libc, ok, tag)
//   s[10..135]    : 42 test entries (3 ints each: ok, got, exp)
//   s[512..767]   : BDF input byte buffer (max 256 bytes, 1 byte per slot)
//   s[1024..1040] : parser state
//                   1024=err, 1025=line_num, 1026=ls, 1027=seen_sf, 1028=seen_font,
//                   1029=seen_size, 1030=seen_fbb, 1031=seen_chars, 1032=decl_chars,
//                   1033=in_glyph, 1034=glyph_cnt, 1035=g_enc, 1036=g_bbx,
//                   1037=g_bmp, 1038=seen_ef, 1039=buf_len, 1040=wp (write cursor)
//
// Return codes:
//   0  OK
//   1  ERR_EMPTY (buf_len == 0)
//   2  ERR_NON_PRINTABLE (control byte except LF/CR, or >= 127)
//   3  ERR_STARTFONT (line 0 != STARTFONT 2.1/2.2 or duplicate STARTFONT)
//   4  ERR_MISSING_HDR (missing FONT/SIZE/FONTBOUNDINGBOX/CHARS)
//   5  ERR_BAD_SIZE (pt not in 1..512 or xres/yres not in 1..2400)
//   6  ERR_BAD_FBB (w/h not in 1..256)
//   7  ERR_BAD_CHARS (nchars not in 1..16)
//   8  ERR_GLYPH_STATE (nested/unmatched STARTCHAR/ENDCHAR or missing ENC/BBX/BITMAP)
//   9  ERR_UNCLOSED_GLYPH (ENDFONT or EOF while in glyph)
//   10 ERR_CHAR_COUNT (glyph_count != declared_chars)
//   11 ERR_NO_ENDFONT (missing ENDFONT)
//   12 ERR_TRAILING (non-empty line after ENDFONT)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn cb(s:ints, pos:int) -> int = r(s, 512 + pos);

fn is_printable(c:int) -> int =
  ((c >= 32 && c <= 126) || c == 10 || c == 13) ? 1 : 0;

fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// Unrolled prefix match helpers (no nested iterate)
fn m_startfont(s:ints, ls:int, le:int) -> int =
  (le - ls >= 10 &&
   cb(s, ls) == 83 && cb(s, ls + 1) == 84 && cb(s, ls + 2) == 65 &&
   cb(s, ls + 3) == 82 && cb(s, ls + 4) == 84 && cb(s, ls + 5) == 70 &&
   cb(s, ls + 6) == 79 && cb(s, ls + 7) == 78 && cb(s, ls + 8) == 84 &&
   cb(s, ls + 9) == 32) ? 1 : 0;

fn is_sf_21_22(s:ints, ls:int, le:int) -> int =
  (m_startfont(s, ls, le) == 1 && le - ls == 13 &&
   cb(s, ls + 10) == 50 && cb(s, ls + 11) == 46 &&
   (cb(s, ls + 12) == 49 || cb(s, ls + 12) == 50)) ? 1 : 0;

fn m_font(s:ints, ls:int, le:int) -> int =
  (le - ls >= 6 &&
   cb(s, ls) == 70 && cb(s, ls + 1) == 79 && cb(s, ls + 2) == 78 &&
   cb(s, ls + 3) == 84 && cb(s, ls + 4) == 32) ? 1 : 0;

fn m_size(s:ints, ls:int, le:int) -> int =
  (le - ls >= 5 &&
   cb(s, ls) == 83 && cb(s, ls + 1) == 73 && cb(s, ls + 2) == 90 &&
   cb(s, ls + 3) == 69 && cb(s, ls + 4) == 32) ? 1 : 0;

fn m_fbb(s:ints, ls:int, le:int) -> int =
  (le - ls >= 16 &&
   cb(s, ls) == 70 && cb(s, ls + 1) == 79 && cb(s, ls + 2) == 78 &&
   cb(s, ls + 3) == 84 && cb(s, ls + 4) == 66 && cb(s, ls + 5) == 79 &&
   cb(s, ls + 6) == 85 && cb(s, ls + 7) == 78 && cb(s, ls + 8) == 68 &&
   cb(s, ls + 9) == 73 && cb(s, ls + 10) == 78 && cb(s, ls + 11) == 71 &&
   cb(s, ls + 12) == 66 && cb(s, ls + 13) == 79 && cb(s, ls + 14) == 88 &&
   cb(s, ls + 15) == 32) ? 1 : 0;

fn m_chars(s:ints, ls:int, le:int) -> int =
  (le - ls >= 6 &&
   cb(s, ls) == 67 && cb(s, ls + 1) == 72 && cb(s, ls + 2) == 65 &&
   cb(s, ls + 3) == 82 && cb(s, ls + 4) == 83 && cb(s, ls + 5) == 32) ? 1 : 0;

fn m_startchar(s:ints, ls:int, le:int) -> int =
  (le - ls >= 10 &&
   cb(s, ls) == 83 && cb(s, ls + 1) == 84 && cb(s, ls + 2) == 65 &&
   cb(s, ls + 3) == 82 && cb(s, ls + 4) == 84 && cb(s, ls + 5) == 67 &&
   cb(s, ls + 6) == 72 && cb(s, ls + 7) == 65 && cb(s, ls + 8) == 82 &&
   cb(s, ls + 9) == 32) ? 1 : 0;

fn m_enc(s:ints, ls:int, le:int) -> int =
  (le - ls >= 9 &&
   cb(s, ls) == 69 && cb(s, ls + 1) == 78 && cb(s, ls + 2) == 67 &&
   cb(s, ls + 3) == 79 && cb(s, ls + 4) == 68 && cb(s, ls + 5) == 73 &&
   cb(s, ls + 6) == 78 && cb(s, ls + 7) == 71 && cb(s, ls + 8) == 32) ? 1 : 0;

fn m_bbx(s:ints, ls:int, le:int) -> int =
  (le - ls >= 4 &&
   cb(s, ls) == 66 && cb(s, ls + 1) == 66 && cb(s, ls + 2) == 88 &&
   cb(s, ls + 3) == 32) ? 1 : 0;

fn m_bitmap(s:ints, ls:int, le:int) -> int =
  (le - ls == 6 &&
   cb(s, ls) == 66 && cb(s, ls + 1) == 73 && cb(s, ls + 2) == 84 &&
   cb(s, ls + 3) == 77 && cb(s, ls + 4) == 65 && cb(s, ls + 5) == 80) ? 1 : 0;

fn m_endchar(s:ints, ls:int, le:int) -> int =
  (le - ls == 7 &&
   cb(s, ls) == 69 && cb(s, ls + 1) == 78 && cb(s, ls + 2) == 68 &&
   cb(s, ls + 3) == 67 && cb(s, ls + 4) == 72 && cb(s, ls + 5) == 65 &&
   cb(s, ls + 6) == 82) ? 1 : 0;

fn m_endfont(s:ints, ls:int, le:int) -> int =
  (le - ls == 7 &&
   cb(s, ls) == 69 && cb(s, ls + 1) == 78 && cb(s, ls + 2) == 68 &&
   cb(s, ls + 3) == 70 && cb(s, ls + 4) == 79 && cb(s, ls + 5) == 78 &&
   cb(s, ls + 6) == 84) ? 1 : 0;

// Parse unsigned integer up to 5 digits starting at p; returns value or -1 on error
fn p_u_step(s:ints, p:int, le:int, acc:int, cnt:int) -> int =
  (p < le && is_dig(cb(s, p)) == 1) ? acc * 10 + (cb(s, p) - 48) : acc;

fn p_u_len(s:ints, p:int, le:int) -> int =
  (p >= le || is_dig(cb(s, p)) == 0) ? 0 :
  (p + 1 >= le || is_dig(cb(s, p + 1)) == 0) ? 1 :
  (p + 2 >= le || is_dig(cb(s, p + 2)) == 0) ? 2 :
  (p + 3 >= le || is_dig(cb(s, p + 3)) == 0) ? 3 :
  (p + 4 >= le || is_dig(cb(s, p + 4)) == 0) ? 4 :
  (p + 5 >= le || is_dig(cb(s, p + 5)) == 0) ? 5 : 6;

fn p_u_val(s:ints, p:int, le:int) -> int =
  let n = p_u_len(s, p, le) in
  (n == 0 || n == 6) ? -1 :
  let v1 = cb(s, p) - 48 in
  let v2 = n >= 2 ? v1 * 10 + (cb(s, p + 1) - 48) : v1 in
  let v3 = n >= 3 ? v2 * 10 + (cb(s, p + 2) - 48) : v2 in
  let v4 = n >= 4 ? v3 * 10 + (cb(s, p + 3) - 48) : v3 in
  n >= 5 ? v4 * 10 + (cb(s, p + 4) - 48) : v4;

fn parse_size_err(s:ints, p:int, le:int) -> int =
  let n1 = p_u_len(s, p, le) in
  let pt = p_u_val(s, p, le) in
  (pt < 1 || pt > 512) ? 5 :
  let p2 = p + n1 in
  (p2 >= le || cb(s, p2) != 32) ? 5 :
  let p3 = p2 + 1 in
  let n2 = p_u_len(s, p3, le) in
  let xr = p_u_val(s, p3, le) in
  (xr < 1 || xr > 2400) ? 5 :
  let p4 = p3 + n2 in
  (p4 >= le || cb(s, p4) != 32) ? 5 :
  let p5 = p4 + 1 in
  let yr = p_u_val(s, p5, le) in
  (yr < 1 || yr > 2400) ? 5 : 0;

fn parse_fbb_err(s:ints, p:int, le:int) -> int =
  let n1 = p_u_len(s, p, le) in
  let bw = p_u_val(s, p, le) in
  (bw < 1 || bw > 256) ? 6 :
  let p2 = p + n1 in
  (p2 >= le || cb(s, p2) != 32) ? 6 :
  let p3 = p2 + 1 in
  let bh = p_u_val(s, p3, le) in
  (bh < 1 || bh > 256) ? 6 : 0;

fn parse_chars_val(s:ints, p:int, le:int) -> int =
  let n = p_u_len(s, p, le) in
  (n == 0 || n == 6 || p + n != le) ? -1 : p_u_val(s, p, le);

fn match_act(s:ints, ls0:int, le:int, ln0:int, ef0:int) -> int =
  ef0 == 1 ? (le > ls0 ? 1 : 0) :
  le == ls0 ? 0 :
  ln0 == 0 ? (is_sf_21_22(s, ls0, le) == 1 ? 2 : 3) :
  m_startfont(s, ls0, le) == 1 ? 3 :
  m_endfont(s, ls0, le) == 1 ? 8 :
  m_startchar(s, ls0, le) == 1 ? 9 :
  m_endchar(s, ls0, le) == 1 ? 10 :
  m_enc(s, ls0, le) == 1 ? 5 :
  m_bbx(s, ls0, le) == 1 ? 6 :
  m_bitmap(s, ls0, le) == 1 ? 7 :
  m_font(s, ls0, le) == 1 ? 4 :
  m_size(s, ls0, le) == 1 ? 11 :
  m_fbb(s, ls0, le) == 1 ? 12 :
  m_chars(s, ls0, le) == 1 ? 13 : 0;

fn next_err(act:int, bad_c:int, err0:int, ing0:int, h_ok:int, g_ok:int, gc0:int, dc0:int, sz_err:int, fb_err:int, nc:int) -> int =
  bad_c == 1 ? 2 :
  act == 1 ? 12 :
  act == 3 ? 3 :
  (act == 5 || act == 6 || act == 7) ? (ing0 == 1 ? 0 : 8) :
  act == 8 ? (ing0 == 1 ? 9 : h_ok == 0 ? 4 : gc0 != dc0 ? 10 : 0) :
  act == 9 ? (ing0 == 1 ? 8 : h_ok == 0 ? 4 : 0) :
  act == 10 ? ((ing0 == 0 || g_ok == 0) ? 8 : 0) :
  act == 11 ? sz_err :
  act == 12 ? fb_err :
  act == 13 ? ((nc < 1 || nc > 16) ? 7 : 0) : err0;

fn commit_b(s:ints, act:int, err1:int, ing0:int, gc0:int, ge0:int, gb0:int, gm0:int, ef0:int) -> ints =
  let s1 = w(s,  1033, (act == 9 && err1 == 0) ? 1 : (act == 10 && err1 == 0) ? 0 : ing0) in
  let s2 = w(s1, 1034, (act == 10 && err1 == 0) ? gc0 + 1 : gc0) in
  let s3 = w(s2, 1035, (act == 9 && err1 == 0) ? 0 : (act == 5 && ing0 == 1) ? 1 : ge0) in
  let s4 = w(s3, 1036, (act == 9 && err1 == 0) ? 0 : (act == 6 && ing0 == 1) ? 1 : gb0) in
  let s5 = w(s4, 1037, (act == 9 && err1 == 0) ? 0 : (act == 7 && ing0 == 1) ? 1 : gm0) in
  w(s5, 1038, (act == 8 && err1 == 0) ? 1 : ef0);

fn scan_commit(s:ints, i:int, do_line:int, act:int, bad_c:int, sz_err:int, fb_err:int, nc:int) -> ints =
  let err0 = r(s, 1024) in
  let ln0  = r(s, 1025) in
  let ls0  = r(s, 1026) in
  let sf0  = r(s, 1027) in
  let fo0  = r(s, 1028) in
  let sz0  = r(s, 1029) in
  let fb0  = r(s, 1030) in
  let ch0  = r(s, 1031) in
  let dc0  = r(s, 1032) in
  let ing0 = r(s, 1033) in
  let gc0  = r(s, 1034) in
  let ge0  = r(s, 1035) in
  let gb0  = r(s, 1036) in
  let gm0  = r(s, 1037) in
  let ef0  = r(s, 1038) in
  let h_ok = (fo0 == 1 && sz0 == 1 && fb0 == 1 && ch0 == 1) ? 1 : 0 in
  let g_ok = (ge0 == 1 && gb0 == 1 && gm0 == 1) ? 1 : 0 in
  let err1 = next_err(act, bad_c, err0, ing0, h_ok, g_ok, gc0, dc0, sz_err, fb_err, nc) in
  let ch_ok = (act == 13 && nc >= 1 && nc <= 16) ? 1 : 0 in
  let s1 = w(s,  1024, err1) in
  let s2 = w(s1, 1025, do_line == 1 ? ln0 + 1 : ln0) in
  let s3 = w(s2, 1026, do_line == 1 ? i + 1 : ls0) in
  let s4 = w(s3, 1027, act == 2 ? 1 : sf0) in
  let s5 = w(s4, 1028, act == 4 ? 1 : fo0) in
  let s6 = w(s5, 1029, (act == 11 && sz_err == 0) ? 1 : sz0) in
  let s7 = w(s6, 1030, (act == 12 && fb_err == 0) ? 1 : fb0) in
  let s8 = w(s7, 1031, ch_ok == 1 ? 1 : ch0) in
  let s9 = w(s8, 1032, ch_ok == 1 ? nc : dc0) in
  commit_b(s9, act, err1, ing0, gc0, ge0, gb0, gm0, ef0);

fn scan_step(s:ints, i:int, buf_len:int) -> ints =
  let err0 = r(s, 1024) in
  let ls0  = r(s, 1026) in
  let active = (err0 == 0 && i <= buf_len) ? 1 : 0 in
  let is_eof = (active == 1 && i == buf_len) ? 1 : 0 in
  let c = (active == 1 && is_eof == 0) ? cb(s, i) : 32 in
  let bad_c = (active == 1 && is_eof == 0 && is_printable(c) == 0) ? 1 : 0 in
  let is_lf = (active == 1 && is_eof == 0 && bad_c == 0 && c == 10) ? 1 : 0 in
  let le = (i > ls0 && cb(s, i - 1) == 13) ? i - 1 : i in
  let do_line = (is_lf == 1 || (is_eof == 1 && le > ls0)) ? 1 : 0 in
  let act = do_line == 1 ? match_act(s, ls0, le, r(s, 1025), r(s, 1038)) : 0 in
  let sz_err = act == 11 ? parse_size_err(s, ls0 + 5, le) : 0 in
  let fb_err = act == 12 ? parse_fbb_err(s, ls0 + 16, le) : 0 in
  let nc = act == 13 ? parse_chars_val(s, ls0 + 6, le) : 0 in
  scan_commit(s, i, do_line, act, bad_c, sz_err, fb_err, nc);

fn reset_st_step(s:ints, i:int, p:int) -> ints = w(s, 1024 + i, 0);

fn validate_bdf(s:ints, buf_len:int) -> ints =
  let bad_len = buf_len <= 0 ? 1 : 0 in
  let run_len = bad_len == 1 ? 0 : buf_len in
  let s0 = iterate(reset_st_step, 16, s, 0) in
  let s1 = w(s0, 1039, run_len) in
  let s2 = iterate(scan_step, run_len + 1, s1, run_len) in
  let err = r(s2, 1024) in
  let in_c = r(s2, 1033) in
  let se = r(s2, 1038) in
  let final_err = bad_len == 1 ? 1 : err != 0 ? err : in_c == 1 ? 9 : se == 0 ? 11 : 0 in
  w(s2, 1024, final_err);

// Writers for building compact BDF test vectors (never called inside iterate)
fn pc(s:ints, c:int) -> ints =
  let p = r(s, 1040) in
  let s1 = w(s, 512 + p, c) in
  w(s1, 1040, p + 1);

fn pc_if(s:ints, cond:int, c:int) -> ints =
  let p = r(s, 1040) in
  let old = r(s, 512 + p) in
  let s1 = w(s, 512 + p, cond == 1 ? c : old) in
  w(s1, 1040, cond == 1 ? p + 1 : p);

fn p_nl(s:ints) -> ints = pc(s, 10);

fn p_u(s:ints, v:int) -> ints =
  let s1 = pc_if(s, v >= 1000 ? 1 : 0, 48 + (v / 1000) % 10) in
  let s2 = pc_if(s1, v >= 100 ? 1 : 0, 48 + (v / 100) % 10) in
  let s3 = pc_if(s2, v >= 10 ? 1 : 0, 48 + (v / 10) % 10) in
  pc(s3, 48 + v % 10);

fn p_sf(s:ints, minor:int) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(s, 83), 84), 65), 82), 84), 70), 79), 78), 84), 32), 50), 46), 48 + minor));

fn p_font(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(s, 70), 79), 78), 84), 32), 65));

fn p_size(s:ints, pt:int, xr:int, yr:int) -> ints =
  p_nl(p_u(pc(p_u(pc(p_u(pc(pc(pc(pc(pc(s, 83), 73), 90), 69), 32), pt), 32), xr), 32), yr));

fn p_fbb(s:ints, bw:int, bh:int) -> ints =
  p_nl(pc(pc(pc(pc(p_u(pc(p_u(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(s, 70), 79), 78), 84), 66), 79), 85), 78), 68), 73), 78), 71), 66), 79), 88), 32), bw), 32), bh), 32), 48), 32), 48));

fn p_chars(s:ints, n:int) -> ints =
  p_nl(p_u(pc(pc(pc(pc(pc(pc(s, 67), 72), 65), 82), 83), 32), n));

fn p_sc(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(s, 83), 84), 65), 82), 84), 67), 72), 65), 82), 32), 65));

fn p_enc(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(s, 69), 78), 67), 79), 68), 73), 78), 71), 32), 54), 53));

fn p_bbx(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(pc(s, 66), 66), 88), 32), 56), 32), 56), 32), 48), 32), 48));

fn p_bmp(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(s, 66), 73), 84), 77), 65), 80));

fn p_ec(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(s, 69), 78), 68), 67), 72), 65), 82));

fn p_ef(s:ints) -> ints =
  p_nl(pc(pc(pc(pc(pc(pc(pc(s, 69), 78), 68), 70), 79), 78), 84));

fn p_glyph(s:ints) -> ints = p_ec(p_bmp(p_bbx(p_enc(p_sc(s)))));

fn b_start(s:ints) -> ints = w(s, 1040, 0);

fn b_hdr_ok(s:ints, minor:int, pt:int, xr:int, yr:int, bw:int, bh:int, nc:int) -> ints =
  p_chars(p_fbb(p_size(p_font(p_sf(b_start(s), minor)), pt, xr, yr), bw, bh), nc);

fn b_full_1(s:ints) -> ints = p_ef(p_glyph(b_hdr_ok(s, 1, 12, 75, 75, 8, 12, 1)));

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

fn chk_cur(s:ints, idx:int, exp:int) -> ints =
  let blen = r(s, 1040) in
  let s1 = validate_bdf(s, blen) in
  let got = r(s1, 1024) in
  save_res(s1, idx, got, exp);

fn chk_len(s:ints, idx:int, blen:int, exp:int) -> ints =
  let s1 = validate_bdf(s, blen) in
  let got = r(s1, 1024) in
  save_res(s1, idx, got, exp);

// Valid fonts (0..7)
fn run_b1(s:ints) -> ints =
  let s1 = chk_cur(b_full_1(s), 0, 0) in
  let s2 = chk_cur(p_ef(p_glyph(b_hdr_ok(s1, 2, 16, 100, 100, 10, 16, 1))), 1, 0) in
  let s3 = chk_cur(p_ef(p_glyph(p_glyph(b_hdr_ok(s2, 1, 1, 1, 1, 1, 1, 2)))), 2, 0) in
  let s4 = chk_cur(p_ef(p_glyph(b_hdr_ok(s3, 2, 512, 2400, 2400, 256, 256, 1))), 3, 0) in
  let s5 = chk_cur(p_ef(p_glyph(p_nl(b_hdr_ok(s4, 1, 12, 75, 75, 8, 12, 1)))), 4, 0) in
  let s5a = b_full_1(s5) in
  let bl5 = r(s5a, 1040) - 1 in
  let s6 = chk_len(s5a, 5, bl5, 0) in
  let s7 = chk_cur(pc(b_full_1(s6), 10), 6, 0) in
  chk_cur(p_ef(p_ec(p_nl(pc(p_bmp(p_bbx(p_enc(p_sc(b_hdr_ok(s7, 1, 12, 75, 75, 8, 12, 1))))), 65)))), 7, 0);

// Empty, non-printable, bad STARTFONT (8..15)
fn run_b2(s:ints) -> ints =
  let s1 = chk_len(b_start(s), 8, 0, 1) in
  let s2 = chk_cur(pc(b_full_1(s1), 0), 9, 2) in
  let s3 = chk_cur(pc(b_full_1(s2), 7), 10, 2) in
  let s4 = chk_cur(pc(b_full_1(s3), 127), 11, 2) in
  let s5 = chk_cur(p_ef(p_glyph(p_chars(p_fbb(p_size(p_font(p_sf(b_start(s4), 0)), 12, 75, 75), 8, 12), 1))), 12, 3) in
  let s6 = chk_cur(p_ef(p_glyph(p_chars(p_fbb(p_size(p_font(p_sf(b_start(s5), 3)), 12, 75, 75), 8, 12), 1))), 13, 3) in
  let s7 = chk_cur(p_ef(p_font(b_start(s6))), 14, 3) in
  chk_cur(p_ef(p_glyph(p_sf(b_hdr_ok(s7, 1, 12, 75, 75, 8, 12, 1), 1))), 15, 3);

// Missing mandatory headers (16..20)
fn run_b3(s:ints) -> ints =
  let s1 = chk_cur(p_ef(p_chars(p_fbb(p_size(p_sf(b_start(s), 1), 12, 75, 75), 8, 12), 1)), 16, 4) in
  let s2 = chk_cur(p_ef(p_chars(p_fbb(p_font(p_sf(b_start(s1), 1)), 8, 12), 1)), 17, 4) in
  let s3 = chk_cur(p_ef(p_chars(p_size(p_font(p_sf(b_start(s2), 1)), 12, 75, 75), 1)), 18, 4) in
  let s4 = chk_cur(p_ef(p_fbb(p_size(p_font(p_sf(b_start(s3), 1)), 12, 75, 75), 8, 12)), 19, 4) in
  chk_cur(p_ef(p_glyph(p_chars(p_fbb(p_sf(b_start(s4), 1), 8, 12), 1))), 20, 4);

// Bad SIZE, FONTBOUNDINGBOX, CHARS (21..31)
fn run_b4(s:ints) -> ints =
  let s1 = chk_cur(p_ef(p_glyph(b_hdr_ok(s, 1, 0, 75, 75, 8, 12, 1))), 21, 5) in
  let s2 = chk_cur(p_ef(p_glyph(b_hdr_ok(s1, 1, 513, 75, 75, 8, 12, 1))), 22, 5) in
  let s3 = chk_cur(p_ef(p_glyph(b_hdr_ok(s2, 1, 12, 0, 75, 8, 12, 1))), 23, 5) in
  let s4 = chk_cur(p_ef(p_glyph(b_hdr_ok(s3, 1, 12, 2401, 75, 8, 12, 1))), 24, 5) in
  let s5 = chk_cur(p_ef(p_glyph(b_hdr_ok(s4, 1, 12, 75, 2401, 8, 12, 1))), 25, 5) in
  let s6 = chk_cur(p_ef(p_glyph(b_hdr_ok(s5, 1, 12, 75, 75, 0, 12, 1))), 26, 6) in
  let s7 = chk_cur(p_ef(p_glyph(b_hdr_ok(s6, 1, 12, 75, 75, 257, 12, 1))), 27, 6) in
  let s8 = chk_cur(p_ef(p_glyph(b_hdr_ok(s7, 1, 12, 75, 75, 8, 0, 1))), 28, 6) in
  let s9 = chk_cur(p_ef(p_glyph(b_hdr_ok(s8, 1, 12, 75, 75, 8, 257, 1))), 29, 6) in
  let s10 = chk_cur(p_ef(p_glyph(b_hdr_ok(s9, 1, 12, 75, 75, 8, 12, 0))), 30, 7) in
  chk_cur(p_ef(p_glyph(b_hdr_ok(s10, 1, 12, 75, 75, 8, 12, 17))), 31, 7);

// Glyph state, unclosed glyph, char count, missing/trailing ENDFONT (32..41)
fn run_b5(s:ints) -> ints =
  let s1 = chk_cur(p_ef(p_ec(p_bmp(p_bbx(p_sc(b_hdr_ok(s, 1, 12, 75, 75, 8, 12, 1)))))), 32, 8) in
  let s2 = chk_cur(p_ef(p_ec(p_bmp(p_enc(p_sc(b_hdr_ok(s1, 1, 12, 75, 75, 8, 12, 1)))))), 33, 8) in
  let s3 = chk_cur(p_ef(p_ec(p_bbx(p_enc(p_sc(b_hdr_ok(s2, 1, 12, 75, 75, 8, 12, 1)))))), 34, 8) in
  let s4 = chk_cur(p_ef(p_ec(p_bmp(p_bbx(p_enc(p_sc(p_sc(b_hdr_ok(s3, 1, 12, 75, 75, 8, 12, 1)))))))), 35, 8) in
  let s5 = chk_cur(p_ef(p_ec(b_hdr_ok(s4, 1, 12, 75, 75, 8, 12, 1))), 36, 8) in
  let s6 = chk_cur(p_ef(p_bmp(p_bbx(p_enc(p_sc(b_hdr_ok(s5, 1, 12, 75, 75, 8, 12, 1)))))), 37, 9) in
  let s7 = chk_cur(p_ef(p_glyph(b_hdr_ok(s6, 1, 12, 75, 75, 8, 12, 2))), 38, 10) in
  let s8 = chk_cur(p_ef(p_glyph(p_glyph(b_hdr_ok(s7, 1, 12, 75, 75, 8, 12, 1)))), 39, 10) in
  let s9 = chk_cur(p_glyph(b_hdr_ok(s8, 1, 12, 75, 75, 8, 12, 1)), 40, 11) in
  chk_cur(p_nl(pc(b_full_1(s9), 88)), 41, 12);

fn tally_step(s:ints, i:int, p:int) -> ints =
  let ok = r(s, 10 + i * 3) == 1 ? 1 : 0 in
  let p0 = r(s, 2) in
  let f0 = r(s, 3) in
  let s1 = w(s, 2, p0 + ok) in
  w(s1, 3, f0 + (ok == 1 ? 0 : 1));

fn finalize_summary(s:ints, total:int) -> ints =
  let sa = w(s, 2, 0) in
  let sb = w(sa, 3, 0) in
  let sc = iterate(tally_step, total, sb, 0) in
  let pass = r(sc, 2) in
  let fail = r(sc, 3) in
  let ok_all = (pass == total && fail == 0) ? 1 : 0 in
  let s0 = w(sc, 0, 1) in
  let s1 = w(s0, 1, total) in
  let s2 = w(s1, 4, 1) in
  let s3 = w(s2, 5, 1) in
  let s4 = w(s3, 6, ok_all) in
  w(s4, 7, 1111770674);

fn main(s:ints) -> ints =
  let s1 = run_b1(s) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = run_b4(s3) in
  let s5 = run_b5(s4) in
  finalize_summary(s5, 42);
