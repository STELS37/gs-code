// OpenAPI 3.0/3.1 YAML subset header validator in pure GS (zero-libc ELF64)
// Validates ASCII LF/CRLF YAML with spaces-only indentation:
//   - top-level `openapi:` with 3.0.x or 3.1.x version (optional quotes)
//   - top-level `info:` mapping with indented non-empty `title:` and `version:`
//   - top-level `paths:` mapping with >=1 `'/'` path key and valid HTTP method subkey
// Rejects tabs, control bytes, bare CR, duplicate top-level keys, bad versions,
// missing required fields, non-'/' path keys, and paths without valid HTTP methods.
//
// Memory map (16384 ints):
//   0..511      : input document byte buffer
//   1000        : doc_len
//   1010..1016  : per-line scanner (indent, key_start, colon_pos, val_start, last_ns, line_state, prev_cr)
//   1020..1033  : parser state (section, info_ci, paths_ci, meth_i, seen_oas, seen_info, seen_paths,
//                               oas_ok, title_ok, ver_ok, paths_cnt, cur_pm, meth_tot, err)
//   4096..4139  : per-test pass flags (tid 0..43)
//   4200..4243  : per-test actual error codes (0=valid, 1..13=reject code)
//   16000..16006: summary (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x4f4153)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn set_err(cur:int, code:int) -> int = cur != 0 ? cur : code;

fn eq3(s:ints, p:int, a:int, b:int, c:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c) ? 1 : 0;
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (eq3(s, p, a, b, c) == 1 && r(s, p + 3) == d) ? 1 : 0;
fn eq5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (eq4(s, p, a, b, c, d) == 1 && r(s, p + 4) == e) ? 1 : 0;
fn eq6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (eq5(s, p, a, b, c, d, e) == 1 && r(s, p + 5) == f) ? 1 : 0;
fn eq7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (eq6(s, p, a, b, c, d, e, f) == 1 && r(s, p + 6) == g) ? 1 : 0;

fn is_key_openapi(s:ints, p:int, ln:int) -> int =
  (ln == 7 && eq7(s, p, 111, 112, 101, 110, 97, 112, 105) == 1) ? 1 : 0;
fn is_key_info(s:ints, p:int, ln:int) -> int =
  (ln == 4 && eq4(s, p, 105, 110, 102, 111) == 1) ? 1 : 0;
fn is_key_paths(s:ints, p:int, ln:int) -> int =
  (ln == 5 && eq5(s, p, 112, 97, 116, 104, 115) == 1) ? 1 : 0;
fn is_key_title(s:ints, p:int, ln:int) -> int =
  (ln == 5 && eq5(s, p, 116, 105, 116, 108, 101) == 1) ? 1 : 0;
fn is_key_version(s:ints, p:int, ln:int) -> int =
  (ln == 7 && eq7(s, p, 118, 101, 114, 115, 105, 111, 110) == 1) ? 1 : 0;

fn is_http_method(s:ints, p:int, ln:int) -> int =
  (ln == 3 && eq3(s, p, 103, 101, 116) == 1) ? 1 :
  (ln == 3 && eq3(s, p, 112, 117, 116) == 1) ? 1 :
  (ln == 4 && eq4(s, p, 112, 111, 115, 116) == 1) ? 1 :
  (ln == 6 && eq6(s, p, 100, 101, 108, 101, 116, 101) == 1) ? 1 :
  (ln == 5 && eq5(s, p, 112, 97, 116, 99, 104) == 1) ? 1 :
  (ln == 4 && eq4(s, p, 104, 101, 97, 100) == 1) ? 1 :
  (ln == 7 && eq7(s, p, 111, 112, 116, 105, 111, 110, 115) == 1) ? 1 : 0;

fn is_nonempty_val(s:ints, vs:int, ve:int) -> int =
  (vs < 0 || ve < vs) ? 0 :
  ((ve - vs + 1) == 2 &&
    ((r(s, vs) == 34 && r(s, ve) == 34) ||
     (r(s, vs) == 39 && r(s, ve) == 39))) ? 0 : 1;

fn is_valid_oas_ver(s:ints, vs:int, ve:int) -> int =
  let ok0 = (vs >= 0 && ve >= vs) ? 1 : 0 in
  let bf = ok0 != 0 ? r(s, vs) : 0 in
  let bl = ok0 != 0 ? r(s, ve) : 0 in
  let q = (ok0 != 0 && ((bf == 34 && bl == 34) || (bf == 39 && bl == 39))) ? 1 : 0 in
  let s0 = q != 0 ? (vs + 1) : vs in
  let e0 = q != 0 ? (ve - 1) : ve in
  let ln = e0 - s0 + 1 in
  let b0 = r(s, s0) in
  let b1 = r(s, s0 + 1) in
  let b2 = r(s, s0 + 2) in
  let b3 = r(s, s0 + 3) in
  let b4 = r(s, s0 + 4) in
  let d5 = ((s0 + 5) > e0 || is_digit(r(s, s0 + 5)) == 1) ? 1 : 0 in
  let d6 = ((s0 + 6) > e0 || is_digit(r(s, s0 + 6)) == 1) ? 1 : 0 in
  let d7 = ((s0 + 7) > e0 || is_digit(r(s, s0 + 7)) == 1) ? 1 : 0 in
  (ok0 == 1 && ln >= 5 && ln <= 8 && b0 == 51 && b1 == 46 && (b2 == 48 || b2 == 49) &&
   b3 == 46 && is_digit(b4) == 1 && d5 == 1 && d6 == 1 && d7 == 1) ? 1 : 0;

fn is_path_key_start(s:ints, ks:int, kl:int) -> int =
  let b0 = r(s, ks) in
  let b1 = r(s, ks + 1) in
  (b0 == 47 || ((b0 == 34 || b0 == 39) && kl >= 2 && b1 == 47)) ? 1 : 0;

fn reset_line_state(s:ints) -> ints =
  let s1 = w(s, 1010, 0) in
  let s2 = w(s1, 1011, 0 - 1) in
  let s3 = w(s2, 1012, 0 - 1) in
  let s4 = w(s3, 1013, 0 - 1) in
  let s5 = w(s4, 1014, 0 - 1) in
  w(s5, 1015, 0);

fn init_parser(s:ints) -> ints =
  let s0 = reset_line_state(s) in
  let s1 = w(s0, 1016, 0) in
  let s2 = w(s1, 1020, 0) in
  let s3 = w(s2, 1021, 0 - 1) in
  let s4 = w(s3, 1022, 0 - 1) in
  let s5 = w(s4, 1023, 0 - 1) in
  let s6 = w(s5, 1024, 0) in
  let s7 = w(s6, 1025, 0) in
  let s8 = w(s7, 1026, 0) in
  let s9 = w(s8, 1027, 0) in
  let s10 = w(s9, 1028, 0) in
  let s11 = w(s10, 1029, 0) in
  let s12 = w(s11, 1030, 0) in
  let s13 = w(s12, 1031, 0) in
  let s14 = w(s13, 1032, 0) in
  w(s14, 1033, 0);

fn proc_top(s:ints, ks:int, cp:int, vs:int, le:int) -> ints =
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let sec = r(s, 1020) in
  let pcnt = r(s, 1030) in
  let cur_pm = r(s, 1031) in
  let err0 = r(s, 1033) in
  let err1 = (sec == 2 && pcnt > 0 && cur_pm == 0) ? set_err(err0, 11) : err0 in
  let err2 = cp <= ks ? set_err(err1, 13) : err1 in
  let k_oas = cp > ks ? is_key_openapi(s, ks, kl) : 0 in
  let k_inf = cp > ks ? is_key_info(s, ks, kl) : 0 in
  let k_pth = cp > ks ? is_key_paths(s, ks, kl) : 0 in
  let s_oas = r(s, 1024) in
  let s_inf = r(s, 1025) in
  let s_pth = r(s, 1026) in
  let oas_ok0 = r(s, 1027) in
  let info_ci0 = r(s, 1021) in
  let paths_ci0 = r(s, 1022) in
  let meth_i0 = r(s, 1023) in
  let oas_v = k_oas == 1 ? is_valid_oas_ver(s, vs, le) : 0 in
  let dup_e = (k_oas == 1 && s_oas != 0) ? 12 :
              (k_inf == 1 && s_inf != 0) ? 12 :
              (k_pth == 1 && s_pth != 0) ? 12 : 0 in
  let err3 = dup_e != 0 ? set_err(err2, dup_e) : err2 in
  let err4 = (k_oas == 1 && s_oas == 0 && oas_v == 0) ? set_err(err3, 4) : err3 in
  let new_sec = k_inf == 1 ? 1 : k_pth == 1 ? 2 : 0 in
  let n_oas_ok = (k_oas == 1 && s_oas == 0 && oas_v == 1) ? 1 : oas_ok0 in
  let s1 = w(s, 1020, new_sec) in
  let s2 = w(s1, 1021, k_inf == 1 ? (0 - 1) : info_ci0) in
  let s3 = w(s2, 1022, k_pth == 1 ? (0 - 1) : paths_ci0) in
  let s4 = w(s3, 1023, k_pth == 1 ? (0 - 1) : meth_i0) in
  let s5 = w(s4, 1024, k_oas == 1 ? 1 : s_oas) in
  let s6 = w(s5, 1025, k_inf == 1 ? 1 : s_inf) in
  let s7 = w(s6, 1026, k_pth == 1 ? 1 : s_pth) in
  let s8 = w(s7, 1027, n_oas_ok) in
  w(s8, 1033, err4);

fn proc_info(s:ints, ind:int, ks:int, cp:int, vs:int, le:int) -> ints =
  let ci0 = r(s, 1021) in
  let ci = ci0 < 0 ? ind : ci0 in
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let hit = (ind == ci && cp > ks) ? 1 : 0 in
  let k_t = hit == 1 ? is_key_title(s, ks, kl) : 0 in
  let k_v = hit == 1 ? is_key_version(s, ks, kl) : 0 in
  let vok = hit == 1 ? is_nonempty_val(s, vs, le) : 0 in
  let t0 = r(s, 1028) in
  let v0 = r(s, 1029) in
  let err0 = r(s, 1033) in
  let err1 = (k_t == 1 && vok == 0) ? set_err(err0, 6) : err0 in
  let err2 = (k_v == 1 && vok == 0) ? set_err(err1, 7) : err1 in
  let t_ok = (k_t == 1 && vok == 1) ? 1 : t0 in
  let v_ok = (k_v == 1 && vok == 1) ? 1 : v0 in
  let s1 = w(s, 1021, ci) in
  let s2 = w(s1, 1028, t_ok) in
  let s3 = w(s2, 1029, v_ok) in
  w(s3, 1033, err2);

fn proc_paths(s:ints, ind:int, ks:int, cp:int) -> ints =
  let ci0 = r(s, 1022) in
  let ci = ci0 < 0 ? ind : ci0 in
  let mi0 = r(s, 1023) in
  let kl = cp >= 0 ? (cp - ks) : 0 in
  let is_pk = ind == ci ? 1 : 0 in
  let is_mk = ind > ci ? 1 : 0 in
  let pcnt0 = r(s, 1030) in
  let cur_pm0 = r(s, 1031) in
  let mtot0 = r(s, 1032) in
  let err0 = r(s, 1033) in
  let err1 = (is_pk == 1 && pcnt0 > 0 && cur_pm0 == 0) ? set_err(err0, 11) : err0 in
  let slash_ok = (is_pk == 1 && cp > ks) ? is_path_key_start(s, ks, kl) : 0 in
  let err2 = (is_pk == 1 && (cp <= ks || slash_ok == 0)) ? set_err(err1, 10) : err1 in
  let pcnt1 = (is_pk == 1 && cp > ks && slash_ok == 1) ? (pcnt0 + 1) : pcnt0 in
  let mi1 = (is_pk == 1 && cp > ks && slash_ok == 1) ? (0 - 1) :
            (is_mk == 1 && mi0 < 0) ? ind : mi0 in
  let meth_hit = (is_mk == 1 && ind == mi1 && cp > ks) ? is_http_method(s, ks, kl) : 0 in
  let cur_pm1 = (is_pk == 1 && cp > ks && slash_ok == 1) ? 0 :
                (meth_hit == 1) ? 1 : cur_pm0 in
  let mtot1 = meth_hit == 1 ? (mtot0 + 1) : mtot0 in
  let s1 = w(s, 1022, ci) in
  let s2 = w(s1, 1023, mi1) in
  let s3 = w(s2, 1030, pcnt1) in
  let s4 = w(s3, 1031, cur_pm1) in
  let s5 = w(s4, 1032, mtot1) in
  w(s5, 1033, err2);

fn finish_line(s:ints) -> ints =
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let vs = r(s, 1013) in
  let le = r(s, 1014) in
  let sec = r(s, 1020) in
  let s1 = (lst == 1 && ind == 0) ? proc_top(s, ks, cp, vs, le) :
           (lst == 1 && ind > 0 && sec == 1) ? proc_info(s, ind, ks, cp, vs, le) :
           (lst == 1 && ind > 0 && sec == 2) ? proc_paths(s, ind, ks, cp) : s in
  reset_line_state(s1);

fn scan_byte(s:ints, i:int) -> ints =
  let ln = r(s, 1000) in
  let active = i <= ln ? 1 : 0 in
  let b = (active == 1 && i < ln) ? r(s, i) : 10 in
  let pcr = r(s, 1016) in
  let lst = r(s, 1015) in
  let ind = r(s, 1010) in
  let ks = r(s, 1011) in
  let cp = r(s, 1012) in
  let vs = r(s, 1013) in
  let le = r(s, 1014) in
  let err0 = r(s, 1033) in
  let bare_cr = (active == 1 && pcr == 1 && b != 10) ? 1 : 0 in
  let is_tab_ind = (active == 1 && i < ln && lst == 0 && b == 9) ? 1 : 0 in
  let is_ctrl = (active == 1 && i < ln && b != 10 && b != 13 && (b < 32 || b >= 127)) ? 1 : 0 in
  let err1 = bare_cr == 1 ? set_err(err0, 3) : err0 in
  let err2 = is_tab_ind == 1 ? set_err(err1, 2) : err1 in
  let err3 = is_ctrl == 1 ? set_err(err2, 3) : err2 in
  let is_eol = (active == 1 && b == 10) ? 1 : 0 in
  let is_cr = (active == 1 && i < ln && b == 13) ? 1 : 0 in
  let is_sp = (active == 1 && i < ln && b == 32) ? 1 : 0 in
  let is_hash = (active == 1 && i < ln && lst == 0 && b == 35) ? 1 : 0 in
  let is_start = (active == 1 && i < ln && lst == 0 && b > 32 && b != 35) ? 1 : 0 in
  let in_cnt = (active == 1 && i < ln && (lst == 1 || is_start == 1)) ? 1 : 0 in
  let lst1 = is_hash == 1 ? 2 : is_start == 1 ? 1 : lst in
  let ind1 = (lst == 0 && is_sp == 1) ? (ind + 1) : ind in
  let ks1 = is_start == 1 ? i : ks in
  let cp1 = (in_cnt == 1 && cp < 0 && b == 58) ? i : cp in
  let vs1 = (in_cnt == 1 && cp >= 0 && vs < 0 && i > cp && b > 32) ? i : vs in
  let le1 = (in_cnt == 1 && b > 32) ? i : le in
  let s1 = w(s, 1033, err3) in
  let s2 = w(s1, 1016, is_cr) in
  let s3 = w(s2, 1010, ind1) in
  let s4 = w(s3, 1011, ks1) in
  let s5 = w(s4, 1012, cp1) in
  let s6 = w(s5, 1013, vs1) in
  let s7 = w(s6, 1014, le1) in
  let s8 = w(s7, 1015, lst1) in
  is_eol == 1 ? finish_line(s8) : s8;

fn finalize_doc(s:ints) -> int =
  let ln = r(s, 1000) in
  let pcr = r(s, 1016) in
  let err0 = r(s, 1033) in
  let err1 = ln <= 0 ? set_err(err0, 1) : err0 in
  let err2 = pcr == 1 ? set_err(err1, 3) : err1 in
  let s_oas = r(s, 1024) in
  let oas_ok = r(s, 1027) in
  let s_inf = r(s, 1025) in
  let t_ok = r(s, 1028) in
  let v_ok = r(s, 1029) in
  let s_pth = r(s, 1026) in
  let pcnt = r(s, 1030) in
  let cur_pm = r(s, 1031) in
  let e3 = (err2 == 0 && (s_oas == 0 || oas_ok == 0)) ? 4 : err2 in
  let e4 = (e3 == 0 && s_inf == 0) ? 5 : e3 in
  let e5 = (e4 == 0 && t_ok == 0) ? 6 : e4 in
  let e6 = (e5 == 0 && v_ok == 0) ? 7 : e5 in
  let e7 = (e6 == 0 && s_pth == 0) ? 8 : e6 in
  let e8 = (e7 == 0 && pcnt == 0) ? 9 : e7 in
  (e8 == 0 && cur_pm == 0) ? 11 : e8;

fn parse_doc(s:ints, ln:int) -> ints =
  let s1 = w(s, 1000, ln) in
  let s2 = init_parser(s1) in
  iterate(scan_byte, 512, s2);

fn rec_res(s:ints, tid:int, ln:int, want:int) -> ints =
  let s1 = parse_doc(s, ln) in
  let got = finalize_doc(s1) in
  let ok = got == want ? 1 : 0 in
  let s2 = w(s1, 4096 + tid, ok) in
  w(s2, 4200 + tid, got);

fn wr_sp(s:ints, p:int, n:int) -> ints =
  let s1 = n >= 1 ? w(s, p, 32) : s in
  let s2 = n >= 2 ? w(s1, p + 1, 32) : s1 in
  let s3 = n >= 3 ? w(s2, p + 2, 32) : s2 in
  let s4 = n >= 4 ? w(s3, p + 3, 32) : s3 in
  let s5 = n >= 5 ? w(s4, p + 4, 32) : s4 in
  n >= 6 ? w(s5, p + 5, 32) : s5;

fn wr_eol(s:ints, p:int, crlf:int) -> ints =
  let s1 = crlf == 1 ? w(s, p, 13) : s in
  let p2 = crlf == 1 ? (p + 1) : p in
  w(s1, p2, 10);

fn wr_oas(s:ints, p:int, v2:int, v4:int, crlf:int) -> ints =
  let s1 = w(s, p, 111) in let s2 = w(s1, p + 1, 112) in
  let s3 = w(s2, p + 2, 101) in let s4 = w(s3, p + 3, 110) in
  let s5 = w(s4, p + 4, 97) in let s6 = w(s5, p + 5, 112) in
  let s7 = w(s6, p + 6, 105) in let s8 = w(s7, p + 7, 58) in
  let s9 = w(s8, p + 8, 32) in let s10 = w(s9, p + 9, 51) in
  let s11 = w(s10, p + 10, 46) in let s12 = w(s11, p + 11, v2) in
  let s13 = w(s12, p + 12, 46) in let s14 = w(s13, p + 13, v4) in
  wr_eol(s14, p + 14, crlf);

fn wr_oas_q(s:ints, p:int, q:int, v2:int, v4:int) -> ints =
  let s1 = w(s, p, 111) in let s2 = w(s1, p + 1, 112) in
  let s3 = w(s2, p + 2, 101) in let s4 = w(s3, p + 3, 110) in
  let s5 = w(s4, p + 4, 97) in let s6 = w(s5, p + 5, 112) in
  let s7 = w(s6, p + 6, 105) in let s8 = w(s7, p + 7, 58) in
  let s9 = w(s8, p + 8, 32) in let s10 = w(s9, p + 9, q) in
  let s11 = w(s10, p + 10, 51) in let s12 = w(s11, p + 11, 46) in
  let s13 = w(s12, p + 12, v2) in let s14 = w(s13, p + 13, 46) in
  let s15 = w(s14, p + 14, v4) in let s16 = w(s15, p + 15, q) in
  w(s16, p + 16, 10);

fn wr_info_h(s:ints, p:int, crlf:int) -> ints =
  let s1 = w(s, p, 105) in let s2 = w(s1, p + 1, 110) in
  let s3 = w(s2, p + 2, 102) in let s4 = w(s3, p + 3, 111) in
  let s5 = w(s4, p + 4, 58) in
  wr_eol(s5, p + 5, crlf);

fn wr_title_ln(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 116) in let s2 = w(s1, q + 1, 105) in
  let s3 = w(s2, q + 2, 116) in let s4 = w(s3, q + 3, 108) in
  let s5 = w(s4, q + 4, 101) in let s6 = w(s5, q + 5, 58) in
  let s7 = w(s6, q + 6, 32) in let s8 = w(s7, q + 7, 80) in
  let s9 = w(s8, q + 8, 101) in let s10 = w(s9, q + 9, 116) in
  wr_eol(s10, q + 10, crlf);

fn wr_ver_ln(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 118) in let s2 = w(s1, q + 1, 101) in
  let s3 = w(s2, q + 2, 114) in let s4 = w(s3, q + 3, 115) in
  let s5 = w(s4, q + 4, 105) in let s6 = w(s5, q + 5, 111) in
  let s7 = w(s6, q + 6, 110) in let s8 = w(s7, q + 7, 58) in
  let s9 = w(s8, q + 8, 32) in let s10 = w(s9, q + 9, 49) in
  let s11 = w(s10, q + 10, 46) in let s12 = w(s11, q + 11, 48) in
  wr_eol(s12, q + 12, crlf);

fn wr_paths_h(s:ints, p:int, crlf:int) -> ints =
  let s1 = w(s, p, 112) in let s2 = w(s1, p + 1, 97) in
  let s3 = w(s2, p + 2, 116) in let s4 = w(s3, p + 3, 104) in
  let s5 = w(s4, p + 4, 115) in let s6 = w(s5, p + 5, 58) in
  wr_eol(s6, p + 6, crlf);

fn wr_path_ln(s:ints, p:int, ind:int, ch:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 47) in let s2 = w(s1, q + 1, ch) in
  let s3 = w(s2, q + 2, 58) in
  wr_eol(s3, q + 3, crlf);

fn wr_get(s:ints, p:int, ind:int, crlf:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 103) in let s2 = w(s1, q + 1, 101) in
  let s3 = w(s2, q + 2, 116) in let s4 = w(s3, q + 3, 58) in
  wr_eol(s4, q + 4, crlf);

fn wr_put(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 112) in let s2 = w(s1, q + 1, 117) in
  let s3 = w(s2, q + 2, 116) in let s4 = w(s3, q + 3, 58) in
  w(s4, q + 4, 10);

fn wr_post(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 112) in let s2 = w(s1, q + 1, 111) in
  let s3 = w(s2, q + 2, 115) in let s4 = w(s3, q + 3, 116) in
  let s5 = w(s4, q + 4, 58) in
  w(s5, q + 5, 10);

fn wr_del(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 100) in let s2 = w(s1, q + 1, 101) in
  let s3 = w(s2, q + 2, 108) in let s4 = w(s3, q + 3, 101) in
  let s5 = w(s4, q + 4, 116) in let s6 = w(s5, q + 5, 101) in
  let s7 = w(s6, q + 6, 58) in
  w(s7, q + 7, 10);

fn wr_patch(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 112) in let s2 = w(s1, q + 1, 97) in
  let s3 = w(s2, q + 2, 116) in let s4 = w(s3, q + 3, 99) in
  let s5 = w(s4, q + 4, 104) in let s6 = w(s5, q + 5, 58) in
  w(s6, q + 6, 10);

fn wr_head(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 104) in let s2 = w(s1, q + 1, 101) in
  let s3 = w(s2, q + 2, 97) in let s4 = w(s3, q + 3, 100) in
  let s5 = w(s4, q + 4, 58) in
  w(s5, q + 5, 10);

fn wr_opts(s:ints, p:int, ind:int) -> ints =
  let s0 = wr_sp(s, p, ind) in
  let q = p + ind in
  let s1 = w(s0, q, 111) in let s2 = w(s1, q + 1, 112) in
  let s3 = w(s2, q + 2, 116) in let s4 = w(s3, q + 3, 105) in
  let s5 = w(s4, q + 4, 111) in let s6 = w(s5, q + 5, 110) in
  let s7 = w(s6, q + 6, 115) in let s8 = w(s7, q + 7, 58) in
  w(s8, q + 8, 10);

fn wr_cmt(s:ints, p:int) -> ints =
  let s1 = w(s, p, 35) in let s2 = w(s1, p + 1, 32) in
  let s3 = w(s2, p + 2, 99) in w(s3, p + 3, 10);

fn wr_srv(s:ints, p:int) -> ints =
  let s1 = w(s, p, 115) in let s2 = w(s1, p + 1, 114) in
  let s3 = w(s2, p + 2, 118) in let s4 = w(s3, p + 3, 58) in
  let s5 = w(s4, p + 4, 10) in let s6 = wr_sp(s5, p + 5, 2) in
  let s7 = w(s6, p + 7, 45) in let s8 = w(s7, p + 8, 32) in
  let s9 = w(s8, p + 9, 120) in w(s9, p + 10, 10);

fn wr_base_lf(s:ints, v2:int, v4:int) -> ints =
  let s1 = wr_oas(s, 0, v2, v4, 0) in
  let s2 = wr_info_h(s1, 15, 0) in
  let s3 = wr_title_ln(s2, 21, 2, 0) in
  let s4 = wr_ver_ln(s3, 34, 2, 0) in
  let s5 = wr_paths_h(s4, 49, 0) in
  let s6 = wr_path_ln(s5, 56, 2, 112, 0) in
  wr_get(s6, 62, 4, 0);

fn t00_04(s:ints) -> ints =
  let a0 = wr_base_lf(s, 48, 48) in
  let a1 = rec_res(a0, 0, 71, 0) in
  let b0 = wr_base_lf(a1, 48, 51) in
  let b1 = wr_post(b0, 62, 4) in
  let b2 = rec_res(b1, 1, 72, 0) in
  let c0 = wr_base_lf(b2, 49, 48) in
  let c1 = wr_put(c0, 62, 4) in
  let c2 = rec_res(c1, 2, 71, 0) in
  let d0 = wr_base_lf(c2, 49, 49) in
  let d1 = wr_del(d0, 62, 4) in
  let d2 = rec_res(d1, 3, 74, 0) in
  let e0 = wr_base_lf(d2, 48, 49) in
  let e1 = wr_patch(e0, 62, 4) in
  rec_res(e1, 4, 73, 0);

fn t05_09(s:ints) -> ints =
  let a0 = wr_base_lf(s, 48, 50) in
  let a1 = wr_head(a0, 62, 4) in
  let a2 = rec_res(a1, 5, 72, 0) in
  let b0 = wr_base_lf(a2, 49, 48) in
  let b1 = wr_opts(b0, 62, 4) in
  let b2 = rec_res(b1, 6, 75, 0) in
  let c0 = wr_oas(b2, 0, 48, 51, 1) in
  let c1 = wr_info_h(c0, 16, 1) in
  let c2 = wr_title_ln(c1, 23, 2, 1) in
  let c3 = wr_ver_ln(c2, 37, 2, 1) in
  let c4 = wr_paths_h(c3, 53, 1) in
  let c5 = wr_path_ln(c4, 61, 2, 112, 1) in
  let c6 = wr_get(c5, 68, 4, 1) in
  let c7 = rec_res(c6, 7, 78, 0) in
  let d0 = wr_oas_q(c7, 0, 34, 48, 51) in
  let d1 = wr_info_h(d0, 17, 0) in
  let d2 = wr_title_ln(d1, 23, 2, 0) in
  let d3 = wr_ver_ln(d2, 36, 2, 0) in
  let d4 = wr_paths_h(d3, 51, 0) in
  let d5 = wr_path_ln(d4, 58, 2, 112, 0) in
  let d6 = wr_get(d5, 64, 4, 0) in
  let d7 = rec_res(d6, 8, 73, 0) in
  let e0 = wr_oas_q(d7, 0, 39, 49, 48) in
  let e1 = wr_info_h(e0, 17, 0) in
  let e2 = wr_title_ln(e1, 23, 2, 0) in
  let e3 = wr_ver_ln(e2, 36, 2, 0) in
  let e4 = wr_paths_h(e3, 51, 0) in
  let e5 = wr_path_ln(e4, 58, 2, 112, 0) in
  let e6 = wr_get(e5, 64, 4, 0) in
  rec_res(e6, 9, 73, 0);

fn t10_14(s:ints) -> ints =
  let a0 = wr_oas(s, 0, 48, 48, 0) in
  let a1 = wr_info_h(a0, 15, 0) in
  let a2 = wr_title_ln(a1, 21, 4, 0) in
  let a3 = wr_ver_ln(a2, 36, 4, 0) in
  let a4 = wr_paths_h(a3, 53, 0) in
  let a5 = wr_path_ln(a4, 60, 4, 112, 0) in
  let a6 = wr_get(a5, 68, 6, 0) in
  let a7 = rec_res(a6, 10, 79, 0) in
  let b0 = wr_cmt(a7, 0) in
  let b1 = wr_oas(b0, 4, 49, 48, 0) in
  let b2 = w(b1, 19, 10) in
  let b3 = wr_info_h(b2, 20, 0) in
  let b4 = wr_title_ln(b3, 26, 2, 0) in
  let b5 = wr_ver_ln(b4, 39, 2, 0) in
  let b6 = wr_paths_h(b5, 54, 0) in
  let b7 = wr_path_ln(b6, 61, 2, 112, 0) in
  let b8 = wr_get(b7, 67, 4, 0) in
  let b9 = rec_res(b8, 11, 76, 0) in
  let c0 = wr_oas(b9, 0, 48, 51, 0) in
  let c1 = wr_info_h(c0, 15, 0) in
  let c2 = wr_title_ln(c1, 21, 2, 0) in
  let c3 = wr_ver_ln(c2, 34, 2, 0) in
  let c4 = wr_srv(c3, 49) in
  let c5 = wr_paths_h(c4, 60, 0) in
  let c6 = wr_path_ln(c5, 67, 2, 112, 0) in
  let c7 = wr_get(c6, 73, 4, 0) in
  let c8 = rec_res(c7, 12, 82, 0) in
  let d0 = wr_base_lf(c8, 48, 51) in
  let d1 = wr_srv(d0, 71) in
  let d2 = rec_res(d1, 13, 82, 0) in
  let e0 = wr_base_lf(d2, 49, 48) in
  let e1 = wr_path_ln(e0, 71, 2, 117, 0) in
  let e2 = wr_post(e1, 77, 4) in
  rec_res(e2, 14, 87, 0);

fn t15_19(s:ints) -> ints =
  let a0 = wr_base_lf(s, 48, 51) in
  let a1 = wr_post(a0, 71, 4) in
  let a2 = wr_del(a1, 81, 4) in
  let a3 = rec_res(a2, 15, 93, 0) in
  let b0 = wr_oas(a3, 0, 48, 51, 0) in
  let b1 = wr_info_h(b0, 15, 0) in
  let b2 = wr_ver_ln(b1, 21, 2, 0) in
  let b3 = wr_title_ln(b2, 36, 2, 0) in
  let b4 = wr_paths_h(b3, 49, 0) in
  let b5 = wr_path_ln(b4, 56, 2, 112, 0) in
  let b6 = wr_get(b5, 62, 4, 0) in
  let b7 = rec_res(b6, 16, 71, 0) in
  let c0 = wr_paths_h(b7, 0, 0) in
  let c1 = wr_path_ln(c0, 7, 2, 112, 0) in
  let c2 = wr_get(c1, 13, 4, 0) in
  let c3 = wr_info_h(c2, 22, 0) in
  let c4 = wr_title_ln(c3, 28, 2, 0) in
  let c5 = wr_ver_ln(c4, 41, 2, 0) in
  let c6 = wr_oas(c5, 56, 49, 48, 0) in
  let c7 = rec_res(c6, 17, 71, 0) in
  let d0 = wr_base_lf(c7, 48, 51) in
  let d1 = rec_res(d0, 18, 70, 0) in
  let e0 = wr_base_lf(d1, 49, 48) in
  let e1 = wr_sp(e0, 56, 2) in
  let e2 = w(e1, 58, 34) in let e3 = w(e2, 59, 47) in
  let e4 = w(e3, 60, 97) in let e5 = w(e4, 61, 34) in
  let e6 = w(e5, 62, 58) in let e7 = w(e6, 63, 10) in
  let e8 = wr_get(e7, 64, 4, 0) in
  rec_res(e8, 19, 73, 0);

fn t20_25(s:ints) -> ints =
  let a0 = rec_res(s, 20, 0, 1) in
  let b0 = wr_base_lf(a0, 48, 51) in
  let b1 = w(b0, 21, 9) in
  let b2 = rec_res(b1, 21, 71, 2) in
  let c0 = wr_base_lf(b2, 48, 51) in
  let c1 = w(c0, 56, 9) in
  let c2 = rec_res(c1, 22, 71, 2) in
  let d0 = wr_base_lf(c2, 48, 51) in
  let d1 = w(d0, 30, 1) in
  let d2 = rec_res(d1, 23, 71, 3) in
  let e0 = wr_base_lf(d2, 48, 51) in
  let e1 = w(e0, 30, 127) in
  let e2 = rec_res(e1, 24, 71, 3) in
  let f0 = wr_base_lf(e2, 48, 51) in
  let f1 = w(f0, 30, 13) in
  rec_res(f1, 25, 71, 3);

fn t26_31(s:ints) -> ints =
  let a0 = wr_info_h(s, 0, 0) in
  let a1 = wr_title_ln(a0, 6, 2, 0) in
  let a2 = wr_ver_ln(a1, 19, 2, 0) in
  let a3 = wr_paths_h(a2, 34, 0) in
  let a4 = wr_path_ln(a3, 41, 2, 112, 0) in
  let a5 = wr_get(a4, 47, 4, 0) in
  let a6 = rec_res(a5, 26, 56, 4) in
  let b0 = wr_base_lf(a6, 48, 48) in
  let b1 = w(b0, 9, 50) in
  let b2 = rec_res(b1, 27, 71, 4) in
  let c0 = wr_base_lf(b2, 50, 48) in
  let c1 = rec_res(c0, 28, 71, 4) in
  let d0 = wr_base_lf(c1, 48, 48) in
  let d1 = w(d0, 9, 52) in
  let d2 = rec_res(d1, 29, 71, 4) in
  let e0 = wr_base_lf(d2, 48, 48) in
  let e1 = w(e0, 9, 32) in let e2 = w(e1, 10, 32) in
  let e3 = w(e2, 11, 32) in let e4 = w(e3, 12, 32) in
  let e5 = w(e4, 13, 32) in
  let e6 = rec_res(e5, 30, 71, 4) in
  let f0 = wr_base_lf(e6, 48, 97) in
  rec_res(f0, 31, 71, 4);

fn t32_37(s:ints) -> ints =
  let a0 = wr_oas(s, 0, 48, 51, 0) in
  let a1 = wr_paths_h(a0, 15, 0) in
  let a2 = wr_path_ln(a1, 22, 2, 112, 0) in
  let a3 = wr_get(a2, 28, 4, 0) in
  let a4 = rec_res(a3, 32, 37, 5) in
  let b0 = wr_oas(a4, 0, 48, 51, 0) in
  let b1 = wr_info_h(b0, 15, 0) in
  let b2 = wr_ver_ln(b1, 21, 2, 0) in
  let b3 = wr_paths_h(b2, 36, 0) in
  let b4 = wr_path_ln(b3, 43, 2, 112, 0) in
  let b5 = wr_get(b4, 49, 4, 0) in
  let b6 = rec_res(b5, 33, 58, 6) in
  let c0 = wr_base_lf(b6, 48, 51) in
  let c1 = w(c0, 30, 32) in let c2 = w(c1, 31, 32) in let c3 = w(c2, 32, 32) in
  let c4 = rec_res(c3, 34, 71, 6) in
  let d0 = wr_base_lf(c4, 48, 51) in
  let d1 = w(d0, 30, 34) in let d2 = w(d1, 31, 34) in let d3 = w(d2, 32, 32) in
  let d4 = rec_res(d3, 35, 71, 6) in
  let e0 = wr_oas(d4, 0, 48, 51, 0) in
  let e1 = wr_info_h(e0, 15, 0) in
  let e2 = wr_title_ln(e1, 21, 2, 0) in
  let e3 = wr_paths_h(e2, 34, 0) in
  let e4 = wr_path_ln(e3, 41, 2, 112, 0) in
  let e5 = wr_get(e4, 47, 4, 0) in
  let e6 = rec_res(e5, 36, 56, 7) in
  let f0 = wr_base_lf(e6, 48, 51) in
  let f1 = w(f0, 45, 32) in let f2 = w(f1, 46, 32) in let f3 = w(f2, 47, 32) in
  rec_res(f3, 37, 71, 7);

fn t38_43(s:ints) -> ints =
  let a0 = wr_oas(s, 0, 48, 51, 0) in
  let a1 = wr_info_h(a0, 15, 0) in
  let a2 = wr_title_ln(a1, 21, 2, 0) in
  let a3 = wr_ver_ln(a2, 34, 2, 0) in
  let a4 = rec_res(a3, 38, 49, 8) in
  let b0 = wr_oas(a4, 0, 48, 51, 0) in
  let b1 = wr_info_h(b0, 15, 0) in
  let b2 = wr_title_ln(b1, 21, 2, 0) in
  let b3 = wr_ver_ln(b2, 34, 2, 0) in
  let b4 = wr_paths_h(b3, 49, 0) in
  let b5 = rec_res(b4, 39, 56, 9) in
  let c0 = wr_base_lf(b5, 48, 51) in
  let c1 = w(c0, 58, 112) in
  let c2 = rec_res(c1, 40, 71, 10) in
  let d0 = wr_base_lf(c2, 48, 51) in
  let d1 = w(d0, 66, 102) in let d2 = w(d1, 67, 111) in let d3 = w(d2, 68, 111) in
  let d4 = rec_res(d3, 41, 71, 11) in
  let e0 = wr_base_lf(d4, 48, 51) in
  let e1 = wr_oas(e0, 71, 48, 51, 0) in
  let e2 = rec_res(e1, 42, 86, 12) in
  let f0 = wr_base_lf(e2, 48, 51) in
  let f1 = wr_paths_h(f0, 71, 0) in
  rec_res(f1, 43, 78, 12);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 4096 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let s0 = t00_04(s) in
  let s1 = t05_09(s0) in
  let s2 = t10_14(s1) in
  let s3 = t15_19(s2) in
  let s4 = t20_25(s3) in
  let s5 = t26_31(s4) in
  let s6 = t32_37(s5) in
  let s7 = t38_43(s6) in
  let u0 = w(s7, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 5194067) in
  let u7 = iterate(sum_step, 44, u6) in
  let passed = r(u7, 16001) in
  w(u7, 16000, passed == 44 ? 1 : 0);
