// OGC WKT Geometry Header & Ring/Bounds Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, flat iterate(...) (zero nested iterate),
// zero recursion, zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries (all conditional writes via helpers).
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input ASCII WKT bytes (up to 512 B)
//   s[1024..1079] : parser state & outputs
//     1024=err (0=OK, 1=empty, 2=ctrl, 3=bad_type, 4=syntax, 5=paren,
//               6=pt_count, 7=open_ring, 8=wgs84_bounds)
//     1025=in_len, 1026=check_wgs84, 1027=ctrl_err, 1028=mode,
//     1029=geom_type (1=POINT,2=LINESTRING,3=POLYGON,4=MULTIPOINT),
//     1030=is_empty, 1031=type_len, 1032=kw_len, 1033=depth, 1034=max_depth,
//     1035=paren_err, 1036=syn_err, 1037=coord_err, 1038=coord_idx,
//     1039=point_cnt, 1040=ring_cnt, 1041=num_neg, 1042=num_int,
//     1043=num_has_digit, 1044=num_saw_dot, 1045=num_frac_nz,
//     1046=num_frac_cnt, 1047=num_frac_scaled, 1048=num_saw_sign,
//     1049=num_overflow, 1050=num_saw_frac_digit,
//     1051=cur_x_sig, 1052=cur_x_frac, 1053=cur_y_sig, 1054=cur_y_frac,
//     1055=first_x_sig, 1056=first_x_frac, 1057=first_y_sig, 1058=first_y_frac,
//     1059=have_first, 1060=ring_open, 1061=expect_sep, 1062=saw_comma,
//     1063=in_mp_pt, 1064=mp_pt_coords, 1065=trailing_err, 1066=saw_close_top,
//     1067=saw_open_top, 1068=pt_in_ring, 1069=bad_type, 1070=saw_non_ws
//   s[2048..2079] : uppercase keyword/type buffer (up to 32 B)
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x574B5432)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn w_if(s:ints, slot:int, go:int, val:int) -> ints =
  let cur = r(s, slot) in w(s, slot, go == 1 ? val : cur);

fn set_flag(s:ints, slot:int, cond:int) -> ints =
  let cur = r(s, slot) in w(s, slot, cond == 1 ? 1 : cur);

fn inc_if(s:ints, slot:int, cond:int) -> ints =
  let cur = r(s, slot) in w(s, slot, cur + (cond == 1 ? 1 : 0));

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn to_upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;

// Exact uppercase type/keyword matching over s[2048..2048+n-1]
fn match_point(s:ints, n:int) -> int =
  (n == 5 && u8(s,2048)==80 && u8(s,2049)==79 && u8(s,2050)==73 && u8(s,2051)==78 && u8(s,2052)==84) ? 1 : 0;

fn match_linestring(s:ints, n:int) -> int =
  (n == 10 && u8(s,2048)==76 && u8(s,2049)==73 && u8(s,2050)==78 && u8(s,2051)==69 && u8(s,2052)==83 &&
   u8(s,2053)==84 && u8(s,2054)==82 && u8(s,2055)==73 && u8(s,2056)==78 && u8(s,2057)==71) ? 1 : 0;

fn match_polygon(s:ints, n:int) -> int =
  (n == 7 && u8(s,2048)==80 && u8(s,2049)==79 && u8(s,2050)==76 && u8(s,2051)==89 &&
   u8(s,2052)==71 && u8(s,2053)==79 && u8(s,2054)==78) ? 1 : 0;

fn match_multipoint(s:ints, n:int) -> int =
  (n == 10 && u8(s,2048)==77 && u8(s,2049)==85 && u8(s,2050)==76 && u8(s,2051)==84 && u8(s,2052)==73 &&
   u8(s,2053)==80 && u8(s,2054)==79 && u8(s,2055)==73 && u8(s,2056)==78 && u8(s,2057)==84) ? 1 : 0;

fn match_empty(s:ints, n:int) -> int =
  (n == 5 && u8(s,2048)==69 && u8(s,2049)==77 && u8(s,2050)==80 && u8(s,2051)==84 && u8(s,2052)==89) ? 1 : 0;

fn get_geom_type(s:ints) -> int =
  let n = r(s, 1031) in
  match_point(s, n) == 1 ? 1 :
  match_linestring(s, n) == 1 ? 2 :
  match_polygon(s, n) == 1 ? 3 :
  match_multipoint(s, n) == 1 ? 4 : 0;

fn push_type_char_if(s:ints, go:int, c:int) -> ints =
  let n = r(s, 1031) in
  let ok = (go == 1 && n < 24) ? 1 : 0 in
  let idx = ok == 1 ? n : 24 in
  let s1 = w_if(s, 2048 + idx, ok, to_upper(c)) in
  let s2 = w_if(s1, 1031, ok, n + 1) in
  set_flag(s2, 1069, (go == 1 && n >= 24) ? 1 : 0);

fn push_kw_char_if(s:ints, go:int, c:int) -> ints =
  let n = r(s, 1032) in
  let ok = (go == 1 && n < 24) ? 1 : 0 in
  let idx = ok == 1 ? n : 24 in
  let s1 = w_if(s, 2048 + idx, ok, to_upper(c)) in
  let s2 = w_if(s1, 1032, ok, n + 1) in
  set_flag(s2, 1036, (go == 1 && n >= 24) ? 1 : 0);

fn reset_num_if(s:ints, go:int) -> ints =
  let s1 = w_if(s, 1041, go, 0) in
  let s2 = w_if(s1, 1042, go, 0) in
  let s3 = w_if(s2, 1043, go, 0) in
  let s4 = w_if(s3, 1044, go, 0) in
  let s5 = w_if(s4, 1045, go, 0) in
  let s6 = w_if(s5, 1046, go, 0) in
  let s7 = w_if(s6, 1047, go, 0) in
  let s8 = w_if(s7, 1048, go, 0) in
  let s9 = w_if(s8, 1049, go, 0) in
  w_if(s9, 1050, go, 0);

fn num_sign_if(s:ints, go:int, c:int) -> ints =
  let bad = (go == 1 && (r(s, 1048) == 1 || r(s, 1043) == 1 || r(s, 1044) == 1 || c != 45)) ? 1 : 0 in
  let s1 = set_flag(s, 1036, bad) in
  let s2 = w_if(s1, 1041, go, c == 45 ? 1 : 0) in
  w_if(s2, 1048, go, 1);

fn num_dot_if(s:ints, go:int) -> ints =
  let bad = (go == 1 && (r(s, 1044) == 1 || r(s, 1043) == 0)) ? 1 : 0 in
  let s1 = set_flag(s, 1036, bad) in
  w_if(s1, 1044, go, 1);

fn num_digit_if(s:ints, go:int, d:int) -> ints =
  let dot = r(s, 1044) in
  let cur_i = r(s, 1042) in
  let fc = r(s, 1046) in
  let fs = r(s, 1047) in
  let g_int = (go == 1 && dot == 0) ? 1 : 0 in
  let g_frc = (go == 1 && dot == 1) ? 1 : 0 in
  let ov = (g_int == 1 && cur_i > 100000) ? 1 : 0 in
  let s1 = set_flag(s, 1049, ov) in
  let s2 = w_if(s1, 1042, (g_int == 1 && ov == 0) ? 1 : 0, cur_i * 10 + d) in
  let s3 = set_flag(s2, 1043, g_int) in
  let s4 = set_flag(s3, 1050, g_frc) in
  let s5 = set_flag(s4, 1045, (g_frc == 1 && d != 0) ? 1 : 0) in
  let s6 = w_if(s5, 1047, (g_frc == 1 && fc < 6) ? 1 : 0, fs * 10 + d) in
  w_if(s6, 1046, (g_frc == 1 && fc < 6) ? 1 : 0, fc + 1);

// Scale fractional value to 6 decimal places (for exact ring equality like 1.5 == 1.50)
fn scale6(val:int, cnt:int) -> int =
  cnt == 0 ? 0 :
  cnt == 1 ? val * 100000 :
  cnt == 2 ? val * 10000 :
  cnt == 3 ? val * 1000 :
  cnt == 4 ? val * 100 :
  cnt == 5 ? val * 10 : val;

fn store_cur_coord_if(s:ints, go:int, cidx:int, sig:int, frac6:int) -> ints =
  let gx = (go == 1 && cidx == 0) ? 1 : 0 in
  let gy = (go == 1 && cidx == 1) ? 1 : 0 in
  let s1 = w_if(s, 1051, gx, sig) in
  let s2 = w_if(s1, 1052, gx, frac6) in
  let s3 = w_if(s2, 1053, gy, sig) in
  w_if(s3, 1054, gy, frac6);

fn record_first_pt_if(s:ints, go:int) -> ints =
  let hf = r(s, 1059) in
  let do_rec = (go == 1 && hf == 0) ? 1 : 0 in
  let s1 = w_if(s, 1055, do_rec, r(s, 1051)) in
  let s2 = w_if(s1, 1056, do_rec, r(s, 1052)) in
  let s3 = w_if(s2, 1057, do_rec, r(s, 1053)) in
  let s4 = w_if(s3, 1058, do_rec, r(s, 1054)) in
  set_flag(s4, 1059, do_rec);

fn finish_point_if(s:ints, go:int) -> ints =
  let s1 = inc_if(s, 1039, go) in
  let s2 = inc_if(s1, 1068, go) in
  let s3 = record_first_pt_if(s2, go) in
  let s4 = w_if(s3, 1038, go, 0) in
  w_if(s4, 1061, go, 1);

fn finish_num_if(s:ints, go:int) -> ints =
  let has_d = r(s, 1043) in
  let saw_dot = r(s, 1044) in
  let saw_fd = r(s, 1050) in
  let ov = r(s, 1049) in
  let neg = r(s, 1041) in
  let iv = r(s, 1042) in
  let fnz = r(s, 1045) in
  let fc = r(s, 1046) in
  let fs = r(s, 1047) in
  let cidx = r(s, 1038) in
  let chk = r(s, 1026) in
  let bad_syn = (go == 1 && (has_d == 0 || (saw_dot == 1 && saw_fd == 0))) ? 1 : 0 in
  let lim = cidx == 0 ? 180 : 90 in
  let oob = (go == 1 && chk == 1 && (ov == 1 || iv > lim || (iv == lim && fnz == 1))) ? 1 : 0 in
  let sig = neg == 1 ? (0 - iv) : iv in
  let frac6 = neg == 1 ? (0 - scale6(fs, fc)) : scale6(fs, fc) in
  let s1 = set_flag(s, 1036, bad_syn) in
  let s2 = set_flag(s1, 1037, oob) in
  let s3 = set_flag(s2, 1036, (go == 1 && cidx > 1) ? 1 : 0) in
  let s4 = store_cur_coord_if(s3, go, cidx, sig, frac6) in
  let s5 = inc_if(s4, 1064, go) in
  let s6 = finish_point_if(s5, (go == 1 && cidx == 1) ? 1 : 0) in
  let s7 = w_if(s6, 1038, (go == 1 && cidx == 0) ? 1 : 0, 1) in
  let s8 = w_if(s7, 1062, go, 0) in
  reset_num_if(s8, go);

fn check_ring_close_if(s:ints, go:int) -> ints =
  let same = (r(s, 1051) == r(s, 1055) && r(s, 1052) == r(s, 1056) &&
              r(s, 1053) == r(s, 1057) && r(s, 1054) == r(s, 1058)) ? 1 : 0 in
  let s1 = set_flag(s, 1060, (go == 1 && same == 0) ? 1 : 0) in
  let s2 = inc_if(s1, 1040, go) in
  let s3 = w_if(s2, 1059, go, 0) in
  w_if(s3, 1068, go, 0);

fn finalize_type_if(s:ints, go:int) -> ints =
  let gt = get_geom_type(s) in
  let s1 = w_if(s, 1029, go, gt) in
  set_flag(s1, 1069, (go == 1 && gt == 0) ? 1 : 0);

fn handle_lparen_if(s:ints, go:int) -> ints =
  let gt = r(s, 1029) in
  let dep = r(s, 1033) in
  let ndep = dep + 1 in
  let maxd = r(s, 1034) in
  let nmax = ndep > maxd ? ndep : maxd in
  let bad_p = (go == 1 && (
      (gt == 1 && dep >= 1) ||
      (gt == 2 && dep >= 1) ||
      (gt == 3 && dep >= 2) ||
      (gt == 4 && dep >= 2))) ? 1 : 0 in
  let s1 = set_flag(s, 1035, bad_p) in
  let s2 = w_if(s1, 1033, go, ndep) in
  let s3 = w_if(s2, 1034, go, nmax) in
  let s4 = set_flag(s3, 1067, (go == 1 && dep == 0) ? 1 : 0) in
  let s5 = w_if(s4, 1063, (go == 1 && gt == 4 && dep == 1) ? 1 : 0, 1) in
  let s6 = w_if(s5, 1064, (go == 1 && gt == 4 && dep == 1) ? 1 : 0, 0) in
  let s7 = w_if(s6, 1062, go, 0) in
  let s8 = w_if(s7, 1061, go, 0) in
  let s9 = w_if(s8, 1038, go, 0) in
  w_if(s9, 1028, go, 4);

fn handle_rparen_if(s:ints, go:int) -> ints =
  let gt = r(s, 1029) in
  let dep = r(s, 1033) in
  let cidx = r(s, 1038) in
  let sc = r(s, 1062) in
  let in_mp = r(s, 1063) in
  let mpc = r(s, 1064) in
  let p_err = (go == 1 && dep == 0) ? 1 : 0 in
  let bad_c = (go == 1 && (cidx == 1 || sc == 1)) ? 1 : 0 in
  let bad_mp = (go == 1 && gt == 4 && in_mp == 1 && mpc != 2) ? 1 : 0 in
  let ndep = dep > 0 ? (dep - 1) : 0 in
  let close_ring = (go == 1 && gt == 3 && dep == 2) ? 1 : 0 in
  let close_mp = (go == 1 && gt == 4 && dep == 2) ? 1 : 0 in
  let close_top = (go == 1 && dep == 1) ? 1 : 0 in
  let s1 = set_flag(s, 1035, p_err) in
  let s2 = set_flag(s1, 1036, (bad_c == 1 || bad_mp == 1) ? 1 : 0) in
  let s3 = check_ring_close_if(s2, close_ring) in
  let s4 = inc_if(s3, 1040, close_mp) in
  let s5 = w_if(s4, 1063, close_mp, 0) in
  let s6 = w_if(s5, 1033, go, ndep) in
  let s7 = w_if(s6, 1062, go, 0) in
  let s8 = set_flag(s7, 1066, close_top) in
  w_if(s8, 1028, go, close_top == 1 ? 8 : 7);

fn finalize_empty_if(s:ints, go:int) -> ints =
  let is_emp = match_empty(s, r(s, 1032)) in
  let s1 = set_flag(s, 1030, (go == 1 && is_emp == 1) ? 1 : 0) in
  let s2 = set_flag(s1, 1036, (go == 1 && is_emp == 0) ? 1 : 0) in
  w_if(s2, 1028, go, 8);

// Mode step helpers
fn step_m0(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_al = (go == 1 && is_alpha(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_al == 0) ? 1 : 0 in
  let s1 = push_type_char_if(s, g_al, c) in
  let s2 = w_if(s1, 1028, g_al, 1) in
  set_flag(s2, 1036, g_bd);

fn step_m1(s:ints, go:int, c:int) -> ints =
  let g_al = (go == 1 && is_alpha(c) == 1) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_lp = (go == 1 && c == 40) ? 1 : 0 in
  let g_bd = (go == 1 && g_al == 0 && g_ws == 0 && g_lp == 0) ? 1 : 0 in
  let s1 = push_type_char_if(s, g_al, c) in
  let s2 = finalize_type_if(s1, (g_ws == 1 || g_lp == 1) ? 1 : 0) in
  let s3 = w_if(s2, 1028, g_ws, 2) in
  let s4 = handle_lparen_if(s3, g_lp) in
  set_flag(s4, 1036, g_bd);

fn step_m2(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_lp = (go == 1 && c == 40) ? 1 : 0 in
  let g_al = (go == 1 && is_alpha(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_lp == 0 && g_al == 0) ? 1 : 0 in
  let s1 = handle_lparen_if(s, g_lp) in
  let s2 = w_if(s1, 1032, g_al, 0) in
  let s3 = push_kw_char_if(s2, g_al, c) in
  let s4 = w_if(s3, 1028, g_al, 3) in
  set_flag(s4, 1036, g_bd);

fn step_m3(s:ints, go:int, c:int) -> ints =
  let g_al = (go == 1 && is_alpha(c) == 1) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_al == 0 && g_ws == 0) ? 1 : 0 in
  let s1 = push_kw_char_if(s, g_al, c) in
  let s2 = finalize_empty_if(s1, g_ws) in
  set_flag(s2, 1036, g_bd);

fn step_m4(s:ints, go:int, c:int) -> ints =
  let gt = r(s, 1029) in
  let dep = r(s, 1033) in
  let cidx = r(s, 1038) in
  let need_lp = ((gt == 3 || gt == 4) && dep == 1) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_lp = (go == 1 && c == 40) ? 1 : 0 in
  let g_rp = (go == 1 && c == 41) ? 1 : 0 in
  let g_sg = (go == 1 && (c == 45 || c == 43)) ? 1 : 0 in
  let g_dg = (go == 1 && is_digit(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_lp == 0 && g_rp == 0 && g_sg == 0 && g_dg == 0) ? 1 : 0 in
  let g_num = (g_sg == 1 || g_dg == 1) ? 1 : 0 in
  let bad_num_here = (g_num == 1 && need_lp == 1) ? 1 : 0 in
  let bad_lp_here = (g_lp == 1 && need_lp == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1036, (g_bd == 1 || bad_num_here == 1 || bad_lp_here == 1) ? 1 : 0) in
  let s2 = handle_lparen_if(s1, (g_lp == 1 && need_lp == 1) ? 1 : 0) in
  let s3 = handle_rparen_if(s2, g_rp) in
  let s4 = reset_num_if(s3, (g_num == 1 && need_lp == 0) ? 1 : 0) in
  let s5 = num_sign_if(s4, (g_sg == 1 && need_lp == 0) ? 1 : 0, c) in
  let s6 = num_digit_if(s5, (g_dg == 1 && need_lp == 0) ? 1 : 0, c - 48) in
  let s7 = w_if(s6, 1028, (g_num == 1 && need_lp == 0) ? 1 : 0, 5) in
  set_flag(s7, 1036, (g_num == 1 && need_lp == 0 && cidx > 1) ? 1 : 0);

fn step_m5(s:ints, go:int, c:int) -> ints =
  let g_dg = (go == 1 && is_digit(c) == 1) ? 1 : 0 in
  let g_dt = (go == 1 && c == 46) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_cm = (go == 1 && c == 44) ? 1 : 0 in
  let g_rp = (go == 1 && c == 41) ? 1 : 0 in
  let g_bd = (go == 1 && g_dg == 0 && g_dt == 0 && g_ws == 0 && g_cm == 0 && g_rp == 0) ? 1 : 0 in
  let g_end = (g_ws == 1 || g_cm == 1 || g_rp == 1) ? 1 : 0 in
  let s1 = num_digit_if(s, g_dg, c - 48) in
  let s2 = num_dot_if(s1, g_dt) in
  let s3 = finish_num_if(s2, g_end) in
  let s4 = w_if(s3, 1028, g_ws, 6) in
  let s5 = w_if(s4, 1062, g_cm, 1) in
  let s6 = w_if(s5, 1061, g_cm, 0) in
  let s7 = w_if(s6, 1028, g_cm, 4) in
  let s8 = handle_rparen_if(s7, g_rp) in
  set_flag(s8, 1036, g_bd);

fn step_m6(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_cm = (go == 1 && c == 44) ? 1 : 0 in
  let g_rp = (go == 1 && c == 41) ? 1 : 0 in
  let g_sg = (go == 1 && (c == 45 || c == 43)) ? 1 : 0 in
  let g_dg = (go == 1 && is_digit(c) == 1) ? 1 : 0 in
  let g_num = (g_sg == 1 || g_dg == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_cm == 0 && g_rp == 0 && g_num == 0) ? 1 : 0 in
  let cidx = r(s, 1038) in
  let bad_cm = (g_cm == 1 && cidx != 0) ? 1 : 0 in
  let bad_num = (g_num == 1 && cidx != 1) ? 1 : 0 in
  let s1 = set_flag(s, 1036, (g_bd == 1 || bad_cm == 1 || bad_num == 1) ? 1 : 0) in
  let s2 = w_if(s1, 1062, g_cm, 1) in
  let s3 = w_if(s2, 1061, g_cm, 0) in
  let s4 = w_if(s3, 1028, g_cm, 4) in
  let s5 = reset_num_if(s4, (g_num == 1 && cidx == 1) ? 1 : 0) in
  let s6 = num_sign_if(s5, (g_sg == 1 && cidx == 1) ? 1 : 0, c) in
  let s7 = num_digit_if(s6, (g_dg == 1 && cidx == 1) ? 1 : 0, c - 48) in
  let s8 = w_if(s7, 1028, (g_num == 1 && cidx == 1) ? 1 : 0, 5) in
  handle_rparen_if(s8, g_rp);

fn step_m7(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_cm = (go == 1 && c == 44) ? 1 : 0 in
  let g_rp = (go == 1 && c == 41) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_cm == 0 && g_rp == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1036, g_bd) in
  let s2 = w_if(s1, 1062, g_cm, 1) in
  let s3 = w_if(s2, 1028, g_cm, 4) in
  handle_rparen_if(s3, g_rp);

fn step_m8(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_rp = (go == 1 && c == 41) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_rp == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1035, g_rp) in
  set_flag(s1, 1065, g_bd);

fn scan_dispatch(s:ints, m:int, c:int) -> ints =
  let s1 = step_m0(s, m == 0 ? 1 : 0, c) in
  let s2 = step_m1(s1, m == 1 ? 1 : 0, c) in
  let s3 = step_m2(s2, m == 2 ? 1 : 0, c) in
  let s4 = step_m3(s3, m == 3 ? 1 : 0, c) in
  let s5 = step_m4(s4, m == 4 ? 1 : 0, c) in
  let s6 = step_m5(s5, m == 5 ? 1 : 0, c) in
  let s7 = step_m6(s6, m == 6 ? 1 : 0, c) in
  let s8 = step_m7(s7, m == 7 ? 1 : 0, c) in
  step_m8(s8, m == 8 ? 1 : 0, c);

fn scan_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  let m = r(s, 1028) in
  let is_ctrl = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0 in
  let nws = is_ws(c) == 0 ? 1 : 0 in
  let s0 = set_flag(s, 1027, is_ctrl) in
  let s1 = set_flag(s0, 1070, nws) in
  scan_dispatch(s1, m, c);

fn finalize_eof(s:ints) -> ints =
  let m = r(s, 1028) in
  let s1 = finalize_empty_if(s, m == 3 ? 1 : 0) in
  s1;

fn compute_err(s:ints) -> int =
  let in_len = r(s, 1025) in
  let nws = r(s, 1070) in
  let ctrl = r(s, 1027) in
  let bt = r(s, 1069) in
  let gt = r(s, 1029) in
  let emp = r(s, 1030) in
  let dep = r(s, 1033) in
  let pe = r(s, 1035) in
  let se = r(s, 1036) in
  let trl = r(s, 1065) in
  let ce = r(s, 1037) in
  let pc = r(s, 1039) in
  let ro = r(s, 1060) in
  let m = r(s, 1028) in
  (in_len == 0 || nws == 0) ? 1 :
  ctrl == 1 ? 2 :
  (bt == 1 || gt == 0) ? 3 :
  (pe == 1 || dep != 0) ? 5 :
  (se == 1 || trl == 1 || m != 8) ? 4 :
  ce == 1 ? 8 :
  emp == 1 ? 0 :
  ((gt == 1 && pc != 1) || (gt == 2 && pc < 2) || (gt == 3 && pc < 4) || (gt == 4 && pc < 1)) ? 6 :
  (gt == 3 && ro == 1) ? 7 : 0;

fn clear_state(s:ints) -> ints =
  zero_range(zero_range(s, 1024, 64), 2048, 32);

fn validate_wkt_fin(s:ints) -> ints =
  w(s, 1024, compute_err(s));

fn validate_wkt(s:ints, in_len:int, chk_wgs:int) -> ints =
  let s0 = w(w(clear_state(s), 1025, in_len), 1026, chk_wgs) in
  let s1 = iterate(scan_step, in_len > 0 ? in_len : 0, s0, 0) in
  let s2 = finalize_eof(s1) in
  validate_wkt_fin(s2);

// Helpers to build test byte buffers
fn pb(s:ints, p:int, v:int) -> ints = w(s, p, v & 255);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, p, a), p+1, b), p+2, c), p+3, d);
fn w6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  pb(pb(w4(s, p, a, b, c, d), p+4, e), p+5, f);
fn w8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w4(w4(s, p, a, b, c, d), p+4, e, f, g, h);

// Common WKT prefixes
fn wr_POINT(s:ints, p:int) -> ints = pb(w4(s, p, 80,79,73,78), p+4, 84); // POINT (5)
fn wr_point(s:ints, p:int) -> ints = pb(w4(s, p, 112,111,105,110), p+4, 116); // point (5)
fn wr_EMPTY(s:ints, p:int) -> ints = pb(w4(s, p, 69,77,80,84), p+4, 89); // EMPTY (5)
fn wr_LS(s:ints, p:int) -> ints = w6(w4(s, p, 76,73,78,69), p+4, 83,84,82,73,78,71); // LINESTRING (10)
fn wr_POLY(s:ints, p:int) -> ints = pb(w6(s, p, 80,79,76,89,71,79), p+6, 78); // POLYGON (7)
fn wr_MP(s:ints, p:int) -> ints = w6(w4(s, p, 77,85,76,84), p+4, 73,80,79,73,78,84); // MULTIPOINT (10)

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let cur_p = r(s, 7937) in
  let cur_lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok == 1 ? 1 : 0) in
  let s2 = w(s1, 7937, ok == 1 ? (cur_p + 1) : cur_p) in
  w(s2, 7939, ok == 1 ? cur_lf : idx);

fn chk_err(v:ints, idx:int, want:int) -> ints =
  rec_chk(v, idx, r(v, 1024) == want ? 1 : 0);

fn chk_ok_t_p(v:ints, idx:int, gt:int, pc:int) -> ints =
  rec_chk(v, idx, (r(v, 1024) == 0 && r(v, 1029) == gt && r(v, 1039) == pc) ? 1 : 0);

fn chk_emp(v:ints, idx:int, gt:int) -> ints =
  rec_chk(v, idx, (r(v, 1024) == 0 && r(v, 1029) == gt && r(v, 1030) == 1) ? 1 : 0);

// 44 self-test vectors
// 0: POINT (10 20)
fn test_00(s:ints) -> ints =
  let b = w8(wr_POINT(zero_range(s, 0, 32), 0), 5, 32,40,49,48,32,50,48,41) in
  chk_ok_t_p(validate_wkt(b, 13, 1), 0, 1, 1);
// 1: point(30.5 -45.25)
fn test_01(s:ints) -> ints =
  let b0 = w6(wr_point(zero_range(s, 0, 32), 0), 5, 40,51,48,46,53,32) in
  let b = w6(pb(b0, 11, 45), 12, 52,53,46,50,53,41) in
  chk_ok_t_p(validate_wkt(b, 18, 1), 1, 1, 1);
// 2: POINT EMPTY
fn test_02(s:ints) -> ints =
  let b = wr_EMPTY(pb(wr_POINT(zero_range(s, 0, 24), 0), 5, 32), 6) in
  chk_emp(validate_wkt(b, 11, 1), 2, 1);
// 3: Point empty
fn test_03(s:ints) -> ints =
  let b = w6(pb(wr_point(zero_range(s, 0, 24), 0), 0, 80), 5, 32,101,109,112,116,121) in
  chk_emp(validate_wkt(b, 11, 1), 3, 1);
// 4: LINESTRING EMPTY
fn test_04(s:ints) -> ints =
  let b = wr_EMPTY(pb(wr_LS(zero_range(s, 0, 24), 0), 10, 32), 11) in
  chk_emp(validate_wkt(b, 16, 1), 4, 2);
// 5: POLYGON EMPTY
fn test_05(s:ints) -> ints =
  let b = wr_EMPTY(pb(wr_POLY(zero_range(s, 0, 24), 0), 7, 32), 8) in
  chk_emp(validate_wkt(b, 13, 1), 5, 3);
// 6: MULTIPOINT EMPTY
fn test_06(s:ints) -> ints =
  let b = wr_EMPTY(pb(wr_MP(zero_range(s, 0, 24), 0), 10, 32), 11) in
  chk_emp(validate_wkt(b, 16, 1), 6, 4);
// 7: POINT (0 0)
fn test_07(s:ints) -> ints =
  let b = w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,48,32,48,41) in
  chk_err(validate_wkt(b, 11, 1), 7, 0);
// 8: POINT (-180 -90)
fn test_08(s:ints) -> ints =
  let b0 = w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,45,49,56,48) in
  let b = pb(w4(b0, 11, 32,45,57,48), 15, 41) in
  chk_err(validate_wkt(b, 16, 1), 8, 0);
// 9: POINT (180 90)
fn test_09(s:ints) -> ints =
  let b = w4(w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,49,56,48,32), 11, 57,48,41,32) in
  chk_err(validate_wkt(b, 14, 1), 9, 0);
// 10: POINT (-180.0 90.00)
fn test_10(s:ints) -> ints =
  let b0 = w8(wr_POINT(zero_range(s, 0, 32), 0), 5, 32,40,45,49,56,48,46,48) in
  let b = w6(pb(b0, 13, 32), 14, 57,48,46,48,48,41) in
  chk_err(validate_wkt(b, 20, 1), 10, 0);
// 11: "  POINT ( 12.5  34.5 )  "
fn test_11(s:ints) -> ints =
  let b0 = wr_POINT(w4(zero_range(s, 0, 32), 0, 32,32,32,32), 2) in
  let b1 = w8(b0, 7, 32,40,32,49,50,46,53,32) in
  let b = w8(b1, 15, 32,51,52,46,53,32,41,32) in
  chk_err(validate_wkt(b, 23, 1), 11, 0);
// 12: LINESTRING (0 0, 10 10)
fn test_12(s:ints) -> ints =
  let b0 = w8(wr_LS(zero_range(s, 0, 32), 0), 10, 32,40,48,32,48,44,32,49) in
  let b = w4(pb(b0, 18, 48), 19, 32,49,48,41) in
  chk_ok_t_p(validate_wkt(b, 23, 1), 12, 2, 2);
// 13: LINESTRING (0 0, 1 1, 2 0)
fn test_13(s:ints) -> ints =
  let b0 = w8(wr_LS(zero_range(s, 0, 32), 0), 10, 32,40,48,32,48,44,32,49) in
  let b = w8(b0, 18, 32,49,44,32,50,32,48,41) in
  chk_ok_t_p(validate_wkt(b, 26, 1), 13, 2, 3);
// 14: POLYGON ((0 0, 1 0, 1 1, 0 0))
fn test_14(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 48), 0), 7, 32,40,40,48,32,48,44,32) in
  let b1 = w8(b0, 15, 49,32,48,44,32,49,32,49) in
  let b = w6(pb(b1, 23, 44), 24, 32,48,32,48,41,41) in
  chk_ok_t_p(validate_wkt(b, 30, 1), 14, 3, 4);
// 15: POLYGON ((0 0, 2 0, 2 2, 0 2, 0 0))
fn test_15(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 48), 0), 7, 32,40,40,48,32,48,44,32) in
  let b1 = w8(b0, 15, 50,32,48,44,32,50,32,50) in
  let b2 = w6(b1, 23, 44,32,48,32,50,44) in
  let b = w6(b2, 29, 32,48,32,48,41,41) in
  chk_ok_t_p(validate_wkt(b, 35, 1), 15, 3, 5);
// 16: POLYGON ((1.5 2.5, 3 2.5, 3 4, 1.5 2.5))
fn test_16(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 48), 0), 7, 32,40,40,49,46,53,32,50) in
  let b1 = w8(b0, 15, 46,53,44,32,51,32,50,46) in
  let b2 = w8(b1, 23, 53,44,32,51,32,52,44,32) in
  let b3 = w6(b2, 31, 49,46,53,32,50,46) in
  let b = w4(b3, 37, 53,41,41,32) in
  chk_ok_t_p(validate_wkt(b, 40, 1), 16, 3, 4);
// 17: MULTIPOINT ((0 0), (1 2))
fn test_17(s:ints) -> ints =
  let b0 = w8(wr_MP(zero_range(s, 0, 32), 0), 10, 32,40,40,48,32,48,41,44) in
  let b = w8(b0, 18, 32,40,49,32,50,41,41,32) in
  chk_ok_t_p(validate_wkt(b, 25, 1), 17, 4, 2);
// 18: MULTIPOINT ((10 20))
fn test_18(s:ints) -> ints =
  let b0 = w8(wr_MP(zero_range(s, 0, 32), 0), 10, 32,40,40,49,48,32,50,48) in
  let b = w4(b0, 18, 41,41,32,32) in
  chk_ok_t_p(validate_wkt(b, 20, 1), 18, 4, 1);
// 19: POINT (500 500) with check_wgs84=0
fn test_19(s:ints) -> ints =
  let b0 = w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,53,48,48,32) in
  let b = w4(b0, 11, 53,48,48,41) in
  chk_err(validate_wkt(b, 15, 0), 19, 0);
// 20: "" -> err 1
fn test_20(s:ints) -> ints =
  chk_err(validate_wkt(zero_range(s, 0, 16), 0, 1), 20, 1);
// 21: "   " -> err 1
fn test_21(s:ints) -> ints =
  chk_err(validate_wkt(w4(zero_range(s, 0, 16), 0, 32,32,32,32), 3, 1), 21, 1);
// 22: control byte 0x01 -> err 2
fn test_22(s:ints) -> ints =
  let b = pb(w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,48,32,48,41), 11, 1) in
  chk_err(validate_wkt(b, 12, 1), 22, 2);
// 23: NUL byte -> err 2
fn test_23(s:ints) -> ints =
  let b = pb(w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,48,32,48,41), 5, 0) in
  chk_err(validate_wkt(b, 11, 1), 23, 2);
// 24: FOO (0 0) -> err 3
fn test_24(s:ints) -> ints =
  let b = w8(zero_range(s, 0, 16), 0, 70,79,79,32,40,48,32,48) in
  chk_err(validate_wkt(pb(b, 8, 41), 9, 1), 24, 3);
// 25: CIRCLE (0 0) -> err 3
fn test_25(s:ints) -> ints =
  let b = w6(w6(zero_range(s, 0, 16), 0, 67,73,82,67,76,69), 6, 32,40,48,32,48,41) in
  chk_err(validate_wkt(b, 12, 1), 25, 3);
// 26: POINT BOGUS -> err 4
fn test_26(s:ints) -> ints =
  let b = w6(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,66,79,71,85,83) in
  chk_err(validate_wkt(b, 11, 1), 26, 4);
// 27: POINT (10 20 -> err 5 (unclosed)
fn test_27(s:ints) -> ints =
  let b = w8(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,49,48,32,50,48,32) in
  chk_err(validate_wkt(b, 12, 1), 27, 5);
// 28: POINT (10 20)) -> err 5 (stray ')')
fn test_28(s:ints) -> ints =
  let b = pb(w8(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,49,48,32,50,48,41), 13, 41) in
  chk_err(validate_wkt(b, 14, 1), 28, 5);
// 29: POINT () -> err 6 (point count 0 != 1)
fn test_29(s:ints) -> ints =
  let b = w4(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,41,32) in
  chk_err(validate_wkt(b, 8, 1), 29, 6);
// 30: LINESTRING (0 0, 1 1,) -> err 4 (trailing comma)
fn test_30(s:ints) -> ints =
  let b0 = w8(wr_LS(zero_range(s, 0, 32), 0), 10, 32,40,48,32,48,44,32,49) in
  let b = w4(b0, 18, 32,49,44,41) in
  chk_err(validate_wkt(b, 22, 1), 30, 4);
// 31: LINESTRING (,0 0, 1 1) -> err 4 (leading comma)
fn test_31(s:ints) -> ints =
  let b0 = w8(wr_LS(zero_range(s, 0, 32), 0), 10, 32,40,44,48,32,48,44,32) in
  let b = w4(b0, 18, 49,32,49,41) in
  chk_err(validate_wkt(b, 22, 1), 31, 4);
// 32: LINESTRING (0 0) -> err 6 (<2 points)
fn test_32(s:ints) -> ints =
  let b = w6(wr_LS(zero_range(s, 0, 24), 0), 10, 32,40,48,32,48,41) in
  chk_err(validate_wkt(b, 16, 1), 32, 6);
// 33: POINT (10) -> err 4 (missing Y)
fn test_33(s:ints) -> ints =
  let b = w6(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,49,48,41,32) in
  chk_err(validate_wkt(b, 10, 1), 33, 4);
// 34: POINT (10 20 30) -> err 4 (3rd coord)
fn test_34(s:ints) -> ints =
  let b0 = w8(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,49,48,32,50,48,32) in
  let b = w4(b0, 13, 51,48,41,32) in
  chk_err(validate_wkt(b, 16, 1), 34, 4);
// 35: POLYGON ((0 0, 1 0, 1 1, 2 2)) -> err 7 (open ring)
fn test_35(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 40), 0), 7, 32,40,40,48,32,48,44,32) in
  let b1 = w8(b0, 15, 49,32,48,44,32,49,32,49) in
  let b = w6(pb(b1, 23, 44), 24, 32,50,32,50,41,41) in
  chk_err(validate_wkt(b, 30, 1), 35, 7);
// 36: POLYGON ((0 0, 1 0, 0 0)) -> err 6 (<4 points)
fn test_36(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 32), 0), 7, 32,40,40,48,32,48,44,32) in
  let b = w6(w4(b0, 15, 49,32,48,44), 19, 32,48,32,48,41,41) in
  chk_err(validate_wkt(b, 25, 1), 36, 6);
// 37: POLYGON (0 0, 1 0, 1 1, 0 0) -> err 4 (missing inner parens)
fn test_37(s:ints) -> ints =
  let b0 = w8(wr_POLY(zero_range(s, 0, 32), 0), 7, 32,40,48,32,48,44,32,49) in
  let b = w6(b0, 15, 32,48,44,32,49,41) in
  chk_err(validate_wkt(b, 21, 1), 37, 4);
// 38: POINT (181 0) -> err 8
fn test_38(s:ints) -> ints =
  let b = w8(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,49,56,49,32,48,41) in
  chk_err(validate_wkt(b, 13, 1), 38, 8);
// 39: POINT (-180.1 0) -> err 8
fn test_39(s:ints) -> ints =
  let b0 = w8(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,45,49,56,48,46,49) in
  let b = w4(b0, 13, 32,48,41,32) in
  chk_err(validate_wkt(b, 16, 1), 39, 8);
// 40: POINT (0 91) -> err 8
fn test_40(s:ints) -> ints =
  let b = w8(wr_POINT(zero_range(s, 0, 16), 0), 5, 32,40,48,32,57,49,41,32) in
  chk_err(validate_wkt(b, 12, 1), 40, 8);
// 41: POINT (0 -90.5) -> err 8
fn test_41(s:ints) -> ints =
  let b0 = w6(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,48,32,45,57) in
  let b = w4(b0, 11, 48,46,53,41) in
  chk_err(validate_wkt(b, 15, 1), 41, 8);
// 42: POINT (10 20) XYZ -> err 4 (trailing garbage)
fn test_42(s:ints) -> ints =
  let b0 = w8(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,49,48,32,50,48,41) in
  let b = w4(b0, 13, 32,88,89,90) in
  chk_err(validate_wkt(b, 17, 1), 42, 4);
// 43: POINT (1.2.3 4) -> err 4 (double dot)
fn test_43(s:ints) -> ints =
  let b0 = w8(wr_POINT(zero_range(s, 0, 24), 0), 5, 32,40,49,46,50,46,51,32) in
  let b = w4(b0, 13, 52,41,32,32) in
  chk_err(validate_wkt(b, 15, 1), 43, 4);

fn set_overall(s:ints) -> ints =
  let p = r(s, 7937) in
  w(s, 7936, p == 44 ? 1 : 0);

fn main(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(w(
    zero_range(s, 7936, 56),
    7936, 0), 7937, 0), 7938, 44), 7939, 0 - 1),
    7940, 1), 7941, 1), 7942, 1), 7943, 1464554546) in
  let s1 = test_00(s0) in let s2 = test_01(s1) in let s3 = test_02(s2) in let s4 = test_03(s3) in
  let s5 = test_04(s4) in let s6 = test_05(s5) in let s7 = test_06(s6) in let s8 = test_07(s7) in
  let s9 = test_08(s8) in let s10 = test_09(s9) in let s11 = test_10(s10) in let s12 = test_11(s11) in
  let s13 = test_12(s12) in let s14 = test_13(s13) in let s15 = test_14(s14) in let s16 = test_15(s15) in
  let s17 = test_16(s16) in let s18 = test_17(s17) in let s19 = test_18(s18) in let s20 = test_19(s19) in
  let s21 = test_20(s20) in let s22 = test_21(s21) in let s23 = test_22(s22) in let s24 = test_23(s23) in
  let s25 = test_24(s24) in let s26 = test_25(s25) in let s27 = test_26(s26) in let s28 = test_27(s27) in
  let s29 = test_28(s28) in let s30 = test_29(s29) in let s31 = test_30(s30) in let s32 = test_31(s31) in
  let s33 = test_32(s32) in let s34 = test_33(s33) in let s35 = test_34(s34) in let s36 = test_35(s35) in
  let s37 = test_36(s36) in let s38 = test_37(s37) in let s39 = test_38(s38) in let s40 = test_39(s39) in
  let s41 = test_40(s40) in let s42 = test_41(s41) in let s43 = test_42(s42) in let s44 = test_43(s43) in
  set_overall(s44);
