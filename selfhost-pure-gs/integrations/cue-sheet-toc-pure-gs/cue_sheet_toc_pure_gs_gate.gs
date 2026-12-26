// cue_sheet_toc_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Red Book CD .cue sheet parser & security validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x43554501 = 1129661697)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

// Skip up to 8 leading spaces/tabs
fn sk1(s:ints, p:int, n:int) -> int = (p < n && is_ws(u8(s, p)) == 1) ? p + 1 : p;
fn sk4(s:ints, p:int, n:int) -> int = sk1(s, sk1(s, sk1(s, sk1(s, p, n), n), n), n);
fn sk_ws(s:ints, p:int, n:int) -> int = sk4(s, sk4(s, p, n), n);

// Skip trailing spaces/tabs and EOL (\r, \n, \r\n)
fn skip_eol(s:ints, p:int, n:int) -> int =
  let p1 = sk_ws(s, p, n) in
  p1 >= n ? n :
  u8(s, p1) == 13 ? ((p1 + 1 < n && u8(s, p1 + 1) == 10) ? p1 + 2 : p1 + 1) :
  u8(s, p1) == 10 ? p1 + 1 : -1;

// Advance past current EOL after checking nothing but ws remains
fn end_line(s:ints, p:int, n:int, ecode:int) -> ints =
  let nxt = skip_eol(s, p, n) in
  nxt < 0 ? __l_fail(s, ecode) :
  w(w(s, 1033, nxt), 1035, nxt >= n ? 1 : 0);

// Exact ASCII prefix match helpers
fn eq3(s:ints, p:int, n:int, a:int, b:int, c:int) -> int =
  (p + 3 <= n && u8(s, p) == a && u8(s, p + 1) == b && u8(s, p + 2) == c) ? 1 : 0;
fn eq4(s:ints, p:int, n:int, a:int, b:int, c:int, d:int) -> int =
  (p + 4 <= n && u8(s, p) == a && u8(s, p + 1) == b && u8(s, p + 2) == c && u8(s, p + 3) == d) ? 1 : 0;
fn eq5(s:ints, p:int, n:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (p + 5 <= n && eq4(s, p, n, a, b, c, d) == 1 && u8(s, p + 4) == e) ? 1 : 0;
fn eq6(s:ints, p:int, n:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (p + 6 <= n && eq4(s, p, n, a, b, c, d) == 1 && eq2_ok(s, p + 4, n, e, f) == 1) ? 1 : 0;
fn eq2_ok(s:ints, p:int, n:int, a:int, b:int) -> int =
  (p + 2 <= n && u8(s, p) == a && u8(s, p + 1) == b) ? 1 : 0;

fn parse_2dig(s:ints, p:int, n:int) -> int =
  (p + 2 <= n && is_dig(u8(s, p)) == 1 && is_dig(u8(s, p + 1)) == 1)
    ? (u8(s, p) - 48) * 10 + (u8(s, p + 1) - 48) : -1;

// Check single char inside filename: reject /, \, control chars
fn fn_bad_ch(c:int) -> int = (c == 47 || c == 92 || c < 32 || c > 126) ? 1 : 0;

// Scan quoted filename up to 32 bytes; returns closing quote pos or -1/-2 (bad char/dotdot)
fn qstep(s:ints, p:int, n:int, st:int) -> int =
  st < 0 ? st :
  st > 0 ? st :
  p >= n ? -1 :
  let c = u8(s, p) in
  c == 34 ? p : is_eol(c) == 1 ? -1 :
  fn_bad_ch(c) == 1 ? -2 :
  (c == 46 && p + 1 < n && u8(s, p + 1) == 46) ? -2 : 0;

// Helper returning (end_quote_pos) if ok, -1 syntax error, -2 traversal/bad char
fn qscan1(s:ints, p:int, n:int, base:int, k:int, st:int) -> int =
  st != 0 ? st :
  qstep(s, p + k, n, 0);

fn qscan4(s:ints, p:int, n:int, k:int, st:int) -> int =
  let a = qscan1(s, p, n, p, k, st) in
  let b = qscan1(s, p, n, p, k + 1, a) in
  let c = qscan1(s, p, n, p, k + 2, b) in
  qscan1(s, p, n, p, k + 3, c);

fn scan_quote(s:ints, p:int, n:int) -> int =
  let r0 = qscan4(s, p, n, 0, 0) in
  let r1 = qscan4(s, p, n, 4, r0) in
  let r2 = qscan4(s, p, n, 8, r1) in
  let r3 = qscan4(s, p, n, 12, r2) in
  let r4 = qscan4(s, p, n, 16, r3) in
  let r5 = qscan4(s, p, n, 20, r4) in
  let r6 = qscan4(s, p, n, 24, r5) in
  qscan4(s, p, n, 28, r6);

// FILE type matcher: 1=BINARY(6), 2=WAVE(4), 3=MP3(3), 4=AIFF(4)
fn match_ftype(s:ints, p:int, n:int) -> int =
  eq6(s, p, n, 66, 73, 78, 65, 82, 89) == 1 ? 1 :
  eq4(s, p, n, 87, 65, 86, 69) == 1 ? 2 :
  eq3(s, p, n, 77, 80, 51) == 1 ? 3 :
  eq4(s, p, n, 65, 73, 70, 70) == 1 ? 4 : 0;

fn ftype_len(t:int) -> int = t == 1 ? 6 : t == 3 ? 3 : 4;

// TRACK mode matcher: 1=AUDIO(5), 2=MODE1/2048(10), 3=MODE1/2352(10), 4=MODE2/2336(10), 5=MODE2/2352(10)
fn match_mode(s:ints, p:int, n:int) -> int =
  eq5(s, p, n, 65, 85, 68, 73, 79) == 1 ? 1 :
  (eq6(s, p, n, 77, 79, 68, 69, 49, 47) == 1 && eq4(s, p + 6, n, 50, 48, 52, 56) == 1) ? 2 :
  (eq6(s, p, n, 77, 79, 68, 69, 49, 47) == 1 && eq4(s, p + 6, n, 50, 51, 53, 50) == 1) ? 3 :
  (eq6(s, p, n, 77, 79, 68, 69, 50, 47) == 1 && eq4(s, p + 6, n, 50, 51, 51, 54) == 1) ? 4 :
  (eq6(s, p, n, 77, 79, 68, 69, 50, 47) == 1 && eq4(s, p + 6, n, 50, 51, 53, 50) == 1) ? 5 : 0;

fn mode_len(m:int) -> int = m == 1 ? 5 : 10;

// ---------------------------------------------------------------------------
// Directive handlers
// ---------------------------------------------------------------------------
fn __l_file_commit(s:ints, ft:int, after:int, n:int) -> ints =
  let fc = r(s, 1025) + 1 in
  let s1 = w(w(w(s, 1025, fc), 1036, ft), 1031, -1) in
  end_line(s1, after, n, 3);

fn __l_file_type(s:ints, qp:int, n:int) -> ints =
  let p = sk_ws(s, qp + 1, n) in
  p <= qp + 1 ? __l_fail(s, 3) :
  let ft = match_ftype(s, p, n) in
  ft == 0 ? __l_fail(s, 5) :
  __l_file_commit(s, ft, p + ftype_len(ft), n);

fn handle_file(s:ints, p:int, n:int) -> ints =
  // p points just after "FILE"
  let p1 = sk_ws(s, p, n) in
  (p1 == p || p1 >= n || u8(s, p1) != 34) ? __l_fail(s, 3) :
  let qp = scan_quote(s, p1 + 1, n) in
  qp == -2 ? __l_fail(s, 4) :
  (qp <= 0 || qp == p1 + 1) ? __l_fail(s, 3) :
  __l_file_type(s, qp, n);

fn __l_trk_commit(s:ints, nn:int, md:int, after:int, n:int) -> ints =
  let tc = r(s, 1026) + 1 in
  let s1 = w(w(w(w(w(s, 1026, tc), 1028, nn), 1029, 0), 1032, 1), 1037, md) in
  end_line(s1, after, n, 8);

fn __l_trk_mode(s:ints, nn:int, p:int, n:int) -> ints =
  let p1 = sk_ws(s, p, n) in
  p1 == p ? __l_fail(s, 8) :
  let md = match_mode(s, p1, n) in
  md == 0 ? __l_fail(s, 8) :
  __l_trk_commit(s, nn, md, p1 + mode_len(md), n);

fn handle_track(s:ints, p:int, n:int) -> ints =
  r(s, 1025) == 0 ? __l_fail(s, 6) :
  (r(s, 1032) == 1 && r(s, 1029) == 0) ? __l_fail(s, 6) :
  let p1 = sk_ws(s, p, n) in
  p1 == p ? __l_fail(s, 7) :
  let nn = parse_2dig(s, p1, n) in
  (nn < 1 || nn > 99 || nn <= r(s, 1028)) ? __l_fail(s, 7) :
  __l_trk_mode(s, nn, p1 + 2, n);

fn __l_idx_commit(s:ints, ii:int, fr:int, after:int, n:int) -> ints =
  let ic = r(s, 1027) + 1 in
  let t01 = (ii == 1 && r(s, 1029) == 0) ? r(s, 1039) + 1 : r(s, 1039) in
  let h01 = ii == 1 ? 1 : r(s, 1029) in
  let s1 = w(w(w(w(w(s, 1027, ic), 1031, fr), 1038, fr), 1029, h01), 1039, t01) in
  end_line(s1, after, n, 11);

fn __l_idx_msf(s:ints, ii:int, p:int, n:int) -> ints =
  let p1 = sk_ws(s, p, n) in
  (p1 == p || p1 + 8 > n || u8(s, p1 + 2) != 58 || u8(s, p1 + 5) != 58) ? __l_fail(s, 11) :
  let mm = parse_2dig(s, p1, n) in
  let ss = parse_2dig(s, p1 + 3, n) in
  let ff = parse_2dig(s, p1 + 6, n) in
  (mm < 0 || mm > 99 || ss < 0 || ss > 59 || ff < 0 || ff > 74) ? __l_fail(s, 11) :
  let fr = (mm * 60 + ss) * 75 + ff in
  (r(s, 1031) >= 0 && fr < r(s, 1031)) ? __l_fail(s, 12) :
  __l_idx_commit(s, ii, fr, p1 + 8, n);

fn handle_index(s:ints, p:int, n:int) -> ints =
  r(s, 1032) == 0 ? __l_fail(s, 9) :
  let p1 = sk_ws(s, p, n) in
  p1 == p ? __l_fail(s, 10) :
  let ii = parse_2dig(s, p1, n) in
  (ii < 0 || ii > 99) ? __l_fail(s, 10) :
  __l_idx_msf(s, ii, p1 + 2, n);

fn dispatch_line(s:ints, p:int, n:int) -> ints =
  p >= n ? w(s, 1035, 1) :
  is_eol(u8(s, p)) == 1 ? end_line(s, p, n, 2) :
  eq4(s, p, n, 70, 73, 76, 69) == 1 ? handle_file(s, p + 4, n) :
  eq5(s, p, n, 84, 82, 65, 67, 75) == 1 ? handle_track(s, p + 5, n) :
  eq5(s, p, n, 73, 78, 68, 69, 88) == 1 ? handle_index(s, p + 5, n) :
  __l_fail(s, 2);

fn line_step(s:ints, _i:int, n:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1035) != 0) ? s :
  let p = sk_ws(s, r(s, 1033), n) in
  dispatch_line(s, p, n);

fn __l_post(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1025) == 0 ? __l_fail(s, 1) :
  (r(s, 1026) == 0 || r(s, 1029) == 0 || r(s, 1039) != r(s, 1026)) ? __l_fail(s, 13) : s;

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len <= 0 ? __l_fail(s, 1) :
  let s1 = w(w(w(s, 1031, -1), 1033, 0), 1034, in_len) in
  __l_post(iterate(line_step, 32, s1, in_len));

fn parse_cue(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 20), in_len);

fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Generated fixture loaders & 44 self-test checks (0..43)
// ---------------------------------------------------------------------------
fn fx_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 100, 105) in
  let s3 = wb4(s2, 8, 115, 99, 49, 46) in
  let s4 = wb4(s3, 12, 98, 105, 110, 34) in
  let s5 = wb4(s4, 16, 32, 66, 73, 78) in
  let s6 = wb4(s5, 20, 65, 82, 89, 10) in
  let s7 = wb4(s6, 24, 32, 32, 84, 82) in
  let s8 = wb4(s7, 28, 65, 67, 75, 32) in
  let s9 = wb4(s8, 32, 48, 49, 32, 77) in
  let s10 = wb4(s9, 36, 79, 68, 69, 49) in
  let s11 = wb4(s10, 40, 47, 50, 51, 53) in
  let s12 = wb4(s11, 44, 50, 10, 32, 32) in
  let s13 = wb4(s12, 48, 32, 32, 73, 78) in
  let s14 = wb4(s13, 52, 68, 69, 88, 32) in
  let s15 = wb4(s14, 56, 48, 49, 32, 48) in
  let s16 = wb4(s15, 60, 48, 58, 48, 48) in
  let s17 = wb4(s16, 64, 58, 48, 48, 10) in
  let s18 = wb4(s17, 68, 32, 32, 84, 82) in
  let s19 = wb4(s18, 72, 65, 67, 75, 32) in
  let s20 = wb4(s19, 76, 48, 50, 32, 65) in
  let s21 = wb4(s20, 80, 85, 68, 73, 79) in
  let s22 = wb4(s21, 84, 10, 32, 32, 32) in
  let s23 = wb4(s22, 88, 32, 73, 78, 68) in
  let s24 = wb4(s23, 92, 69, 88, 32, 48) in
  let s25 = wb4(s24, 96, 48, 32, 48, 50) in
  let s26 = wb4(s25, 100, 58, 49, 48, 58) in
  let s27 = wb4(s26, 104, 48, 48, 10, 32) in
  let s28 = wb4(s27, 108, 32, 32, 32, 73) in
  let s29 = wb4(s28, 112, 78, 68, 69, 88) in
  let s30 = wb4(s29, 116, 32, 48, 49, 32) in
  let s31 = wb4(s30, 120, 48, 50, 58, 49) in
  let s32 = wb4(s31, 124, 50, 58, 48, 48) in
  wb1(s32, 128, 10); // len=129

fn fx_crlf(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 119, 97, 118, 34) in
  let s4 = wb4(s3, 12, 32, 87, 65, 86) in
  let s5 = wb4(s4, 16, 69, 13, 10, 32) in
  let s6 = wb4(s5, 20, 32, 84, 82, 65) in
  let s7 = wb4(s6, 24, 67, 75, 32, 48) in
  let s8 = wb4(s7, 28, 49, 32, 65, 85) in
  let s9 = wb4(s8, 32, 68, 73, 79, 13) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb4(s14, 56, 48, 48, 13, 10); // len=60

fn fx_mp3(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 109, 112, 51, 34) in
  let s4 = wb4(s3, 12, 32, 77, 80, 51) in
  let s5 = wb4(s4, 16, 10, 32, 32, 84) in
  let s6 = wb4(s5, 20, 82, 65, 67, 75) in
  let s7 = wb4(s6, 24, 32, 48, 49, 32) in
  let s8 = wb4(s7, 28, 65, 85, 68, 73) in
  let s9 = wb4(s8, 32, 79, 10, 32, 32) in
  let s10 = wb4(s9, 36, 32, 32, 73, 78) in
  let s11 = wb4(s10, 40, 68, 69, 88, 32) in
  let s12 = wb4(s11, 44, 48, 49, 32, 48) in
  let s13 = wb4(s12, 48, 48, 58, 48, 48) in
  wb4(s13, 52, 58, 48, 48, 10); // len=56

fn fx_aiff(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 97, 105, 102, 102) in
  let s4 = wb4(s3, 12, 34, 32, 65, 73) in
  let s5 = wb4(s4, 16, 70, 70, 10, 32) in
  let s6 = wb4(s5, 20, 32, 84, 82, 65) in
  let s7 = wb4(s6, 24, 67, 75, 32, 48) in
  let s8 = wb4(s7, 28, 49, 32, 65, 85) in
  let s9 = wb4(s8, 32, 68, 73, 79, 10) in
  let s10 = wb4(s9, 36, 32, 32, 32, 32) in
  let s11 = wb4(s10, 40, 73, 78, 68, 69) in
  let s12 = wb4(s11, 44, 88, 32, 48, 49) in
  let s13 = wb4(s12, 48, 32, 48, 48, 58) in
  let s14 = wb4(s13, 52, 48, 48, 58, 48) in
  wb2(s14, 56, 48, 10); // len=58

fn fx_m1_2048(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 77) in
  let s9 = wb4(s8, 32, 79, 68, 69, 49) in
  let s10 = wb4(s9, 36, 47, 50, 48, 52) in
  let s11 = wb4(s10, 40, 56, 10, 32, 32) in
  let s12 = wb4(s11, 44, 32, 32, 73, 78) in
  let s13 = wb4(s12, 48, 68, 69, 88, 32) in
  let s14 = wb4(s13, 52, 48, 49, 32, 48) in
  let s15 = wb4(s14, 56, 48, 58, 48, 48) in
  wb4(s15, 60, 58, 48, 48, 10); // len=64

fn fx_m2_2336(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 77) in
  let s9 = wb4(s8, 32, 79, 68, 69, 50) in
  let s10 = wb4(s9, 36, 47, 50, 51, 51) in
  let s11 = wb4(s10, 40, 54, 10, 32, 32) in
  let s12 = wb4(s11, 44, 32, 32, 73, 78) in
  let s13 = wb4(s12, 48, 68, 69, 88, 32) in
  let s14 = wb4(s13, 52, 48, 49, 32, 48) in
  let s15 = wb4(s14, 56, 48, 58, 48, 48) in
  wb4(s15, 60, 58, 48, 48, 10); // len=64

fn fx_m2_2352(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 77) in
  let s9 = wb4(s8, 32, 79, 68, 69, 50) in
  let s10 = wb4(s9, 36, 47, 50, 51, 53) in
  let s11 = wb4(s10, 40, 50, 10, 32, 32) in
  let s12 = wb4(s11, 44, 32, 32, 73, 78) in
  let s13 = wb4(s12, 48, 68, 69, 88, 32) in
  let s14 = wb4(s13, 52, 48, 49, 32, 48) in
  let s15 = wb4(s14, 56, 48, 58, 48, 48) in
  wb4(s15, 60, 58, 48, 48, 10); // len=64

fn fx_two_files(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 77) in
  let s9 = wb4(s8, 32, 79, 68, 69, 49) in
  let s10 = wb4(s9, 36, 47, 50, 51, 53) in
  let s11 = wb4(s10, 40, 50, 10, 32, 32) in
  let s12 = wb4(s11, 44, 32, 32, 73, 78) in
  let s13 = wb4(s12, 48, 68, 69, 88, 32) in
  let s14 = wb4(s13, 52, 48, 49, 32, 48) in
  let s15 = wb4(s14, 56, 53, 58, 48, 48) in
  let s16 = wb4(s15, 60, 58, 48, 48, 10) in
  let s17 = wb4(s16, 64, 70, 73, 76, 69) in
  let s18 = wb4(s17, 68, 32, 34, 98, 46) in
  let s19 = wb4(s18, 72, 119, 97, 118, 34) in
  let s20 = wb4(s19, 76, 32, 87, 65, 86) in
  let s21 = wb4(s20, 80, 69, 10, 32, 32) in
  let s22 = wb4(s21, 84, 84, 82, 65, 67) in
  let s23 = wb4(s22, 88, 75, 32, 48, 50) in
  let s24 = wb4(s23, 92, 32, 65, 85, 68) in
  let s25 = wb4(s24, 96, 73, 79, 10, 32) in
  let s26 = wb4(s25, 100, 32, 32, 32, 73) in
  let s27 = wb4(s26, 104, 78, 68, 69, 88) in
  let s28 = wb4(s27, 108, 32, 48, 49, 32) in
  let s29 = wb4(s28, 112, 48, 48, 58, 48) in
  let s30 = wb4(s29, 116, 48, 58, 48, 48) in
  wb1(s30, 120, 10); // len=121

fn fx_blank(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 10, 32, 32, 70) in
  let s2 = wb4(s1, 4, 73, 76, 69, 32) in
  let s3 = wb4(s2, 8, 34, 97, 46, 98) in
  let s4 = wb4(s3, 12, 105, 110, 34, 32) in
  let s5 = wb4(s4, 16, 66, 73, 78, 65) in
  let s6 = wb4(s5, 20, 82, 89, 10, 10) in
  let s7 = wb4(s6, 24, 32, 32, 84, 82) in
  let s8 = wb4(s7, 28, 65, 67, 75, 32) in
  let s9 = wb4(s8, 32, 48, 49, 32, 65) in
  let s10 = wb4(s9, 36, 85, 68, 73, 79) in
  let s11 = wb4(s10, 40, 10, 32, 32, 32) in
  let s12 = wb4(s11, 44, 32, 73, 78, 68) in
  let s13 = wb4(s12, 48, 69, 88, 32, 48) in
  let s14 = wb4(s13, 52, 49, 32, 48, 48) in
  let s15 = wb4(s14, 56, 58, 48, 48, 58) in
  wb4(s15, 60, 48, 48, 10, 10); // len=64

fn fx_unk_dir(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 82, 69, 77, 32) in
  let s2 = wb4(s1, 4, 104, 101, 108, 108) in
  let s3 = wb4(s2, 8, 111, 10, 70, 73) in
  let s4 = wb4(s3, 12, 76, 69, 32, 34) in
  let s5 = wb4(s4, 16, 97, 46, 98, 105) in
  let s6 = wb4(s5, 20, 110, 34, 32, 66) in
  let s7 = wb4(s6, 24, 73, 78, 65, 82) in
  wb2(s7, 28, 89, 10); // len=30

fn fx_file_noq(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 97, 46, 98) in
  let s3 = wb4(s2, 8, 105, 110, 32, 66) in
  let s4 = wb4(s3, 12, 73, 78, 65, 82) in
  wb2(s4, 16, 89, 10); // len=18

fn fx_file_empty(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 34, 32) in
  let s3 = wb4(s2, 8, 66, 73, 78, 65) in
  wb1(wb2(s3, 12, 82, 89), 14, 10); // len=15

fn fx_file_uncl(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 98) in
  let s3 = wb4(s2, 8, 99, 32, 66, 73) in
  let s4 = wb4(s3, 12, 78, 65, 82, 89) in
  wb1(s4, 16, 10); // len=17

fn fx_file_trail(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 32) in
  let s6 = wb4(s5, 20, 69, 88, 84, 82) in
  wb2(s6, 24, 65, 10); // len=26

fn fx_file_dotdot(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 46, 46) in
  let s3 = wb4(s2, 8, 47, 97, 46, 98) in
  let s4 = wb4(s3, 12, 105, 110, 34, 32) in
  let s5 = wb4(s4, 16, 66, 73, 78, 65) in
  wb1(wb2(s5, 20, 82, 89), 22, 10); // len=23

fn fx_file_slash(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 100, 105) in
  let s3 = wb4(s2, 8, 114, 47, 97, 46) in
  let s4 = wb4(s3, 12, 98, 105, 110, 34) in
  let s5 = wb4(s4, 16, 32, 66, 73, 78) in
  wb4(s5, 20, 65, 82, 89, 10); // len=24

fn fx_file_bslash(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 100, 105) in
  let s3 = wb4(s2, 8, 114, 92, 97, 46) in
  let s4 = wb4(s3, 12, 98, 105, 110, 34) in
  let s5 = wb4(s4, 16, 32, 66, 73, 78) in
  wb4(s5, 20, 65, 82, 89, 10); // len=24

fn fx_file_type(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 70, 76, 65) in
  wb2(s4, 16, 67, 10); // len=18

fn fx_trk_nofile(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 84, 82, 65, 67) in
  let s2 = wb4(s1, 4, 75, 32, 48, 49) in
  let s3 = wb4(s2, 8, 32, 65, 85, 68) in
  let s4 = wb4(s3, 12, 73, 79, 10, 32) in
  let s5 = wb4(s4, 16, 32, 73, 78, 68) in
  let s6 = wb4(s5, 20, 69, 88, 32, 48) in
  let s7 = wb4(s6, 24, 49, 32, 48, 48) in
  let s8 = wb4(s7, 28, 58, 48, 48, 58) in
  wb1(wb2(s8, 32, 48, 48), 34, 10); // len=35

fn fx_trk_no01(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 84) in
  let s11 = wb4(s10, 40, 82, 65, 67, 75) in
  let s12 = wb4(s11, 44, 32, 48, 50, 32) in
  let s13 = wb4(s12, 48, 65, 85, 68, 73) in
  let s14 = wb4(s13, 52, 79, 10, 32, 32) in
  let s15 = wb4(s14, 56, 32, 32, 73, 78) in
  let s16 = wb4(s15, 60, 68, 69, 88, 32) in
  let s17 = wb4(s16, 64, 48, 49, 32, 48) in
  let s18 = wb4(s17, 68, 49, 58, 48, 48) in
  wb4(s18, 72, 58, 48, 48, 10); // len=76

fn fx_trk_00(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 48, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_trk_badnum(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 49, 65, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_trk_eq(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 50, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  let s15 = wb4(s14, 56, 48, 48, 10, 32) in
  let s16 = wb4(s15, 60, 32, 84, 82, 65) in
  let s17 = wb4(s16, 64, 67, 75, 32, 48) in
  let s18 = wb4(s17, 68, 50, 32, 65, 85) in
  let s19 = wb4(s18, 72, 68, 73, 79, 10) in
  let s20 = wb4(s19, 76, 32, 32, 32, 32) in
  let s21 = wb4(s20, 80, 73, 78, 68, 69) in
  let s22 = wb4(s21, 84, 88, 32, 48, 49) in
  let s23 = wb4(s22, 88, 32, 48, 49, 58) in
  let s24 = wb4(s23, 92, 48, 48, 58, 48) in
  wb2(s24, 96, 48, 10); // len=98

fn fx_trk_dec(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 50, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  let s15 = wb4(s14, 56, 48, 48, 10, 32) in
  let s16 = wb4(s15, 60, 32, 84, 82, 65) in
  let s17 = wb4(s16, 64, 67, 75, 32, 48) in
  let s18 = wb4(s17, 68, 49, 32, 65, 85) in
  let s19 = wb4(s18, 72, 68, 73, 79, 10) in
  let s20 = wb4(s19, 76, 32, 32, 32, 32) in
  let s21 = wb4(s20, 80, 73, 78, 68, 69) in
  let s22 = wb4(s21, 84, 88, 32, 48, 49) in
  let s23 = wb4(s22, 88, 32, 48, 49, 58) in
  let s24 = wb4(s23, 92, 48, 48, 58, 48) in
  wb2(s24, 96, 48, 10); // len=98

fn fx_trk_mode(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 77) in
  let s9 = wb4(s8, 32, 79, 68, 69, 49) in
  let s10 = wb4(s9, 36, 47, 57, 57, 57) in
  let s11 = wb4(s10, 40, 57, 10, 32, 32) in
  let s12 = wb4(s11, 44, 32, 32, 73, 78) in
  let s13 = wb4(s12, 48, 68, 69, 88, 32) in
  let s14 = wb4(s13, 52, 48, 49, 32, 48) in
  let s15 = wb4(s14, 56, 48, 58, 48, 48) in
  wb4(s15, 60, 58, 48, 48, 10); // len=64

fn fx_idx_notrk(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 73, 78) in
  let s7 = wb4(s6, 24, 68, 69, 88, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 48) in
  let s9 = wb4(s8, 32, 48, 58, 48, 48) in
  wb4(s9, 36, 58, 48, 48, 10); // len=40

fn fx_idx_badnum(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 88) in
  let s13 = wb4(s12, 48, 88, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_idx_fmt(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 45, 48, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_idx_ss(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 54, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_idx_ff(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 49, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb1(wb2(s14, 56, 55, 53), 58, 10); // len=59

fn fx_idx_nonmono(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 48, 32, 48, 49) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  let s15 = wb4(s14, 56, 48, 48, 10, 32) in
  let s16 = wb4(s15, 60, 32, 32, 32, 73) in
  let s17 = wb4(s16, 64, 78, 68, 69, 88) in
  let s18 = wb4(s17, 68, 32, 48, 49, 32) in
  let s19 = wb4(s18, 72, 48, 48, 58, 53) in
  let s20 = wb4(s19, 76, 57, 58, 55, 52) in
  wb1(s20, 80, 10); // len=81

fn fx_notrk(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  wb4(s4, 16, 65, 82, 89, 10); // len=20

fn fx_end_no01(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 48, 49, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 48) in
  let s13 = wb4(s12, 48, 48, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  wb1(wb2(s14, 56, 48, 48), 58, 10); // len=59

fn fx_max_msf(s:ints) -> ints =
  let s0 = zero_range(s, 0, 200) in
  let s1 = wb4(s0, 0, 70, 73, 76, 69) in
  let s2 = wb4(s1, 4, 32, 34, 97, 46) in
  let s3 = wb4(s2, 8, 98, 105, 110, 34) in
  let s4 = wb4(s3, 12, 32, 66, 73, 78) in
  let s5 = wb4(s4, 16, 65, 82, 89, 10) in
  let s6 = wb4(s5, 20, 32, 32, 84, 82) in
  let s7 = wb4(s6, 24, 65, 67, 75, 32) in
  let s8 = wb4(s7, 28, 57, 57, 32, 65) in
  let s9 = wb4(s8, 32, 85, 68, 73, 79) in
  let s10 = wb4(s9, 36, 10, 32, 32, 32) in
  let s11 = wb4(s10, 40, 32, 73, 78, 68) in
  let s12 = wb4(s11, 44, 69, 88, 32, 57) in
  let s13 = wb4(s12, 48, 57, 32, 48, 48) in
  let s14 = wb4(s13, 52, 58, 48, 48, 58) in
  let s15 = wb4(s14, 56, 48, 48, 10, 32) in
  let s16 = wb4(s15, 60, 32, 32, 32, 73) in
  let s17 = wb4(s16, 64, 78, 68, 69, 88) in
  let s18 = wb4(s17, 68, 32, 48, 49, 32) in
  let s19 = wb4(s18, 72, 57, 57, 58, 53) in
  let s20 = wb4(s19, 76, 57, 58, 55, 52) in
  wb1(s20, 80, 10); // len=81

fn run_h0(s:ints) -> ints =
  let s0 = chk_eq(parse_cue(fx_ok(s), 129), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 1) in
  let s2 = chk_eq(s1, 2, 1026, 2) in
  let s3 = chk_eq(s2, 3, 1027, 3) in
  let s4 = chk_eq(s3, 4, 1028, 2) in
  let s5 = chk_eq(s4, 5, 1036, 1) in
  let s6 = chk_eq(s5, 6, 1037, 1) in
  let s7 = chk_eq(s6, 7, 1038, 9900) in
  let s8 = chk_eq(s7, 8, 1039, 2) in
  let s9 = chk_eq(parse_cue(fx_crlf(s8), 60), 9, 1024, 0) in
  chk_eq(s9, 10, 1036, 2);

fn run_h1(s:ints) -> ints =
  let s11 = chk_eq(parse_cue(fx_mp3(s), 56), 11, 1024, 0) in
  let s12 = chk_eq(s11, 12, 1036, 3) in
  let s13 = chk_eq(parse_cue(fx_aiff(s12), 58), 13, 1024, 0) in
  let s14 = chk_eq(s13, 14, 1036, 4) in
  let s15 = chk_eq(parse_cue(fx_m1_2048(s14), 64), 15, 1037, 2) in
  let s16 = chk_eq(parse_cue(fx_m2_2336(s15), 64), 16, 1037, 4) in
  let s17 = chk_eq(parse_cue(fx_m2_2352(s16), 64), 17, 1037, 5) in
  let s18 = chk_eq(parse_cue(fx_two_files(s17), 121), 18, 1024, 0) in
  let s19 = chk_eq(s18, 19, 1025, 2) in
  let s20 = chk_eq(parse_cue(fx_blank(s19), 64), 20, 1024, 0) in
  chk_eq(parse_cue(fx_max_msf(s20), 81), 21, 1024, 0);

fn run_s0(s:ints) -> ints =
  let s22 = chk_eq(parse_cue(fx_ok(s), 0), 22, 1024, 1) in
  let s23 = chk_eq(parse_cue(fx_unk_dir(s22), 30), 23, 1024, 2) in
  let s24 = chk_eq(parse_cue(fx_file_noq(s23), 18), 24, 1024, 3) in
  let s25 = chk_eq(parse_cue(fx_file_empty(s24), 15), 25, 1024, 3) in
  let s26 = chk_eq(parse_cue(fx_file_uncl(s25), 17), 26, 1024, 3) in
  let s27 = chk_eq(parse_cue(fx_file_trail(s26), 26), 27, 1024, 3) in
  let s28 = chk_eq(parse_cue(fx_file_dotdot(s27), 23), 28, 1024, 4) in
  let s29 = chk_eq(parse_cue(fx_file_slash(s28), 24), 29, 1024, 4) in
  let s30 = chk_eq(parse_cue(fx_file_bslash(s29), 24), 30, 1024, 4) in
  let s31 = chk_eq(parse_cue(fx_file_type(s30), 18), 31, 1024, 5) in
  chk_eq(parse_cue(fx_trk_nofile(s31), 35), 32, 1024, 6);

fn run_s1(s:ints) -> ints =
  let s33 = chk_eq(parse_cue(fx_trk_no01(s), 76), 33, 1024, 6) in
  let s34 = chk_eq(parse_cue(fx_trk_00(s33), 59), 34, 1024, 7) in
  let s35 = chk_eq(parse_cue(fx_trk_badnum(s34), 59), 35, 1024, 7) in
  let s36 = chk_eq(parse_cue(fx_trk_eq(s35), 98), 36, 1024, 7) in
  let s37 = chk_eq(parse_cue(fx_trk_dec(s36), 98), 37, 1024, 7) in
  let s38 = chk_eq(parse_cue(fx_trk_mode(s37), 64), 38, 1024, 8) in
  let s39 = chk_eq(parse_cue(fx_idx_notrk(s38), 40), 39, 1024, 9) in
  let s40 = chk_eq(parse_cue(fx_idx_badnum(s39), 59), 40, 1024, 10) in
  let s41 = chk_eq(parse_cue(fx_idx_fmt(s40), 59), 41, 1024, 11) in
  let s42 = chk_eq(parse_cue(fx_idx_ss(s41), 59), 42, 1024, 11) in
  let s43 = chk_eq(parse_cue(fx_idx_ff(s42), 59), 43, 1024, 11) in
  let s44 = chk_eq(parse_cue(fx_idx_nonmono(s43), 81), 44, 1024, 12) in
  let s45 = chk_eq(parse_cue(fx_notrk(s44), 20), 45, 1024, 13) in
  chk_eq(parse_cue(fx_end_no01(s45), 59), 46, 1024, 13);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7990] (47 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 47 && r(s, 7938) == 47 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1129661697);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 47,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
