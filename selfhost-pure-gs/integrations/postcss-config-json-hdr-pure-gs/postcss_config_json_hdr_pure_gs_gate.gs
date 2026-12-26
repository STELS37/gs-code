// Pure-GS zero-libc validator for PostCSS .postcssrc.json configuration files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys (plugins, map, parser, syntax, stringifier),
// duplicate top-level key 5-bit mask, plugins array of non-empty strings OR
// object map of non-empty plugin names -> {object}|true|false|null,
// map bool|{object}, parser/syntax/stringifier non-empty strings,
// trailing-comma rejection, and control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=pl_mode, 83=str_role
// Input: 100..299, stack: 310..326 (1=obj, 2=arr), str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn key_bit(tk:int) -> int =
  (tk == 1) ? 1 : (tk == 2) ? 2 : (tk == 3) ? 4 : (tk == 4) ? 8 : (tk == 5) ? 16 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn top_key_kind(s:ints, n:int) -> int =
  (n == 7 && r(s,340)==112 && r(s,341)==108 && r(s,342)==117 && r(s,343)==103 && r(s,344)==105 && r(s,345)==110 && r(s,346)==115) ? 1 :
  (n == 3 && r(s,340)==109 && r(s,341)==97 && r(s,342)==112) ? 2 :
  (n == 6 && r(s,340)==112 && r(s,341)==97 && r(s,342)==114 && r(s,343)==115 && r(s,344)==101 && r(s,345)==114) ? 3 :
  (n == 6 && r(s,340)==115 && r(s,341)==121 && r(s,342)==110 && r(s,343)==116 && r(s,344)==97 && r(s,345)==120) ? 4 :
  (n == 11 && r(s,340)==115 && r(s,341)==116 && r(s,342)==114 && r(s,343)==105 && r(s,344)==110 && r(s,345)==103 && r(s,346)==105 && r(s,347)==102 && r(s,348)==105 && r(s,349)==101 && r(s,350)==114) ? 5 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) ||
   (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn lit_is_bool_or_null(s:ints, n:int) -> int =
  (lit_is_bool(s, n) == 1 ||
   (n == 4 && r(s,390)==110 && r(s,391)==117 && r(s,392)==108 && r(s,393)==108)) ? 1 : 0;

fn lit_is_valid(s:ints, n:int) -> int =
  (lit_is_bool_or_null(s, n) == 1) ? 1 :
  let c0 = r(s, 390) in
  (n > 0 && (is_dig(c0) == 1 || c0 == 45)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 81) in
  let plm = r(s, 82) in
  let is_b = lit_is_bool(s, n) in
  let is_bn = lit_is_bool_or_null(s, n) in
  let is_v = lit_is_valid(s, n) in
  let ec = (is_v == 0) ? 1 :
           (d == 1 && (tk == 1 || tk == 3 || tk == 4 || tk == 5)) ? 2 :
           (d == 1 && tk == 2 && is_b == 0) ? 2 :
           (d == 2 && sec == 1 && plm == 1) ? 2 :
           (d == 2 && sec == 1 && plm == 2 && is_bn == 0) ? 2 : 0 in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 78, nst) in
  w(s2, 79, 0);

fn finish_str(s:ints) -> ints =
  let role = r(s, 83) in
  let n = r(s, 77) in
  let d = r(s, 72) in
  let old_tk = r(s, 73) in
  let tk = (role == 1) ? top_key_kind(s, n) : old_tk in
  let mask = r(s, 80) in
  let kb = key_bit(tk) in
  let dup = (role == 1 && tk != 0 && ((mask / kb) % 2) == 1) ? 1 : 0 in
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup == 1) ? 4 :
           (role == 3 && n == 0) ? 7 :
           (role == 4 && n == 0) ? 7 :
           (role == 5 && n == 0) ? 7 :
           (role == 9) ? 2 : 0 in
  let nmask = (role == 1 && tk != 0 && dup == 0) ? (mask + kb) : mask in
  let kc = r(s, 74) in
  let nkc = (role == 1 && ec == 0) ? (kc + 1) : kc in
  let old_sec = r(s, 81) in
  let nsec = (role == 1 && ec == 0) ? tk : old_sec in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (role == 1 || role == 2 || role == 3) ? 3 : (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 73, tk) in
  let s3 = w(s2, 80, nmask) in
  let s4 = w(s3, 74, nkc) in
  let s5 = w(s4, 81, nsec) in
  let s6 = w(s5, 78, nst) in
  let s7 = w(s6, 75, 0) in
  let s8 = w(s7, 76, 0) in
  w(s8, 77, 0);

fn on_str_esc(s:ints, c:int) -> ints =
  let ok = (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ok == 0) ? 1 : cur_e in
  let s1 = w(s, 71, ne) in
  w(s1, 76, 0);

fn on_str_store(s:ints, c:int, sl:int) -> ints =
  let s1 = (sl < 40) ? w(s, 340 + sl, c) : s in
  w(s1, 77, sl + 1);

fn on_str_char(s:ints, c:int) -> ints =
  let esc = r(s, 76) in
  let sl = r(s, 77) in
  (c < 32) ? set_err(s, 6) :
  (esc == 1) ? on_str_esc(s, c) :
  (c == 92) ? w(s, 76, 1) :
  (c == 34) ? finish_str(s) :
  on_str_store(s, c, sl);

fn on_open_obj(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 81) in
  let plm = r(s, 82) in
  let is_root = (st == 0) ? 1 : 0 in
  let is_pl_obj = (st == 4 && d == 1 && tk == 1) ? 1 : 0 in
  let is_map_obj = (st == 4 && d == 1 && tk == 2) ? 1 : 0 in
  let is_pl_opt = (st == 4 && d == 2 && sec == 1 && plm == 2) ? 1 : 0 in
  let is_nested = ((st == 4 || st == 7) && ((sec == 2 && d >= 2) || d >= 3)) ? 1 : 0 in
  let ok = (is_root == 1 || is_pl_obj == 1 || is_map_obj == 1 || is_pl_opt == 1 || is_nested == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let nplm = (is_pl_obj == 1) ? 2 : plm in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 310 + d, 1) in
  let s3 = w(s2, 72, d + 1) in
  let s4 = w(s3, 82, nplm) in
  w(s4, 78, 1);

fn on_close_obj(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let kc = r(s, 74) in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let ok = (d > 0 && top_t == 1 && (st == 1 || st == 5)) ? 1 : 0 in
  let empty_root = (ok == 1 && d == 1 && kc == 0) ? 1 : 0 in
  let nd = (ok == 1) ? (d - 1) : d in
  let p_t = (nd > 0) ? r(s, 310 + nd - 1) : 0 in
  let nst = (nd == 0) ? 9 : (p_t == 1) ? 5 : 6 in
  let plm = r(s, 82) in
  let nplm = (ok == 1 && nd == 1) ? 0 : plm in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : (empty_root == 1) ? 3 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 82, nplm) in
  w(s3, 78, nst);

fn on_open_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 81) in
  let is_pl_arr = (st == 4 && d == 1 && tk == 1) ? 1 : 0 in
  let is_nested = ((st == 4 || st == 7) && ((sec == 2 && d >= 2) || d >= 3)) ? 1 : 0 in
  let ok = (is_pl_arr == 1 || is_nested == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let plm = r(s, 82) in
  let nplm = (is_pl_arr == 1) ? 1 : plm in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 310 + d, 2) in
  let s3 = w(s2, 72, d + 1) in
  let s4 = w(s3, 82, nplm) in
  w(s4, 78, 7);

fn on_close_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let ok = (d > 0 && top_t == 2 && (st == 6 || st == 7)) ? 1 : 0 in
  let nd = (ok == 1) ? (d - 1) : d in
  let p_t = (nd > 0) ? r(s, 310 + nd - 1) : 0 in
  let nst = (nd == 0) ? 9 : (p_t == 1) ? 5 : 6 in
  let plm = r(s, 82) in
  let nplm = (ok == 1 && nd == 1) ? 0 : plm in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 82, nplm) in
  w(s3, 78, nst);

fn on_comma(s:ints) -> ints =
  let st = r(s, 78) in
  let obj_c = (st == 5) ? 1 : 0 in
  let arr_c = (st == 6) ? 1 : 0 in
  let ok = (obj_c == 1 || arr_c == 1) ? 1 : 0 in
  let nst = (obj_c == 1) ? 2 : 4 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  w(s1, 78, nst);

fn on_colon(s:ints) -> ints =
  let st = r(s, 78) in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (st != 3) ? 1 : 0 in
  let s1 = w(s, 71, ne) in
  w(s1, 78, 4);

fn on_quote(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 81) in
  let plm = r(s, 82) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d == 2 && sec == 1 && plm == 2) ? 3 :
             (is_key == 1 && ((sec == 2 && d >= 2) || d >= 3)) ? 2 :
             (is_val == 1 && d == 1 && (tk == 3 || tk == 4 || tk == 5)) ? 5 :
             (is_val == 1 && d == 2 && sec == 1 && plm == 1) ? 4 :
             (is_val == 1 && ((sec == 2 && d >= 2) || d >= 3)) ? 8 : 9 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (is_key == 0 && is_val == 0) ? 1 : (role == 9) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 83, role) in
  let s3 = w(s2, 75, 1) in
  let s4 = w(s3, 76, 0) in
  w(s4, 77, 0);

fn on_lit_char(s:ints, c:int) -> ints =
  let st = r(s, 78) in
  let ll = r(s, 79) in
  let start_ok = (st == 4 || st == 7) ? 1 : 0 in
  let cont = (st == 8) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (cont == 0 && start_ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (ll < 19) ? w(s1, 390 + ll, c) : s1 in
  let s3 = w(s2, 79, ll + 1) in
  w(s3, 78, 8);

fn step_punct(s:ints, c:int) -> ints =
  (c == 123) ? on_open_obj(finish_lit(s)) :
  (c == 125) ? on_close_obj(finish_lit(s)) :
  (c == 91) ? on_open_arr(finish_lit(s)) :
  (c == 93) ? on_close_arr(finish_lit(s)) :
  (c == 44) ? on_comma(finish_lit(s)) :
  (c == 58) ? on_colon(finish_lit(s)) :
  (c == 34) ? on_quote(finish_lit(s)) :
  on_lit_char(s, c);

fn step_char(s:ints, i:int) -> ints =
  let err = r(s, 71) in
  (err != 0) ? s :
  let c = r(s, 100 + i) in
  let in_s = r(s, 75) in
  (in_s == 1) ? on_str_char(s, c) :
  (is_ws(c) == 1) ? finish_lit(s) :
  (c < 32) ? set_err(s, 6) :
  step_punct(s, c);

fn validate(s:ints, len:int) -> ints =
  let s0 = w(s, 70, len) in
  let s1 = w(s0, 71, 0) in
  let s2 = w(s1, 72, 0) in
  let s3 = w(s2, 73, 0) in
  let s4 = w(s3, 74, 0) in
  let s5 = w(s4, 75, 0) in
  let s6 = w(s5, 76, 0) in
  let s7 = w(s6, 77, 0) in
  let s8 = w(s7, 78, 0) in
  let s9 = w(s8, 79, 0) in
  let s10 = w(s9, 80, 0) in
  let s11 = w(s10, 81, 0) in
  let s12 = w(s11, 82, 0) in
  let s13 = w(s12, 83, 0) in
  let s14 = iterate(step_char, len, s13) in
  let s15 = finish_lit(s14) in
  let e = r(s15, 71) in
  let d = r(s15, 72) in
  let st = r(s15, 78) in
  let in_s = r(s15, 75) in
  let kc = r(s15, 74) in
  let rc = (e != 0) ? e : (in_s != 0 || d != 0 || st != 9) ? 1 : (kc == 0) ? 3 : 0 in
  w(s15, 71, rc);

fn sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn run_case(s:ints, idx:int, len:int, exp_ok:int) -> ints =
  let s1 = validate(s, len) in
  let rc = r(s1, 71) in
  let ok = ((exp_ok == 1 && rc == 0) || (exp_ok == 0 && rc != 0)) ? 1 : 0 in
  w(s1, idx, ok);

// c0: exp=1 (valid plugins array single)
fn load_c0(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 93) in
  let v27 = w(v26, 127, 125) in
  v27;

// c1: exp=1 (valid plugins array multiple)
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 44) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 99) in
  let v29 = w(v28, 129, 115) in
  let v30 = w(v29, 130, 115) in
  let v31 = w(v30, 131, 110) in
  let v32 = w(v31, 132, 97) in
  let v33 = w(v32, 133, 110) in
  let v34 = w(v33, 134, 111) in
  let v35 = w(v34, 135, 34) in
  let v36 = w(v35, 136, 93) in
  let v37 = w(v36, 137, 125) in
  v37;

// c2: exp=1 (valid plugins empty array)
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 93) in
  let v13 = w(v12, 113, 125) in
  v13;

// c3: exp=1 (valid plugins empty object)
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 125) in
  let v13 = w(v12, 113, 125) in
  v13;

// c4: exp=1 (valid plugins obj empty opts)
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 123) in
  let v28 = w(v27, 128, 125) in
  let v29 = w(v28, 129, 125) in
  let v30 = w(v29, 130, 125) in
  v30;

// c5: exp=1 (valid plugins obj str opt)
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 123) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 103) in
  let v30 = w(v29, 130, 114) in
  let v31 = w(v30, 131, 105) in
  let v32 = w(v31, 132, 100) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 58) in
  let v35 = w(v34, 135, 34) in
  let v36 = w(v35, 136, 97) in
  let v37 = w(v36, 137, 117) in
  let v38 = w(v37, 138, 116) in
  let v39 = w(v38, 139, 111) in
  let v40 = w(v39, 140, 112) in
  let v41 = w(v40, 141, 108) in
  let v42 = w(v41, 142, 97) in
  let v43 = w(v42, 143, 99) in
  let v44 = w(v43, 144, 101) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 125) in
  let v47 = w(v46, 147, 125) in
  let v48 = w(v47, 148, 125) in
  v48;

// c6: exp=1 (valid plugins obj num opt)
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 112) in
  let v14 = w(v13, 114, 111) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 116) in
  let v17 = w(v16, 117, 99) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 45) in
  let v21 = w(v20, 121, 112) in
  let v22 = w(v21, 122, 114) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 115) in
  let v25 = w(v24, 125, 101) in
  let v26 = w(v25, 126, 116) in
  let v27 = w(v26, 127, 45) in
  let v28 = w(v27, 128, 101) in
  let v29 = w(v28, 129, 110) in
  let v30 = w(v29, 130, 118) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 58) in
  let v33 = w(v32, 133, 123) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 115) in
  let v36 = w(v35, 136, 116) in
  let v37 = w(v36, 137, 97) in
  let v38 = w(v37, 138, 103) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 34) in
  let v41 = w(v40, 141, 58) in
  let v42 = w(v41, 142, 50) in
  let v43 = w(v42, 143, 125) in
  let v44 = w(v43, 144, 125) in
  let v45 = w(v44, 145, 125) in
  v45;

// c7: exp=1 (valid plugins obj bool false)
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 99) in
  let v14 = w(v13, 114, 115) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 110) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 110) in
  let v19 = w(v18, 119, 111) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 102) in
  let v23 = w(v22, 123, 97) in
  let v24 = w(v23, 124, 108) in
  let v25 = w(v24, 125, 115) in
  let v26 = w(v25, 126, 101) in
  let v27 = w(v26, 127, 125) in
  let v28 = w(v27, 128, 125) in
  v28;

// c8: exp=1 (valid plugins obj bool true)
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 116) in
  let v28 = w(v27, 128, 114) in
  let v29 = w(v28, 129, 117) in
  let v30 = w(v29, 130, 101) in
  let v31 = w(v30, 131, 125) in
  let v32 = w(v31, 132, 125) in
  v32;

// c9: exp=1 (valid plugins obj null)
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 112) in
  let v14 = w(v13, 114, 111) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 116) in
  let v17 = w(v16, 117, 99) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 45) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 109) in
  let v23 = w(v22, 123, 112) in
  let v24 = w(v23, 124, 111) in
  let v25 = w(v24, 125, 114) in
  let v26 = w(v25, 126, 116) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 58) in
  let v29 = w(v28, 129, 110) in
  let v30 = w(v29, 130, 117) in
  let v31 = w(v30, 131, 108) in
  let v32 = w(v31, 132, 108) in
  let v33 = w(v32, 133, 125) in
  let v34 = w(v33, 134, 125) in
  v34;

// c10: exp=1 (valid map true)
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 114) in
  let v9 = w(v8, 109, 117) in
  let v10 = w(v9, 110, 101) in
  let v11 = w(v10, 111, 125) in
  v11;

// c11: exp=1 (valid map false)
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 102) in
  let v8 = w(v7, 108, 97) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 115) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 125) in
  v12;

// c12: exp=1 (valid map empty obj)
fn load_c12(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 123) in
  let v8 = w(v7, 108, 125) in
  let v9 = w(v8, 109, 125) in
  v9;

// c13: exp=1 (valid map obj inline false)
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 123) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 105) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 108) in
  let v12 = w(v11, 112, 105) in
  let v13 = w(v12, 113, 110) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 58) in
  let v17 = w(v16, 117, 102) in
  let v18 = w(v17, 118, 97) in
  let v19 = w(v18, 119, 108) in
  let v20 = w(v19, 120, 115) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 125) in
  let v23 = w(v22, 123, 125) in
  v23;

// c14: exp=1 (valid map obj multi keys)
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 123) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 105) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 108) in
  let v12 = w(v11, 112, 105) in
  let v13 = w(v12, 113, 110) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 58) in
  let v17 = w(v16, 117, 116) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 117) in
  let v20 = w(v19, 120, 101) in
  let v21 = w(v20, 121, 44) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 115) in
  let v24 = w(v23, 124, 111) in
  let v25 = w(v24, 125, 117) in
  let v26 = w(v25, 126, 114) in
  let v27 = w(v26, 127, 99) in
  let v28 = w(v27, 128, 101) in
  let v29 = w(v28, 129, 115) in
  let v30 = w(v29, 130, 67) in
  let v31 = w(v30, 131, 111) in
  let v32 = w(v31, 132, 110) in
  let v33 = w(v32, 133, 116) in
  let v34 = w(v33, 134, 101) in
  let v35 = w(v34, 135, 110) in
  let v36 = w(v35, 136, 116) in
  let v37 = w(v36, 137, 34) in
  let v38 = w(v37, 138, 58) in
  let v39 = w(v38, 139, 102) in
  let v40 = w(v39, 140, 97) in
  let v41 = w(v40, 141, 108) in
  let v42 = w(v41, 142, 115) in
  let v43 = w(v42, 143, 101) in
  let v44 = w(v43, 144, 125) in
  let v45 = w(v44, 145, 125) in
  v45;

// c15: exp=1 (valid parser string)
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 115) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 114) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 112) in
  let v12 = w(v11, 112, 111) in
  let v13 = w(v12, 113, 115) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 99) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 115) in
  let v18 = w(v17, 118, 45) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 115) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 125) in
  v24;

// c16: exp=1 (valid syntax string)
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 115) in
  let v3 = w(v2, 103, 121) in
  let v4 = w(v3, 104, 110) in
  let v5 = w(v4, 105, 116) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 120) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 112) in
  let v12 = w(v11, 112, 111) in
  let v13 = w(v12, 113, 115) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 99) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 115) in
  let v18 = w(v17, 118, 45) in
  let v19 = w(v18, 119, 108) in
  let v20 = w(v19, 120, 101) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 115) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 125) in
  v24;

// c17: exp=1 (valid stringifier string)
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 115) in
  let v3 = w(v2, 103, 116) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 105) in
  let v6 = w(v5, 106, 110) in
  let v7 = w(v6, 107, 103) in
  let v8 = w(v7, 108, 105) in
  let v9 = w(v8, 109, 102) in
  let v10 = w(v9, 110, 105) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 117) in
  let v18 = w(v17, 118, 103) in
  let v19 = w(v18, 119, 97) in
  let v20 = w(v19, 120, 114) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 115) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 125) in
  v24;

// c18: exp=1 (valid nested plugin opts)
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 123) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 98) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 58) in
  let v21 = w(v20, 121, 123) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 99) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 58) in
  let v26 = w(v25, 126, 91) in
  let v27 = w(v26, 127, 49) in
  let v28 = w(v27, 128, 44) in
  let v29 = w(v28, 129, 50) in
  let v30 = w(v29, 130, 44) in
  let v31 = w(v30, 131, 116) in
  let v32 = w(v31, 132, 114) in
  let v33 = w(v32, 133, 117) in
  let v34 = w(v33, 134, 101) in
  let v35 = w(v34, 135, 44) in
  let v36 = w(v35, 136, 110) in
  let v37 = w(v36, 137, 117) in
  let v38 = w(v37, 138, 108) in
  let v39 = w(v38, 139, 108) in
  let v40 = w(v39, 140, 93) in
  let v41 = w(v40, 141, 125) in
  let v42 = w(v41, 142, 125) in
  let v43 = w(v42, 143, 125) in
  let v44 = w(v43, 144, 44) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 109) in
  let v47 = w(v46, 147, 97) in
  let v48 = w(v47, 148, 112) in
  let v49 = w(v48, 149, 34) in
  let v50 = w(v49, 150, 58) in
  let v51 = w(v50, 151, 102) in
  let v52 = w(v51, 152, 97) in
  let v53 = w(v52, 153, 108) in
  let v54 = w(v53, 154, 115) in
  let v55 = w(v54, 155, 101) in
  let v56 = w(v55, 156, 125) in
  v56;

// c19: exp=1 (valid all 5 keys)
fn load_c19(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 102) in
  let v21 = w(v20, 121, 105) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 93) in
  let v27 = w(v26, 127, 44) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 109) in
  let v30 = w(v29, 130, 97) in
  let v31 = w(v30, 131, 112) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 58) in
  let v34 = w(v33, 134, 116) in
  let v35 = w(v34, 135, 114) in
  let v36 = w(v35, 136, 117) in
  let v37 = w(v36, 137, 101) in
  let v38 = w(v37, 138, 44) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 112) in
  let v41 = w(v40, 141, 97) in
  let v42 = w(v41, 142, 114) in
  let v43 = w(v42, 143, 115) in
  let v44 = w(v43, 144, 101) in
  let v45 = w(v44, 145, 114) in
  let v46 = w(v45, 146, 34) in
  let v47 = w(v46, 147, 58) in
  let v48 = w(v47, 148, 34) in
  let v49 = w(v48, 149, 112) in
  let v50 = w(v49, 150, 111) in
  let v51 = w(v50, 151, 115) in
  let v52 = w(v51, 152, 116) in
  let v53 = w(v52, 153, 99) in
  let v54 = w(v53, 154, 115) in
  let v55 = w(v54, 155, 115) in
  let v56 = w(v55, 156, 45) in
  let v57 = w(v56, 157, 115) in
  let v58 = w(v57, 158, 99) in
  let v59 = w(v58, 159, 115) in
  let v60 = w(v59, 160, 115) in
  let v61 = w(v60, 161, 34) in
  let v62 = w(v61, 162, 44) in
  let v63 = w(v62, 163, 34) in
  let v64 = w(v63, 164, 115) in
  let v65 = w(v64, 165, 121) in
  let v66 = w(v65, 166, 110) in
  let v67 = w(v66, 167, 116) in
  let v68 = w(v67, 168, 97) in
  let v69 = w(v68, 169, 120) in
  let v70 = w(v69, 170, 34) in
  let v71 = w(v70, 171, 58) in
  let v72 = w(v71, 172, 34) in
  let v73 = w(v72, 173, 112) in
  let v74 = w(v73, 174, 111) in
  let v75 = w(v74, 175, 115) in
  let v76 = w(v75, 176, 116) in
  let v77 = w(v76, 177, 99) in
  let v78 = w(v77, 178, 115) in
  let v79 = w(v78, 179, 115) in
  let v80 = w(v79, 180, 45) in
  let v81 = w(v80, 181, 108) in
  let v82 = w(v81, 182, 101) in
  let v83 = w(v82, 183, 115) in
  let v84 = w(v83, 184, 115) in
  let v85 = w(v84, 185, 34) in
  let v86 = w(v85, 186, 44) in
  let v87 = w(v86, 187, 34) in
  let v88 = w(v87, 188, 115) in
  let v89 = w(v88, 189, 116) in
  let v90 = w(v89, 190, 114) in
  let v91 = w(v90, 191, 105) in
  let v92 = w(v91, 192, 110) in
  let v93 = w(v92, 193, 103) in
  let v94 = w(v93, 194, 105) in
  let v95 = w(v94, 195, 102) in
  let v96 = w(v95, 196, 105) in
  let v97 = w(v96, 197, 101) in
  let v98 = w(v97, 198, 114) in
  let v99 = w(v98, 199, 34) in
  let v100 = w(v99, 200, 58) in
  let v101 = w(v100, 201, 34) in
  let v102 = w(v101, 202, 109) in
  let v103 = w(v102, 203, 105) in
  let v104 = w(v103, 204, 100) in
  let v105 = w(v104, 205, 97) in
  let v106 = w(v105, 206, 115) in
  let v107 = w(v106, 207, 34) in
  let v108 = w(v107, 208, 125) in
  v108;

// c20: exp=0 (empty input)
fn load_c20(s:ints) -> ints = s;

// c21: exp=0 (empty root object)
fn load_c21(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 125) in
  v1;

// c22: exp=0 (array root)
fn load_c22(s:ints) -> ints =
  let v0 = w(s, 100, 91) in
  let v1 = w(v0, 101, 93) in
  v1;

// c23: exp=0 (unknown top-level key)
fn load_c23(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 117) in
  let v3 = w(v2, 103, 110) in
  let v4 = w(v3, 104, 107) in
  let v5 = w(v4, 105, 110) in
  let v6 = w(v5, 106, 111) in
  let v7 = w(v6, 107, 119) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 117) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 125) in
  v15;

// c24: exp=0 (duplicate map key)
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 114) in
  let v9 = w(v8, 109, 117) in
  let v10 = w(v9, 110, 101) in
  let v11 = w(v10, 111, 44) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 109) in
  let v14 = w(v13, 114, 97) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 102) in
  let v19 = w(v18, 119, 97) in
  let v20 = w(v19, 120, 108) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 125) in
  v23;

// c25: exp=0 (duplicate plugins key)
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 93) in
  let v13 = w(v12, 113, 44) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 108) in
  let v17 = w(v16, 117, 117) in
  let v18 = w(v17, 118, 103) in
  let v19 = w(v18, 119, 105) in
  let v20 = w(v19, 120, 110) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 58) in
  let v24 = w(v23, 124, 123) in
  let v25 = w(v24, 125, 125) in
  let v26 = w(v25, 126, 125) in
  v26;

// c26: exp=0 (duplicate parser key)
fn load_c26(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 115) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 114) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 44) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 97) in
  let v17 = w(v16, 117, 114) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 114) in
  let v21 = w(v20, 121, 34) in
  let v22 = w(v21, 122, 58) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 98) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 125) in
  v26;

// c27: exp=0 (plugins string invalid)
fn load_c27(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 97) in
  let v13 = w(v12, 113, 117) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 111) in
  let v16 = w(v15, 116, 112) in
  let v17 = w(v16, 117, 114) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 102) in
  let v20 = w(v19, 120, 105) in
  let v21 = w(v20, 121, 120) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 114) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 125) in
  v25;

// c28: exp=0 (plugins bool invalid)
fn load_c28(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 117) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 125) in
  v15;

// c29: exp=0 (plugins int invalid)
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 49) in
  let v12 = w(v11, 112, 50) in
  let v13 = w(v12, 113, 51) in
  let v14 = w(v13, 114, 125) in
  v14;

// c30: exp=0 (plugins array empty string)
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 93) in
  let v15 = w(v14, 115, 125) in
  v15;

// c31: exp=0 (plugins array int elem)
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 49) in
  let v13 = w(v12, 113, 50) in
  let v14 = w(v13, 114, 51) in
  let v15 = w(v14, 115, 93) in
  let v16 = w(v15, 116, 125) in
  v16;

// c32: exp=0 (plugins array bool elem)
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 116) in
  let v13 = w(v12, 113, 114) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 101) in
  let v16 = w(v15, 116, 93) in
  let v17 = w(v16, 117, 125) in
  v17;

// c33: exp=0 (plugins array obj elem)
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 91) in
  let v12 = w(v11, 112, 123) in
  let v13 = w(v12, 113, 125) in
  let v14 = w(v13, 114, 93) in
  let v15 = w(v14, 115, 125) in
  v15;

// c34: exp=0 (plugins obj empty key)
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 125) in
  let v17 = w(v16, 117, 125) in
  let v18 = w(v17, 118, 125) in
  v18;

// c35: exp=0 (plugins obj string value)
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 98) in
  let v18 = w(v17, 118, 97) in
  let v19 = w(v18, 119, 100) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 125) in
  let v22 = w(v21, 122, 125) in
  v22;

// c36: exp=0 (plugins obj int value)
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 49) in
  let v17 = w(v16, 117, 50) in
  let v18 = w(v17, 118, 51) in
  let v19 = w(v18, 119, 125) in
  let v20 = w(v19, 120, 125) in
  v20;

// c37: exp=0 (plugins obj array value)
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 91) in
  let v17 = w(v16, 117, 93) in
  let v18 = w(v17, 118, 125) in
  let v19 = w(v18, 119, 125) in
  v19;

// c38: exp=0 (map string invalid)
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 105) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 108) in
  let v11 = w(v10, 111, 105) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 101) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 125) in
  v15;

// c39: exp=0 (map int invalid)
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 49) in
  let v8 = w(v7, 108, 125) in
  v8;

// c40: exp=0 (map null invalid)
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 117) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 108) in
  let v11 = w(v10, 111, 125) in
  v11;

// c41: exp=0 (parser empty string)
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 115) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 114) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 125) in
  v12;

// c42: exp=0 (syntax int invalid)
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 115) in
  let v3 = w(v2, 103, 121) in
  let v4 = w(v3, 104, 110) in
  let v5 = w(v4, 105, 116) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 120) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 49) in
  let v11 = w(v10, 111, 50) in
  let v12 = w(v11, 112, 51) in
  let v13 = w(v12, 113, 125) in
  v13;

// c43: exp=0 (stringifier bool invalid)
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 115) in
  let v3 = w(v2, 103, 116) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 105) in
  let v6 = w(v5, 106, 110) in
  let v7 = w(v6, 107, 103) in
  let v8 = w(v7, 108, 105) in
  let v9 = w(v8, 109, 102) in
  let v10 = w(v9, 110, 105) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 102) in
  let v16 = w(v15, 116, 97) in
  let v17 = w(v16, 117, 108) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 125) in
  v20;

// c44: exp=0 (trailing comma)
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 114) in
  let v9 = w(v8, 109, 117) in
  let v10 = w(v9, 110, 101) in
  let v11 = w(v10, 111, 44) in
  let v12 = w(v11, 112, 125) in
  v12;

// c45: exp=0 (nesting depth > 16)
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 117) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 105) in
  let v7 = w(v6, 107, 110) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 123) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 123) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 120) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 58) in
  let v21 = w(v20, 121, 123) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 120) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 58) in
  let v26 = w(v25, 126, 123) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 120) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 58) in
  let v31 = w(v30, 131, 123) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 120) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 58) in
  let v36 = w(v35, 136, 123) in
  let v37 = w(v36, 137, 34) in
  let v38 = w(v37, 138, 120) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 58) in
  let v41 = w(v40, 141, 123) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 120) in
  let v44 = w(v43, 144, 34) in
  let v45 = w(v44, 145, 58) in
  let v46 = w(v45, 146, 123) in
  let v47 = w(v46, 147, 34) in
  let v48 = w(v47, 148, 120) in
  let v49 = w(v48, 149, 34) in
  let v50 = w(v49, 150, 58) in
  let v51 = w(v50, 151, 123) in
  let v52 = w(v51, 152, 34) in
  let v53 = w(v52, 153, 120) in
  let v54 = w(v53, 154, 34) in
  let v55 = w(v54, 155, 58) in
  let v56 = w(v55, 156, 123) in
  let v57 = w(v56, 157, 34) in
  let v58 = w(v57, 158, 120) in
  let v59 = w(v58, 159, 34) in
  let v60 = w(v59, 160, 58) in
  let v61 = w(v60, 161, 123) in
  let v62 = w(v61, 162, 34) in
  let v63 = w(v62, 163, 120) in
  let v64 = w(v63, 164, 34) in
  let v65 = w(v64, 165, 58) in
  let v66 = w(v65, 166, 123) in
  let v67 = w(v66, 167, 34) in
  let v68 = w(v67, 168, 120) in
  let v69 = w(v68, 169, 34) in
  let v70 = w(v69, 170, 58) in
  let v71 = w(v70, 171, 123) in
  let v72 = w(v71, 172, 34) in
  let v73 = w(v72, 173, 120) in
  let v74 = w(v73, 174, 34) in
  let v75 = w(v74, 175, 58) in
  let v76 = w(v75, 176, 123) in
  let v77 = w(v76, 177, 34) in
  let v78 = w(v77, 178, 120) in
  let v79 = w(v78, 179, 34) in
  let v80 = w(v79, 180, 58) in
  let v81 = w(v80, 181, 123) in
  let v82 = w(v81, 182, 34) in
  let v83 = w(v82, 183, 120) in
  let v84 = w(v83, 184, 34) in
  let v85 = w(v84, 185, 58) in
  let v86 = w(v85, 186, 123) in
  let v87 = w(v86, 187, 34) in
  let v88 = w(v87, 188, 120) in
  let v89 = w(v88, 189, 34) in
  let v90 = w(v89, 190, 58) in
  let v91 = w(v90, 191, 49) in
  let v92 = w(v91, 192, 125) in
  let v93 = w(v92, 193, 125) in
  let v94 = w(v93, 194, 125) in
  let v95 = w(v94, 195, 125) in
  let v96 = w(v95, 196, 125) in
  let v97 = w(v96, 197, 125) in
  let v98 = w(v97, 198, 125) in
  let v99 = w(v98, 199, 125) in
  let v100 = w(v99, 200, 125) in
  let v101 = w(v100, 201, 125) in
  let v102 = w(v101, 202, 125) in
  let v103 = w(v102, 203, 125) in
  let v104 = w(v103, 204, 125) in
  let v105 = w(v104, 205, 125) in
  let v106 = w(v105, 206, 125) in
  let v107 = w(v106, 207, 125) in
  let v108 = w(v107, 208, 125) in
  v108;

// c46: exp=0 (control byte outside string)
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 109) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 34) in
  let v6 = w(v5, 106, 58) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 114) in
  let v9 = w(v8, 109, 117) in
  let v10 = w(v9, 110, 101) in
  let v11 = w(v10, 111, 125) in
  let v12 = w(v11, 112, 1) in
  v12;

// c47: exp=0 (unclosed root object)
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 115) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 114) in
  let v8 = w(v7, 108, 34) in
  let v9 = w(v8, 109, 58) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 112) in
  let v12 = w(v11, 112, 111) in
  let v13 = w(v12, 113, 115) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 99) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 115) in
  let v18 = w(v17, 118, 45) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 115) in
  let v23 = w(v22, 123, 34) in
  v23;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 28, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 38, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 14, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 14, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 31, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 49, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 46, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 29, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 33, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 35, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 12, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 13, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 10, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 24, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 46, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 25, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 25, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 25, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 57, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 109, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 24, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 27, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 27, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 26, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 16, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 15, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 16, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 17, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 18, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 16, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 19, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 23, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 21, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 20, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 16, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 9, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 12, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 13, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 14, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 21, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 13, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 109, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 13, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 24, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
