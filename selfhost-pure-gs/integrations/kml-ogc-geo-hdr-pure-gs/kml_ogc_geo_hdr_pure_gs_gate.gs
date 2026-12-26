// OGC KML 2.2 Framing & Coordinates Bounds Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, flat iterate(...) (zero nested iterate),
// zero recursion, zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries (all conditional writes via w_if).
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input ASCII/UTF-8 KML bytes (up to 1024 B)
//   s[1024..1079] : parser state & outputs
//     1024=err, 1025=in_len, 1026=byte_err, 1027=mode, 1028=prev_c, 1029=prev2_c,
//     1030=tag_len, 1031=tag_hash, 1032=tag_bad, 1033=attr_len, 1034=kml_attr_len,
//     1035=saw_decl, 1036=decl_ok, 1037=saw_kml_open, 1038=saw_kml_close,
//     1039=kml_xmlns_eq, 1040=kml_ns_uri, 1041=depth, 1042=depth_overflow,
//     1043=tag_mismatch, 1044=in_coord, 1045=xml_err, 1046=coord_err,
//     1047=coord_cnt, 1048=tuple_active, 1049=tuple_field, 1050=num_neg,
//     1051=num_int, 1052=num_has_digit, 1053=num_saw_dot, 1054=num_frac_nz,
//     1055=num_saw_sign, 1056=num_overflow, 1057=num_saw_frac_digit,
//     1058=num_has_val, 1059=max_depth, 1060=open_tag_cnt, 1061=close_tag_cnt,
//     1062=doc_cnt, 1063=pm_cnt, 1064=pt_cnt, 1065=ls_cnt, 1066=coord_tag_cnt,
//     1067=saw_root_nonkml, 1068=saw_trailing_tag, 1069=decl_started_at0,
//     1070=coord_lon_ok, 1071=coord_lat_ok, 1072=in_kml_open_attr,
//     1073=kml_attr_overflow, 1074=tag_len_overflow, 1075=decl_len,
//     1076=folder_cnt, 1077=name_cnt, 1078=in_quote, 1079=cur_tag_id
//   s[2048..2079] : current tag name buffer (up to 32 B)
//   s[2080..2335] : <kml ...> attribute buffer (up to 256 B)
//   s[2368..2383] : tag stack (depth up to 16)
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x4B4D4C32)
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
fn is_name_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 58 || c == 46) ? 1 : 0;

// Exact tag ID matching over s[2048..2048+tag_len-1]
fn match_kml(s:ints, n:int) -> int =
  (n == 3 && u8(s, 2048) == 107 && u8(s, 2049) == 109 && u8(s, 2050) == 108) ? 1 : 0;
fn match_doc(s:ints, n:int) -> int =
  (n == 8 && u8(s, 2048) == 68 && u8(s, 2049) == 111 && u8(s, 2050) == 99 && u8(s, 2051) == 117 &&
   u8(s, 2052) == 109 && u8(s, 2053) == 101 && u8(s, 2054) == 110 && u8(s, 2055) == 116) ? 1 : 0;
fn match_folder(s:ints, n:int) -> int =
  (n == 6 && u8(s, 2048) == 70 && u8(s, 2049) == 111 && u8(s, 2050) == 108 &&
   u8(s, 2051) == 100 && u8(s, 2052) == 101 && u8(s, 2053) == 114) ? 1 : 0;
fn match_pm(s:ints, n:int) -> int =
  (n == 9 && u8(s, 2048) == 80 && u8(s, 2049) == 108 && u8(s, 2050) == 97 && u8(s, 2051) == 99 &&
   u8(s, 2052) == 101 && u8(s, 2053) == 109 && u8(s, 2054) == 97 && u8(s, 2055) == 114 &&
   u8(s, 2056) == 107) ? 1 : 0;
fn match_name(s:ints, n:int) -> int =
  (n == 4 && u8(s, 2048) == 110 && u8(s, 2049) == 97 && u8(s, 2050) == 109 && u8(s, 2051) == 101) ? 1 : 0;
fn match_point(s:ints, n:int) -> int =
  (n == 5 && u8(s, 2048) == 80 && u8(s, 2049) == 111 && u8(s, 2050) == 105 &&
   u8(s, 2051) == 110 && u8(s, 2052) == 116) ? 1 : 0;
fn match_ls(s:ints, n:int) -> int =
  (n == 10 && u8(s, 2048) == 76 && u8(s, 2049) == 105 && u8(s, 2050) == 110 && u8(s, 2051) == 101 &&
   u8(s, 2052) == 83 && u8(s, 2053) == 116 && u8(s, 2054) == 114 && u8(s, 2055) == 105 &&
   u8(s, 2056) == 110 && u8(s, 2057) == 103) ? 1 : 0;
fn match_coords(s:ints, n:int) -> int =
  (n == 11 && u8(s, 2048) == 99 && u8(s, 2049) == 111 && u8(s, 2050) == 111 && u8(s, 2051) == 114 &&
   u8(s, 2052) == 100 && u8(s, 2053) == 105 && u8(s, 2054) == 110 && u8(s, 2055) == 97 &&
   u8(s, 2056) == 116 && u8(s, 2057) == 101 && u8(s, 2058) == 115) ? 1 : 0;

fn get_tag_id(s:ints) -> int =
  let n = r(s, 1030) in
  match_kml(s, n) == 1 ? 1 :
  match_doc(s, n) == 1 ? 2 :
  match_folder(s, n) == 1 ? 3 :
  match_pm(s, n) == 1 ? 4 :
  match_name(s, n) == 1 ? 5 :
  match_point(s, n) == 1 ? 6 :
  match_ls(s, n) == 1 ? 7 :
  match_coords(s, n) == 1 ? 8 : 0;

// Gated tag helpers (100% pure w_if, zero eager side-effect leaks)
fn reset_tag_if(s:ints, go:int) -> ints =
  let s1 = w_if(s, 1030, go, 0) in
  let s2 = w_if(s1, 1031, go, 0) in
  let s3 = w_if(s2, 1032, go, 0) in
  let s4 = w_if(s3, 1074, go, 0) in
  w_if(s4, 1079, go, 0);

fn push_tag_char_if(s:ints, go:int, c:int) -> ints =
  let tl = r(s, 1030) in
  let h = ((r(s, 1031) * 131) + c) & 1073741823 in
  let ok = (go == 1 && tl < 32) ? 1 : 0 in
  let idx = ok == 1 ? tl : 31 in
  let s1 = w_if(s, 2048 + idx, ok, c) in
  let s2 = w_if(s1, 1030, ok, tl + 1) in
  let s3 = set_flag(s2, 1074, (go == 1 && tl >= 32) ? 1 : 0) in
  w_if(s3, 1031, go, h);

// Gated coordinate helpers
fn reset_num_if(s:ints, go:int) -> ints =
  let s1 = w_if(s, 1050, go, 0) in
  let s2 = w_if(s1, 1051, go, 0) in
  let s3 = w_if(s2, 1052, go, 0) in
  let s4 = w_if(s3, 1053, go, 0) in
  let s5 = w_if(s4, 1054, go, 0) in
  let s6 = w_if(s5, 1055, go, 0) in
  let s7 = w_if(s6, 1056, go, 0) in
  w_if(s7, 1057, go, 0);

fn reset_tuple_if(s:ints, go:int) -> ints =
  let s1 = w_if(s, 1048, go, 0) in
  let s2 = w_if(s1, 1049, go, 0) in
  let s3 = w_if(s2, 1070, go, 0) in
  let s4 = w_if(s3, 1071, go, 0) in
  reset_num_if(s4, go);

fn num_valid_basic(s:ints) -> int =
  let hd = r(s, 1052) in let sd = r(s, 1053) in let sfd = r(s, 1057) in let ov = r(s, 1056) in
  (hd == 1 && ov == 0 && (sd == 0 || sfd == 1)) ? 1 : 0;
fn lon_in_range(s:ints) -> int =
  let iv = r(s, 1051) in let fnz = r(s, 1054) in (iv < 180 || (iv == 180 && fnz == 0)) ? 1 : 0;
fn lat_in_range(s:ints) -> int =
  let iv = r(s, 1051) in let fnz = r(s, 1054) in (iv < 90 || (iv == 90 && fnz == 0)) ? 1 : 0;

fn finish_coord_field_if(s:ints, go:int) -> ints =
  let f = r(s, 1049) in let ok_b = num_valid_basic(s) in
  let cur_lon = r(s, 1070) in let cur_lat = r(s, 1071) in
  let lon_ok = (f == 0 && ok_b == 1 && lon_in_range(s) == 1) ? 1 : cur_lon in
  let lat_ok = (f == 1 && ok_b == 1 && lat_in_range(s) == 1) ? 1 : cur_lat in
  let bad = (go == 1 && (ok_b == 0 || (f == 0 && lon_ok == 0) || (f == 1 && lat_ok == 0) || f > 2)) ? 1 : 0 in
  let s1 = set_flag(s, 1046, bad) in
  let s2 = w_if(s1, 1070, go, lon_ok) in
  w_if(s2, 1071, go, lat_ok);

fn finish_coord_tuple_if(s:ints, go:int) -> ints =
  let act = (go == 1 && r(s, 1048) == 1) ? 1 : 0 in
  let s1 = finish_coord_field_if(s, act) in
  let f = r(s1, 1049) in let lok = r(s1, 1070) in let aok = r(s1, 1071) in
  let bad_t = (act == 1 && (f < 1 || f > 2 || lok == 0 || aok == 0)) ? 1 : 0 in
  let s2 = set_flag(s1, 1046, bad_t) in
  let ce = r(s2, 1046) in
  let s3 = inc_if(s2, 1047, (act == 1 && bad_t == 0 && ce == 0) ? 1 : 0) in
  reset_tuple_if(s3, go);

fn coord_digit_if(s:ints, go:int, d:int) -> ints =
  let sd = r(s, 1053) in let iv = r(s, 1051) in
  let ov = (sd == 0 && iv > 1000000) ? 1 : r(s, 1056) in
  let niv = (sd == 0 && ov == 0) ? (iv * 10 + d) : iv in
  let nfnz = (sd == 1 && d != 0) ? 1 : r(s, 1054) in
  let nsfd = sd == 1 ? 1 : r(s, 1057) in
  let s1 = w_if(s, 1048, go, 1) in
  let s2 = w_if(s1, 1051, go, niv) in
  let s3 = w_if(s2, 1052, go, 1) in
  let s4 = w_if(s3, 1054, go, nfnz) in
  let s5 = w_if(s4, 1056, go, ov) in
  w_if(s5, 1057, go, nsfd);

fn coord_sign_if(s:ints, go:int, c:int) -> ints =
  let bad = (go == 1 && (r(s, 1052) == 1 || r(s, 1053) == 1 || r(s, 1055) == 1)) ? 1 : 0 in
  let neg = (bad == 0 && c == 45) ? 1 : r(s, 1050) in
  let s1 = set_flag(s, 1046, bad) in
  let s2 = w_if(s1, 1048, go, 1) in
  let s3 = w_if(s2, 1050, go, neg) in
  w_if(s3, 1055, go, 1);

fn coord_dot_if(s:ints, go:int) -> ints =
  let bad = (go == 1 && r(s, 1053) == 1) ? 1 : 0 in
  let s1 = set_flag(s, 1046, bad) in
  let s2 = w_if(s1, 1048, go, 1) in
  w_if(s2, 1053, go, 1);

fn coord_comma_if(s:ints, go:int) -> ints =
  let act = (go == 1 && r(s, 1048) == 1) ? 1 : 0 in
  let empty = (go == 1 && r(s, 1048) == 0) ? 1 : 0 in
  let s0 = set_flag(s, 1046, empty) in
  let s1 = finish_coord_field_if(s0, act) in
  let nf = r(s1, 1049) + 1 in
  let s2 = set_flag(s1, 1046, (go == 1 && nf > 2) ? 1 : 0) in
  let s3 = w_if(s2, 1049, go, nf) in
  reset_num_if(s3, go);

fn coord_char_if(s:ints, go:int, c:int) -> ints =
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_cm = (go == 1 && c == 44) ? 1 : 0 in
  let g_dt = (go == 1 && c == 46) ? 1 : 0 in
  let g_sg = (go == 1 && (c == 45 || c == 43)) ? 1 : 0 in
  let g_dg = (go == 1 && is_digit(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_ws == 0 && g_cm == 0 && g_dt == 0 && g_sg == 0 && g_dg == 0) ? 1 : 0 in
  let s1 = finish_coord_tuple_if(s, g_ws) in
  let s2 = coord_comma_if(s1, g_cm) in
  let s3 = coord_dot_if(s2, g_dt) in
  let s4 = coord_sign_if(s3, g_sg, c) in
  let s5 = coord_digit_if(s4, g_dg, c - 48) in
  set_flag(s5, 1046, g_bd);

// Gated tag open / close finalizers
fn update_max_dep_if(s:ints, go:int, ndep:int) -> ints =
  let cur_max = r(s, 1059) in
  w_if(s, 1059, go, ndep > cur_max ? ndep : cur_max);

fn bump_tag_counts_if(s:ints, go:int, tid:int) -> ints =
  let s1 = inc_if(s, 1060, go) in
  let s2 = inc_if(s1, 1062, (go == 1 && tid == 2) ? 1 : 0) in
  let s3 = inc_if(s2, 1076, (go == 1 && tid == 3) ? 1 : 0) in
  let s4 = inc_if(s3, 1063, (go == 1 && tid == 4) ? 1 : 0) in
  let s5 = inc_if(s4, 1077, (go == 1 && tid == 5) ? 1 : 0) in
  let s6 = inc_if(s5, 1064, (go == 1 && tid == 6) ? 1 : 0) in
  let s7 = inc_if(s6, 1065, (go == 1 && tid == 7) ? 1 : 0) in
  inc_if(s7, 1066, (go == 1 && tid == 8) ? 1 : 0);

fn finalize_open_tag_if(s:ints, go:int, self_close:int) -> ints =
  let tl = r(s, 1030) in let tov = r(s, 1074) in
  let bad_len = (go == 1 && (tl == 0 || tov == 1)) ? 1 : 0 in
  let tid = get_tag_id(s) in let th = r(s, 1031) & 1048575 in
  let key = tid > 0 ? tid : (100 + th) in
  let dep = r(s, 1041) in let oc = r(s, 1060) in let kc = r(s, 1038) in
  let is_root = (go == 1 && oc == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1045, bad_len) in
  let s2 = set_flag(s1, 1068, (go == 1 && kc == 1) ? 1 : 0) in
  let s3 = set_flag(s2, 1067, (is_root == 1 && tid != 1) ? 1 : 0) in
  let s4 = set_flag(s3, 1037, (is_root == 1 && tid == 1) ? 1 : 0) in
  let s5 = bump_tag_counts_if(s4, go, tid) in
  let can_push = (go == 1 && self_close == 0 && dep < 16) ? 1 : 0 in
  let ov = (go == 1 && self_close == 0 && dep >= 16) ? 1 : 0 in
  let s6 = set_flag(s5, 1042, ov) in
  let pidx = can_push == 1 ? dep : 15 in
  let s7 = w_if(s6, 2368 + pidx, can_push, key) in
  let ndep = can_push == 1 ? (dep + 1) : dep in
  let s7b = update_max_dep_if(s7, go, ndep) in
  let s8 = w_if(s7b, 1041, can_push, ndep) in
  let enter_coord = (go == 1 && self_close == 0 && tid == 8) ? 1 : 0 in
  let s9 = w_if(w_if(w_if(s8, 1044, go, enter_coord), 1072, go, 0), 1078, go, 0) in
  let s10 = reset_tuple_if(s9, enter_coord) in
  w_if(s10, 1027, go, enter_coord == 1 ? 7 : 0);

fn finalize_close_tag_if(s:ints, go:int) -> ints =
  let tl = r(s, 1030) in let tov = r(s, 1074) in
  let bad_len = (go == 1 && (tl == 0 || tov == 1)) ? 1 : 0 in
  let tid = get_tag_id(s) in let th = r(s, 1031) & 1048575 in
  let key = tid > 0 ? tid : (100 + th) in
  let dep = r(s, 1041) in
  let tidx = dep > 0 ? (dep - 1) : 0 in
  let top = dep > 0 ? r(s, 2368 + tidx) : (0 - 1) in
  let mismatch = (go == 1 && (dep == 0 || top != key)) ? 1 : 0 in
  let ndep = dep > 0 ? (dep - 1) : 0 in
  let s1 = set_flag(s, 1045, bad_len) in
  let s2 = inc_if(s1, 1061, go) in
  let s3 = set_flag(s2, 1043, mismatch) in
  let s4 = w_if(s3, 1041, go, ndep) in
  let s5 = set_flag(s4, 1038, (go == 1 && tid == 1 && ndep == 0 && mismatch == 0) ? 1 : 0) in
  let s6 = w_if(s5, 1044, go, 0) in
  let s7 = w_if(s6, 1072, go, 0) in
  w_if(s7, 1027, go, 0);

fn store_kml_attr_if(s:ints, go:int, c:int) -> ints =
  let al = r(s, 1034) in
  let ok = (go == 1 && al < 256) ? 1 : 0 in
  let idx = ok == 1 ? al : 255 in
  let s1 = w_if(s, 2080 + idx, ok, c) in
  let s2 = w_if(s1, 1034, ok, al + 1) in
  set_flag(s2, 1073, (go == 1 && al >= 256) ? 1 : 0);

// Mode step helpers (small functions, explicit m/c/pc/i, zero giant let chain)
fn step_m0(s:ints, go:int, c:int) -> ints =
  w_if(s, 1027, (go == 1 && c == 60) ? 1 : 0, 1);

fn step_m1(s:ints, go:int, c:int, i:int) -> ints =
  let g_q = (go == 1 && c == 63) ? 1 : 0 in
  let g_sl = (go == 1 && c == 47) ? 1 : 0 in
  let g_al = (go == 1 && is_alpha(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_q == 0 && g_sl == 0 && g_al == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1035, g_q) in
  let s2 = set_flag(s1, 1069, (g_q == 1 && i == 1) ? 1 : 0) in
  let s3 = w_if(s2, 1027, g_q, 2) in
  let s4 = reset_tag_if(s3, (g_sl == 1 || g_al == 1) ? 1 : 0) in
  let s5 = w_if(s4, 1027, g_sl, 6) in
  let s6 = push_tag_char_if(s5, g_al, c) in
  let s7 = w_if(s6, 1027, g_al, 4) in
  let s8 = set_flag(s7, 1045, g_bd) in
  w_if(s8, 1027, g_bd, 0);

fn step_m2(s:ints, go:int, c:int, pc:int) -> ints =
  let done = (go == 1 && pc == 63 && c == 62) ? 1 : 0 in
  w_if(set_flag(s, 1036, done), 1027, done, 0);

fn step_m4(s:ints, go:int, c:int) -> ints =
  let g_gt = (go == 1 && c == 62) ? 1 : 0 in
  let g_sl = (go == 1 && c == 47) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_nm = (go == 1 && is_name_char(c) == 1 && g_gt == 0 && g_sl == 0 && g_ws == 0) ? 1 : 0 in
  let g_bd = (go == 1 && g_gt == 0 && g_sl == 0 && g_ws == 0 && g_nm == 0) ? 1 : 0 in
  let tid = get_tag_id(s) in
  let oc = r(s, 1060) in
  let s1 = finalize_open_tag_if(s, g_gt, 0) in
  let s2 = w_if(s1, 1027, g_sl, 5) in
  let s3 = w_if(s2, 1078, g_sl, 0) in
  let s4 = w_if(s3, 1079, g_ws, tid) in
  let s5 = w_if(s4, 1072, g_ws, (oc == 0 && tid == 1) ? 1 : 0) in
  let s6 = w_if(s5, 1027, g_ws, 5) in
  let s7 = push_tag_char_if(s6, g_nm, c) in
  let s8 = set_flag(s7, 1045, g_bd) in
  w_if(s8, 1027, g_bd, 0);

fn step_m5(s:ints, go:int, c:int, pc:int) -> ints =
  let g_gt = (go == 1 && c == 62) ? 1 : 0 in
  let g_sc = (g_gt == 1 && pc == 47) ? 1 : 0 in
  let g_st = (go == 1 && c != 62 && r(s, 1072) == 1) ? 1 : 0 in
  let s1 = store_kml_attr_if(s, g_st, c) in
  finalize_open_tag_if(s1, g_gt, g_sc);

fn step_m6(s:ints, go:int, c:int) -> ints =
  let g_gt = (go == 1 && c == 62) ? 1 : 0 in
  let g_nm = (go == 1 && is_name_char(c) == 1 && g_gt == 0) ? 1 : 0 in
  let g_ws = (go == 1 && is_ws(c) == 1) ? 1 : 0 in
  let g_bd = (go == 1 && g_gt == 0 && g_nm == 0 && g_ws == 0) ? 1 : 0 in
  let s1 = finalize_close_tag_if(s, g_gt) in
  let s2 = push_tag_char_if(s1, g_nm, c) in
  let s3 = set_flag(s2, 1045, g_bd) in
  w_if(s3, 1027, g_bd, 0);

fn step_m7(s:ints, go:int, c:int) -> ints =
  let g_lt = (go == 1 && c == 60) ? 1 : 0 in
  let g_ch = (go == 1 && c != 60) ? 1 : 0 in
  let s1 = finish_coord_tuple_if(s, g_lt) in
  let s2 = w_if(s1, 1027, g_lt, 1) in
  coord_char_if(s2, g_ch, c);

fn scan_dispatch(s:ints, m:int, c:int, pc:int, i:int) -> ints =
  let s1 = step_m0(s, m == 0 ? 1 : 0, c) in
  let s2 = step_m1(s1, m == 1 ? 1 : 0, c, i) in
  let s3 = step_m2(s2, m == 2 ? 1 : 0, c, pc) in
  let s4 = step_m4(s3, m == 4 ? 1 : 0, c) in
  let s5 = step_m5(s4, m == 5 ? 1 : 0, c, pc) in
  let s6 = step_m6(s5, m == 6 ? 1 : 0, c) in
  let s7 = step_m7(s6, m == 7 ? 1 : 0, c) in
  w(w(s7, 1029, pc), 1028, c);

fn scan_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  let m = r(s, 1027) in
  let pc = r(s, 1028) in
  let is_ctrl = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0 in
  let s0 = set_flag(s, 1026, is_ctrl) in
  scan_dispatch(s0, m, c, pc, i);

// Pass 2: Verify xmlns= and opengis.net/kml/2.2 inside s[2080..2080+len-1]
fn match_xmlns_at(s:ints, i:int, len:int) -> int =
  (i + 6 <= len &&
   u8(s, 2080 + i) == 120 && u8(s, 2080 + i + 1) == 109 && u8(s, 2080 + i + 2) == 108 &&
   u8(s, 2080 + i + 3) == 110 && u8(s, 2080 + i + 4) == 115 && u8(s, 2080 + i + 5) == 61) ? 1 : 0;

fn match_kml22_uri_at(s:ints, i:int, len:int) -> int =
  (i + 19 <= len &&
   u8(s, 2080 + i) == 111 && u8(s, 2080 + i + 1) == 112 && u8(s, 2080 + i + 2) == 101 &&
   u8(s, 2080 + i + 3) == 110 && u8(s, 2080 + i + 4) == 103 && u8(s, 2080 + i + 5) == 105 &&
   u8(s, 2080 + i + 6) == 115 && u8(s, 2080 + i + 7) == 46 && u8(s, 2080 + i + 8) == 110 &&
   u8(s, 2080 + i + 9) == 101 && u8(s, 2080 + i + 10) == 116 && u8(s, 2080 + i + 11) == 47 &&
   u8(s, 2080 + i + 12) == 107 && u8(s, 2080 + i + 13) == 109 && u8(s, 2080 + i + 14) == 108 &&
   u8(s, 2080 + i + 15) == 47 && u8(s, 2080 + i + 16) == 50 && u8(s, 2080 + i + 17) == 46 &&
   u8(s, 2080 + i + 18) == 50) ? 1 : 0;

fn ns_scan_step(s:ints, i:int, len:int) -> ints =
  let eq_hit = match_xmlns_at(s, i, len) in
  let uri_hit = match_kml22_uri_at(s, i, len) in
  set_flag(set_flag(s, 1039, eq_hit), 1040, uri_hit);

fn clear_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 1024, 64), 2048, 320), 2368, 24);

fn compute_err(s:ints, in_len:int) -> int =
  let be = r(s, 1026) in let xe = r(s, 1045) in let sd = r(s, 1035) in
  let dok = r(s, 1036) in let d0 = r(s, 1069) in let md = r(s, 1027) in
  let rnk = r(s, 1067) in let sko = r(s, 1037) in let xeq = r(s, 1039) in
  let xur = r(s, 1040) in let aov = r(s, 1073) in let dov = r(s, 1042) in
  let tmm = r(s, 1043) in let dep = r(s, 1041) in let skc = r(s, 1038) in
  let trl = r(s, 1068) in let ce = r(s, 1046) in
  in_len < 12 ? 1 : be == 1 ? 2 :
  (xe == 1 || (sd == 1 && (dok == 0 || d0 == 0)) || md != 0) ? 3 :
  (rnk == 1 || sko == 0 || xeq == 0 || xur == 0 || aov == 1) ? 4 :
  (dov == 1 || tmm == 1 || dep != 0) ? 5 :
  (skc == 0 || trl == 1) ? 6 : ce == 1 ? 7 : 0;

fn validate_kml_p2(s:ints, in_len:int) -> ints =
  let al = r(s, 1034) in
  iterate(ns_scan_step, (in_len >= 12 && al > 0) ? al : 0, s, al);

fn validate_kml_fin(s:ints, in_len:int) -> ints =
  w(s, 1024, compute_err(s, in_len));

fn validate_kml(s:ints, in_len:int) -> ints =
  let s0 = w(clear_state(s), 1025, in_len) in
  let s1 = iterate(scan_step, in_len >= 12 ? in_len : 0, s0, 0) in
  let s2 = validate_kml_p2(s1, in_len) in
  validate_kml_fin(s2, in_len);

fn put_b(s:ints, p:int, v:int) -> ints = w(s, p, v & 255);

fn wr_kml_open(s:ints, p:int) -> ints =
  let a = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,107),p+2,109),p+3,108),p+4,32),p+5,120),p+6,109),p+7,108),p+8,110),p+9,115),p+10,61) in
  let b = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(a,
    p+11,34),p+12,104),p+13,116),p+14,116),p+15,112),p+16,58),p+17,47),p+18,47),p+19,119),p+20,119),p+21,119) in
  let c = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b,
    p+22,46),p+23,111),p+24,112),p+25,101),p+26,110),p+27,103),p+28,105),p+29,115),p+30,46),p+31,110),p+32,101) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(c,
    p+33,116),p+34,47),p+35,107),p+36,109),p+37,108),p+38,47),p+39,50),p+40,46),p+41,50),p+42,34),p+43,62);

fn wr_kml_close(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,47),p+2,107),p+3,109),p+4,108),p+5,62);

fn wr_xml_decl(s:ints, p:int) -> ints =
  let a = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,63),p+2,120),p+3,109),p+4,108),p+5,32),p+6,118),p+7,101),p+8,114),p+9,115) in
  let b = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(a,
    p+10,105),p+11,111),p+12,110),p+13,61),p+14,34),p+15,49),p+16,46),p+17,48),p+18,34),p+19,32) in
  let c = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(b,
    p+20,101),p+21,110),p+22,99),p+23,111),p+24,100),p+25,105),p+26,110),p+27,103),p+28,61),p+29,34) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(c,
    p+30,85),p+31,84),p+32,70),p+33,45),p+34,56),p+35,34),p+36,63),p+37,62);

fn wr_doc_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,68),p+2,111),p+3,99),p+4,117),p+5,109),p+6,101),p+7,110),p+8,116),p+9,62);
fn wr_doc_c(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,47),p+2,68),p+3,111),p+4,99),p+5,117),p+6,109),p+7,101),p+8,110),p+9,116),p+10,62);

fn wr_fld_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,70),p+2,111),p+3,108),p+4,100),p+5,101),p+6,114),p+7,62);
fn wr_fld_c(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,47),p+2,70),p+3,111),p+4,108),p+5,100),p+6,101),p+7,114),p+8,62);

fn wr_pm_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,80),p+2,108),p+3,97),p+4,99),p+5,101),p+6,109),p+7,97),p+8,114),p+9,107),p+10,62);
fn wr_pm_c(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,47),p+2,80),p+3,108),p+4,97),p+5,99),p+6,101),p+7,109),p+8,97),p+9,114),p+10,107),p+11,62);

fn wr_name_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,110),p+2,97),p+3,109),p+4,101),p+5,62);
fn wr_name_c(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,47),p+2,110),p+3,97),p+4,109),p+5,101),p+6,62);

fn wr_pt_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,80),p+2,111),p+3,105),p+4,110),p+5,116),p+6,62);
fn wr_pt_c8(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,47),p+2,80),p+3,111),p+4,105),p+5,110),p+6,116),p+7,62);

fn wr_ls_o(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,76),p+2,105),p+3,110),p+4,101),p+5,83),p+6,116),p+7,114),p+8,105),p+9,110),p+10,103),p+11,62);
fn wr_ls_c(s:ints, p:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,60),p+1,47),p+2,76),p+3,105),p+4,110),p+5,101),p+6,83),p+7,116),p+8,114),p+9,105),p+10,110),p+11,103),p+12,62);

fn wr_co_o(s:ints, p:int) -> ints =
  let a = put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,99),p+2,111),p+3,111),p+4,114),p+5,100),p+6,105) in
  put_b(put_b(put_b(put_b(put_b(put_b(a, p+7,110),p+8,97),p+9,116),p+10,101),p+11,115),p+12,62);
fn wr_co_c(s:ints, p:int) -> ints =
  let a = put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p+0,60),p+1,47),p+2,99),p+3,111),p+4,111),p+5,114),p+6,100) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(a, p+7,105),p+8,110),p+9,97),p+10,116),p+11,101),p+12,115),p+13,62);

fn wr_a_o(s:ints, p:int) -> ints = put_b(put_b(put_b(s, p, 60), p+1, 97), p+2, 62);
fn wr_a_c(s:ints, p:int) -> ints = put_b(put_b(put_b(put_b(s, p, 60), p+1, 47), p+2, 97), p+3, 62);

fn wr_a_pair_step(s:ints, i:int, n:int) -> ints =
  let s1 = wr_a_o(s, 44 + i * 3) in
  wr_a_c(s1, 44 + n * 3 + i * 4);

fn build_minimal_kml(s:ints) -> ints =
  wr_kml_close(wr_kml_open(zero_range(s, 0, 256), 0), 44);

fn wr_spb_coord(s:ints, p:int) -> ints =
  let a = put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(s,
    p+0,51),p+1,48),p+2,46),p+3,51),p+4,49),p+5,53),p+6,56),p+7,44),p+8,53) in
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(put_b(a,
    p+9,57),p+10,46),p+11,57),p+12,51),p+13,52),p+14,51),p+15,44),p+16,49),p+17,50);

fn build_full_kml(s:ints) -> ints =
  let s1 = wr_xml_decl(zero_range(s, 0, 256), 0) in
  let s2 = wr_kml_open(s1, 38) in
  let s3 = wr_doc_o(s2, 82) in
  let s4 = wr_fld_o(s3, 92) in
  let s5 = wr_pm_o(s4, 100) in
  let s6 = wr_name_c(put_b(put_b(put_b(wr_name_o(s5, 111), 117, 83), 118, 80), 119, 66), 120) in
  let s7 = wr_pt_o(s6, 127) in
  let s8 = wr_co_o(s7, 134) in
  let s9 = wr_spb_coord(s8, 147) in
  let s10 = wr_co_c(s9, 165) in
  let s11 = wr_pt_c8(s10, 179) in
  let s12 = wr_pm_c(s11, 187) in
  let s13 = wr_fld_c(s12, 199) in
  let s14 = wr_doc_c(s13, 208) in
  wr_kml_close(s14, 219);

fn wr_point_wrap_head(s:ints) -> ints =
  wr_co_o(wr_pt_o(wr_kml_open(zero_range(s, 0, 256), 0), 44), 51);
fn wr_point_wrap_tail(s:ints, p:int) -> ints =
  wr_kml_close(wr_pt_c8(wr_co_c(s, p), p + 14), p + 22);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let cur_p = r(s, 7937) in
  let cur_lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok == 1 ? 1 : 0) in
  let s2 = w(s1, 7937, cur_p + (ok == 1 ? 1 : 0)) in
  w(s2, 7939, ok == 0 ? idx : cur_lf);

fn wr_str4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  put_b(put_b(put_b(put_b(s, p, a), p+1, b), p+2, c), p+3, d);

fn wr_str7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints =
  put_b(put_b(put_b(put_b(put_b(put_b(put_b(s, p, a), p+1, b), p+2, c), p+3, d), p+4, e), p+5, f), p+6, g);

fn wr_str8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put_b(wr_str7(s, p, a, b, c, d, e, f, g), p+7, h);

fn test_00(s:ints) -> ints =
  let v = validate_kml(build_minimal_kml(s), 50) in
  let ok = (r(v, 1024) == 0 && r(v, 1037) == 1 && r(v, 1038) == 1) ? 1 : 0 in
  rec_chk(v, 0, ok);

fn test_01(s:ints) -> ints =
  let v = validate_kml(build_full_kml(s), 225) in
  let ok = (r(v, 1024) == 0 && r(v, 1035) == 1 && r(v, 1036) == 1 && r(v, 1047) == 1) ? 1 : 0 in
  rec_chk(v, 1, ok);

fn chk_02(v:ints) -> ints =
  rec_chk(v, 2, (r(v, 1062) == 1 && r(v, 1076) == 1 && r(v, 1063) == 1 && r(v, 1077) == 1 && r(v, 1064) == 1 && r(v, 1066) == 1) ? 1 : 0);
fn chk_24(v:ints) -> ints =
  rec_chk(v, 24, (r(v, 1024) == 0 && r(v, 1065) == 1 && r(v, 1047) == 2) ? 1 : 0);
fn chk_43(v:ints) -> ints =
  rec_chk(v, 43, (r(v, 1024) == 0 && r(v, 1063) == 1 && r(v, 1041) == 0) ? 1 : 0);
fn test_02(s:ints) -> ints = chk_02(validate_kml(build_full_kml(s), 225));

fn test_03(s:ints) -> ints =
  let v = validate_kml(build_full_kml(s), 225) in
  let ok = (r(v, 1039) == 1 && r(v, 1040) == 1 && r(v, 1041) == 0 && r(v, 1059) == 6) ? 1 : 0 in
  rec_chk(v, 3, ok);

fn test_04(s:ints) -> ints =
  let v = validate_kml(zero_range(s, 0, 16), 0) in
  rec_chk(v, 4, r(v, 1024) == 1 ? 1 : 0);

fn test_05(s:ints) -> ints =
  let v = validate_kml(wr_kml_close(zero_range(s, 0, 16), 0), 6) in
  rec_chk(v, 5, r(v, 1024) == 1 ? 1 : 0);

fn test_06(s:ints) -> ints =
  let v = validate_kml(put_b(build_minimal_kml(s), 44, 0), 50) in
  rec_chk(v, 6, r(v, 1024) == 2 ? 1 : 0);

fn test_07(s:ints) -> ints =
  let v = validate_kml(put_b(build_minimal_kml(s), 44, 7), 50) in
  rec_chk(v, 7, r(v, 1024) == 2 ? 1 : 0);

fn test_08(s:ints) -> ints =
  let v = validate_kml(put_b(build_minimal_kml(s), 44, 127), 50) in
  rec_chk(v, 8, r(v, 1024) == 2 ? 1 : 0);

fn test_09(s:ints) -> ints =
  let b = wr_kml_close(put_b(put_b(wr_kml_open(zero_range(s, 0, 64), 0), 44, 208), 45, 159), 46) in
  let v = validate_kml(b, 52) in
  rec_chk(v, 9, r(v, 1024) == 0 ? 1 : 0);

fn test_10(s:ints) -> ints =
  let b = wr_kml_close(put_b(put_b(put_b(wr_kml_open(zero_range(s, 0, 64), 0), 44, 9), 45, 13), 46, 10), 47) in
  let v = validate_kml(b, 53) in
  rec_chk(v, 10, r(v, 1024) == 0 ? 1 : 0);

fn test_11(s:ints) -> ints =
  let b = put_b(put_b(build_minimal_kml(s), 11, 39), 42, 39) in
  let v = validate_kml(b, 50) in
  rec_chk(v, 11, r(v, 1024) == 0 ? 1 : 0);

fn test_12(s:ints) -> ints =
  let b = wr_kml_close(put_b(put_b(put_b(put_b(put_b(zero_range(s, 0, 32), 0,60),1,107),2,109),3,108),4,62), 5) in
  let v = validate_kml(wr_str4(b, 11, 32, 32, 32, 32), 15) in
  rec_chk(v, 12, r(v, 1024) == 4 ? 1 : 0);

fn test_13(s:ints) -> ints =
  let b = put_b(build_minimal_kml(s), 41, 49) in
  let v = validate_kml(b, 50) in
  rec_chk(v, 13, r(v, 1024) == 4 ? 1 : 0);

fn test_14(s:ints) -> ints =
  let b = wr_doc_c(wr_doc_o(zero_range(s, 0, 32), 0), 10) in
  let v = validate_kml(b, 21) in
  rec_chk(v, 14, r(v, 1024) == 4 ? 1 : 0);

fn test_15(s:ints) -> ints =
  let v = validate_kml(wr_kml_open(zero_range(s, 0, 64), 0), 44) in
  rec_chk(v, 15, r(v, 1024) == 5 ? 1 : 0);

fn test_16(s:ints) -> ints =
  let b = wr_a_c(wr_a_o(build_minimal_kml(s), 50), 53) in
  let v = validate_kml(b, 57) in
  rec_chk(v, 16, r(v, 1024) == 6 ? 1 : 0);

fn test_17(s:ints) -> ints =
  let b = wr_kml_close(wr_kml_open(wr_str4(zero_range(s, 0, 64), 0, 60, 63, 120, 109), 4), 48) in
  let v = validate_kml(b, 54) in
  rec_chk(v, 17, r(v, 1024) == 3 ? 1 : 0);

fn test_18(s:ints) -> ints =
  let b = wr_kml_close(wr_xml_decl(wr_kml_open(zero_range(s, 0, 128), 0), 44), 82) in
  let v = validate_kml(b, 88) in
  rec_chk(v, 18, r(v, 1024) == 3 ? 1 : 0);

fn test_19(s:ints) -> ints =
  let b = wr_kml_close(wr_fld_c(wr_doc_o(wr_kml_open(zero_range(s, 0, 96), 0), 44), 54), 63) in
  let v = validate_kml(b, 69) in
  rec_chk(v, 19, r(v, 1024) == 5 ? 1 : 0);

fn test_20(s:ints) -> ints =
  let b = wr_kml_close(wr_doc_c(build_minimal_kml(s), 50), 61) in
  let v = validate_kml(b, 67) in
  rec_chk(v, 20, r(v, 1024) == 5 ? 1 : 0);

fn test_21(s:ints) -> ints =
  let b = wr_kml_close(wr_doc_o(wr_kml_open(zero_range(s, 0, 96), 0), 44), 54) in
  let v = validate_kml(b, 60) in
  rec_chk(v, 21, r(v, 1024) == 5 ? 1 : 0);

fn test_22(s:ints) -> ints =
  let b0 = wr_kml_open(zero_range(s, 0, 256), 0) in
  let b1 = iterate(wr_a_pair_step, 15, b0, 15) in
  let b3 = wr_kml_close(b1, 149) in
  let v = validate_kml(b3, 155) in
  let ok = (r(v, 1024) == 0 && r(v, 1059) == 16) ? 1 : 0 in
  rec_chk(v, 22, ok);

fn test_23(s:ints) -> ints =
  let b0 = wr_kml_open(zero_range(s, 0, 256), 0) in
  let b1 = iterate(wr_a_pair_step, 16, b0, 16) in
  let b3 = wr_kml_close(b1, 156) in
  let v = validate_kml(b3, 162) in
  let ok = (r(v, 1024) == 5 && r(v, 1042) == 1) ? 1 : 0 in
  rec_chk(v, 23, ok);

fn test_24(s:ints) -> ints =
  let b0 = wr_co_o(wr_ls_o(wr_kml_open(zero_range(s, 0, 128), 0), 44), 56) in
  let b1 = wr_str8(b0, 69, 48, 44, 48, 32, 49, 48, 44, 50) in
  let b2 = put_b(b1, 77, 48) in
  let b3 = wr_kml_close(wr_ls_c(wr_co_c(b2, 78), 92), 105) in
  chk_24(validate_kml(b3, 111));

fn test_25(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str8(wr_point_wrap_head(s), 64, 45,49,56,48,44,45,57,48), 72) in
  let v = validate_kml(b, 100) in
  let ok = (r(v, 1024) == 0 && r(v, 1047) == 1) ? 1 : 0 in
  rec_chk(v, 25, ok);

fn test_26(s:ints) -> ints =
  let b0 = wr_str8(wr_point_wrap_head(s), 64, 49,56,48,46,48,44,57,48) in
  let b = wr_point_wrap_tail(put_b(put_b(b0, 72, 46), 73, 48), 74) in
  let v = validate_kml(b, 102) in
  let ok = (r(v, 1024) == 0 && r(v, 1047) == 1) ? 1 : 0 in
  rec_chk(v, 26, ok);

fn test_27(s:ints) -> ints =
  let b0 = wr_str7(wr_point_wrap_head(s), 64, 49,56,48,44,57,48,44) in
  let b1 = wr_str4(b0, 71, 49,50,51,52) in
  let b = wr_point_wrap_tail(put_b(put_b(b1, 75, 46), 76, 53), 77) in
  let v = validate_kml(b, 105) in
  let ok = (r(v, 1024) == 0 && r(v, 1047) == 1) ? 1 : 0 in
  rec_chk(v, 27, ok);

fn test_28(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str7(wr_point_wrap_head(s), 64, 48,44,48,44,45,52,50), 71) in
  let v = validate_kml(b, 99) in
  rec_chk(v, 28, r(v, 1024) == 0 ? 1 : 0);

fn test_29(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str7(wr_point_wrap_head(s), 64, 43,49,48,44,43,50,48), 71) in
  let v = validate_kml(b, 99) in
  rec_chk(v, 29, r(v, 1024) == 0 ? 1 : 0);

fn test_30(s:ints) -> ints =
  let b0 = wr_point_wrap_head(s) in
  let b = wr_point_wrap_tail(put_b(put_b(put_b(put_b(put_b(b0, 64, 32), 65, 48), 66, 44), 67, 48), 68, 32), 69) in
  let v = validate_kml(b, 97) in
  let ok = (r(v, 1024) == 0 && r(v, 1047) == 1) ? 1 : 0 in
  rec_chk(v, 30, ok);

fn test_31(s:ints) -> ints =
  let b0 = wr_point_wrap_head(s) in
  let b = wr_point_wrap_tail(put_b(wr_str4(b0, 64, 49,56,49,44), 68, 48), 69) in
  let v = validate_kml(b, 97) in
  rec_chk(v, 31, r(v, 1024) == 7 ? 1 : 0);

fn test_32(s:ints) -> ints =
  let b0 = wr_str7(wr_point_wrap_head(s), 64, 49,56,48,46,48,48,49) in
  let b = wr_point_wrap_tail(put_b(put_b(b0, 71, 44), 72, 48), 73) in
  let v = validate_kml(b, 101) in
  rec_chk(v, 32, r(v, 1024) == 7 ? 1 : 0);

fn test_33(s:ints) -> ints =
  let b0 = wr_point_wrap_head(s) in
  let b = wr_point_wrap_tail(put_b(put_b(wr_str4(b0, 64, 45,49,56,49), 68, 44), 69, 48), 70) in
  let v = validate_kml(b, 98) in
  rec_chk(v, 33, r(v, 1024) == 7 ? 1 : 0);

fn test_34(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str4(wr_point_wrap_head(s), 64, 48,44,57,49), 68) in
  let v = validate_kml(b, 96) in
  rec_chk(v, 34, r(v, 1024) == 7 ? 1 : 0);

fn test_35(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str7(wr_point_wrap_head(s), 64, 48,44,45,57,48,46,49), 71) in
  let v = validate_kml(b, 99) in
  rec_chk(v, 35, r(v, 1024) == 7 ? 1 : 0);

fn test_36(s:ints) -> ints =
  let b0 = wr_point_wrap_head(s) in
  let b = wr_point_wrap_tail(put_b(put_b(put_b(b0, 64, 97), 65, 44), 66, 98), 67) in
  let v = validate_kml(b, 95) in
  rec_chk(v, 36, r(v, 1024) == 7 ? 1 : 0);

fn test_37(s:ints) -> ints =
  let b0 = wr_point_wrap_head(s) in
  let b = wr_point_wrap_tail(put_b(put_b(b0, 64, 49), 65, 48), 66) in
  let v = validate_kml(b, 94) in
  rec_chk(v, 37, r(v, 1024) == 7 ? 1 : 0);

fn test_38(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str7(wr_point_wrap_head(s), 64, 48,44,48,44,48,44,48), 71) in
  let v = validate_kml(b, 99) in
  rec_chk(v, 38, r(v, 1024) == 7 ? 1 : 0);

fn test_39(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str7(wr_point_wrap_head(s), 64, 49,46,50,46,51,44,48), 71) in
  let v = validate_kml(b, 99) in
  rec_chk(v, 39, r(v, 1024) == 7 ? 1 : 0);

fn test_40(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str4(wr_point_wrap_head(s), 64, 49,46,44,48), 68) in
  let v = validate_kml(b, 96) in
  rec_chk(v, 40, r(v, 1024) == 7 ? 1 : 0);

fn test_41(s:ints) -> ints =
  let b = wr_point_wrap_tail(wr_str4(wr_point_wrap_head(s), 64, 48,44,44,48), 68) in
  let v = validate_kml(b, 96) in
  rec_chk(v, 41, r(v, 1024) == 7 ? 1 : 0);

fn test_42(s:ints) -> ints =
  let b = wr_kml_close(wr_str4(wr_kml_open(zero_range(s, 0, 64), 0), 44, 60, 49, 97, 62), 48) in
  let v = validate_kml(b, 54) in
  rec_chk(v, 42, r(v, 1024) == 3 ? 1 : 0);

fn test_43(s:ints) -> ints =
  let b0 = wr_kml_open(zero_range(s, 0, 80), 0) in
  let b1 = put_b(put_b(wr_pm_o(b0, 44), 54, 47), 55, 62) in
  let b2 = wr_kml_close(b1, 56) in
  chk_43(validate_kml(b2, 62));

fn main(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(w(
    zero_range(s, 7936, 56),
    7936, 0), 7937, 0), 7938, 44), 7939, 0 - 1),
    7940, 1), 7941, 1), 7942, 1), 7943, 1263356978) in
  let s1 = test_00(s0) in
  let s2 = test_01(s1) in
  let s3 = test_02(s2) in
  let s4 = test_03(s3) in
  let s5 = test_04(s4) in
  let s6 = test_05(s5) in
  let s7 = test_06(s6) in
  let s8 = test_07(s7) in
  let s9 = test_08(s8) in
  let s10 = test_09(s9) in
  let s11 = test_10(s10) in
  let s12 = test_11(s11) in
  let s13 = test_12(s12) in
  let s14 = test_13(s13) in
  let s15 = test_14(s14) in
  let s16 = test_15(s15) in
  let s17 = test_16(s16) in
  let s18 = test_17(s17) in
  let s19 = test_18(s18) in
  let s20 = test_19(s19) in
  let s21 = test_20(s20) in
  let s22 = test_21(s21) in
  let s23 = test_22(s22) in
  let s24 = test_23(s23) in
  let s25 = test_24(s24) in
  let s26 = test_25(s25) in
  let s27 = test_26(s26) in
  let s28 = test_27(s27) in
  let s29 = test_28(s28) in
  let s30 = test_29(s29) in
  let s31 = test_30(s30) in
  let s32 = test_31(s31) in
  let s33 = test_32(s32) in
  let s34 = test_33(s33) in
  let s35 = test_34(s34) in
  let s36 = test_35(s35) in
  let s37 = test_36(s36) in
  let s38 = test_37(s37) in
  let s39 = test_38(s38) in
  let s40 = test_39(s39) in
  let s41 = test_40(s40) in
  let s42 = test_41(s41) in
  let s43 = test_42(s42) in
  let s44 = test_43(s43) in
  let overall = r(s44, 7937) == 44 ? 1 : 0 in
  w(s44, 7936, overall);
