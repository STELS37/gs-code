// Pure-GS zero-libc validator for Oxlint .oxlintrc.json configuration files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys ($schema, plugins, categories, rules, env, globals, ignorePatterns),
// 7-bit duplicate top-level key mask, categories enum keys/values, env bool map,
// plugins/ignorePatterns string arrays, trailing-comma rejection, and control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=lit_val, 83=str_role, 84=lit_bad
// Input: 100..299, stack: 310..326 (1=obj, 2=arr), str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn key_bit(tk:int) -> int =
  (tk == 1) ? 1 : (tk == 2) ? 2 : (tk == 3) ? 4 : (tk == 4) ? 8 :
  (tk == 5) ? 16 : (tk == 6) ? 32 : (tk == 7) ? 64 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn top_key_kind(s:ints, n:int) -> int =
  (n == 7 && r(s,340)==36 && r(s,341)==115 && r(s,342)==99 && r(s,343)==104 && r(s,344)==101 && r(s,345)==109 && r(s,346)==97) ? 1 :
  (n == 7 && r(s,340)==112 && r(s,341)==108 && r(s,342)==117 && r(s,343)==103 && r(s,344)==105 && r(s,345)==110 && r(s,346)==115) ? 2 :
  (n == 10 && r(s,340)==99 && r(s,341)==97 && r(s,342)==116 && r(s,343)==101 && r(s,344)==103 && r(s,345)==111 && r(s,346)==114 && r(s,347)==105 && r(s,348)==101 && r(s,349)==115) ? 3 :
  (n == 5 && r(s,340)==114 && r(s,341)==117 && r(s,342)==108 && r(s,343)==101 && r(s,344)==115) ? 4 :
  (n == 3 && r(s,340)==101 && r(s,341)==110 && r(s,342)==118) ? 5 :
  (n == 7 && r(s,340)==103 && r(s,341)==108 && r(s,342)==111 && r(s,343)==98 && r(s,344)==97 && r(s,345)==108 && r(s,346)==115) ? 6 :
  (n == 14 && r(s,340)==105 && r(s,341)==103 && r(s,342)==110 && r(s,343)==111 && r(s,344)==114 && r(s,345)==101 && r(s,346)==80 && r(s,347)==97 && r(s,348)==116 && r(s,349)==116 && r(s,350)==101 && r(s,351)==114 && r(s,352)==110 && r(s,353)==115) ? 7 : 0;

fn is_cat_key(s:ints, n:int) -> int =
  ((n == 11 && r(s,340)==99 && r(s,341)==111 && r(s,342)==114 && r(s,343)==114 && r(s,344)==101 && r(s,345)==99 && r(s,346)==116 && r(s,347)==110 && r(s,348)==101 && r(s,349)==115 && r(s,350)==115) ||
   (n == 10 && r(s,340)==115 && r(s,341)==117 && r(s,342)==115 && r(s,343)==112 && r(s,344)==105 && r(s,345)==99 && r(s,346)==105 && r(s,347)==111 && r(s,348)==117 && r(s,349)==115) ||
   (n == 8 && r(s,340)==112 && r(s,341)==101 && r(s,342)==100 && r(s,343)==97 && r(s,344)==110 && r(s,345)==116 && r(s,346)==105 && r(s,347)==99) ||
   (n == 4 && r(s,340)==112 && r(s,341)==101 && r(s,342)==114 && r(s,343)==102) ||
   (n == 5 && r(s,340)==115 && r(s,341)==116 && r(s,342)==121 && r(s,343)==108 && r(s,344)==101) ||
   (n == 11 && r(s,340)==114 && r(s,341)==101 && r(s,342)==115 && r(s,343)==116 && r(s,344)==114 && r(s,345)==105 && r(s,346)==99 && r(s,347)==116 && r(s,348)==105 && r(s,349)==111 && r(s,350)==110) ||
   (n == 7 && r(s,340)==110 && r(s,341)==117 && r(s,342)==114 && r(s,343)==115 && r(s,344)==101 && r(s,345)==114 && r(s,346)==121)) ? 1 : 0;

fn is_cat_val(s:ints, n:int) -> int =
  ((n == 3 && r(s,340)==111 && r(s,341)==102 && r(s,342)==102) ||
   (n == 4 && r(s,340)==119 && r(s,341)==97 && r(s,342)==114 && r(s,343)==110) ||
   (n == 5 && r(s,340)==101 && r(s,341)==114 && r(s,342)==114 && r(s,343)==111 && r(s,344)==114) ||
   (n == 4 && r(s,340)==100 && r(s,341)==101 && r(s,342)==110 && r(s,343)==121) ||
   (n == 5 && r(s,340)==97 && r(s,341)==108 && r(s,342)==108 && r(s,343)==111 && r(s,344)==119)) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) ||
   (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn lit_is_valid(s:ints, n:int) -> int =
  (lit_is_bool(s, n) == 1 ||
   (n == 4 && r(s,390)==110 && r(s,391)==117 && r(s,392)==108 && r(s,393)==108)) ? 1 :
  let c0 = r(s, 390) in
  (n > 0 && (is_dig(c0) == 1 || c0 == 45)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let is_b = lit_is_bool(s, n) in
  let is_v = lit_is_valid(s, n) in
  let ec = (is_v == 0) ? 1 :
           (d == 1) ? 2 :
           (d == 2 && (sec == 2 || sec == 7 || sec == 3)) ? 2 :
           (d == 2 && sec == 5 && is_b == 0) ? 2 : 0 in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 78, nst) in
  let s3 = w(s2, 79, 0) in
  let s4 = w(s3, 82, 0) in
  w(s4, 84, 0);

fn finish_str(s:ints) -> ints =
  let role = r(s, 83) in
  let n = r(s, 77) in
  let d = r(s, 72) in
  let old_tk = r(s, 73) in
  let tk = (role == 1) ? top_key_kind(s, n) : old_tk in
  let mask = r(s, 80) in
  let kb = key_bit(tk) in
  let dup = (role == 1 && tk != 0 && ((mask / kb) % 2) == 1) ? 1 : 0 in
  let ck = is_cat_key(s, n) in
  let cv = is_cat_val(s, n) in
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup == 1) ? 4 :
           (role == 3 && n == 0) ? 7 :
           (role == 4 && ck == 0) ? 8 :
           (role == 5 && cv == 0) ? 9 :
           (role == 6 && n == 0) ? 7 :
           (role == 9) ? 2 : 0 in
  let nmask = (role == 1 && tk != 0 && dup == 0) ? (mask + kb) : mask in
  let kc = r(s, 74) in
  let nkc = (role == 1 && ec == 0) ? (kc + 1) : kc in
  let old_sec = r(s, 81) in
  let nsec = (role == 1 && ec == 0) ? tk : old_sec in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (role == 1 || role == 2 || role == 4) ? 3 : (top_t == 1) ? 5 : 6 in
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
  let sec = r(s, 81) in
  let ok_st = (st == 0 || st == 4 || st == 7) ? 1 : 0 in
  let type_bad = (d == 1 && (sec == 1 || sec == 2 || sec == 7)) ? 1 :
                 (d == 2 && (sec == 2 || sec == 3 || sec == 5 || sec == 7)) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok_st == 0) ? 1 : (type_bad == 1) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (d < 16) ? w(s1, 310 + d, 1) : s1 in
  let s3 = w(s2, 72, d + 1) in
  w(s3, 78, 1);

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
  let nsec = (nd == 1) ? 0 : r(s, 81) in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : (empty_root == 1) ? 3 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 81, nsec) in
  w(s3, 78, nst);

fn on_open_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let ok_st = (st == 4 || st == 7) ? 1 : 0 in
  let type_bad = (d == 0) ? 1 :
                 (d == 1 && sec != 2 && sec != 7) ? 1 :
                 (d == 2 && (sec == 2 || sec == 3 || sec == 5 || sec == 7)) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok_st == 0) ? 1 : (type_bad == 1) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (d < 16) ? w(s1, 310 + d, 2) : s1 in
  let s3 = w(s2, 72, d + 1) in
  let s4 = w(s3, 84, 0) in
  w(s4, 78, 7);

fn on_close_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let lb = r(s, 84) in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let ok = (d > 0 && top_t == 2 && (st == 6 || (st == 7 && lb == 0))) ? 1 : 0 in
  let nd = (ok == 1) ? (d - 1) : d in
  let p_t = (nd > 0) ? r(s, 310 + nd - 1) : 0 in
  let nst = (nd == 0) ? 9 : (p_t == 1) ? 5 : 6 in
  let nsec = (nd == 1) ? 0 : r(s, 81) in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 81, nsec) in
  let s4 = w(s3, 84, 0) in
  w(s4, 78, nst);

fn on_comma(s:ints) -> ints =
  let st = r(s, 78) in
  let obj_c = (st == 5) ? 1 : 0 in
  let arr_c = (st == 6) ? 1 : 0 in
  let ok = (obj_c == 1 || arr_c == 1) ? 1 : 0 in
  let nst = (obj_c == 1) ? 2 : 7 in
  let nlb = (arr_c == 1) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 84, nlb) in
  w(s2, 78, nst);

fn on_colon(s:ints) -> ints =
  let st = r(s, 78) in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (st != 3) ? 1 : 0 in
  let s1 = w(s, 71, ne) in
  w(s1, 78, 4);

fn on_quote(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d == 2 && sec == 3) ? 4 :
             (is_key == 1) ? 2 :
             (st == 4 && d == 1 && sec == 1) ? 3 :
             (st == 4 && d == 1 && sec != 1) ? 9 :
             (st == 4 && d == 2 && sec == 3) ? 5 :
             (st == 4 && d == 2 && sec == 5) ? 9 :
             (st == 7 && d == 2 && (sec == 2 || sec == 7)) ? 6 :
             (is_val == 1) ? 0 : 9 in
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
  let nll = (cont == 1) ? ll : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (cont == 0 && start_ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (nll < 19) ? w(s1, 390 + nll, c) : s1 in
  let s3 = w(s2, 79, nll + 1) in
  w(s3, 78, 8);

fn step_punct(s:ints, c:int) -> ints =
  (c == 123) ? on_open_obj(finish_lit(s)) :
  (c == 125) ? on_close_obj(finish_lit(s)) :
  (c == 91)  ? on_open_arr(finish_lit(s)) :
  (c == 93)  ? on_close_arr(finish_lit(s)) :
  (c == 44)  ? on_comma(finish_lit(s)) :
  (c == 58)  ? on_colon(finish_lit(s)) :
  (c == 34)  ? on_quote(finish_lit(s)) :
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
  let s14 = w(s13, 84, 0) in
  let s15 = iterate(step_char, len, s14) in
  let s16 = finish_lit(s15) in
  let e = r(s16, 71) in
  let d = r(s16, 72) in
  let st = r(s16, 78) in
  let in_s = r(s16, 75) in
  let kc = r(s16, 74) in
  let rc = (e != 0) ? e : (in_s != 0 || d != 0 || st != 9) ? 1 : (kc == 0) ? 3 : 0 in
  w(s16, 71, rc);

fn sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn run_case(s:ints, idx:int, len:int, exp_ok:int) -> ints =
  let s1 = validate(s, len) in
  let rc = r(s1, 71) in
  let ok = ((exp_ok == 1 && rc == 0) || (exp_ok == 0 && rc != 0)) ? 1 : 0 in
  w(s1, idx, ok);

fn load_c0(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 36) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 104) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 46) in
  let t13 = w(t12, 113, 47) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 100) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 95) in
  let t19 = w(t18, 119, 109) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 100) in
  let t22 = w(t21, 122, 117) in
  let t23 = w(t22, 123, 108) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 47) in
  let t27 = w(t26, 127, 111) in
  let t28 = w(t27, 128, 120) in
  let t29 = w(t28, 129, 108) in
  let t30 = w(t29, 130, 105) in
  let t31 = w(t30, 131, 110) in
  let t32 = w(t31, 132, 116) in
  let t33 = w(t32, 133, 47) in
  let t34 = w(t33, 134, 99) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 102) in
  let t38 = w(t37, 138, 105) in
  let t39 = w(t38, 139, 103) in
  let t40 = w(t39, 140, 117) in
  let t41 = w(t40, 141, 114) in
  let t42 = w(t41, 142, 97) in
  let t43 = w(t42, 143, 116) in
  let t44 = w(t43, 144, 105) in
  let t45 = w(t44, 145, 111) in
  let t46 = w(t45, 146, 110) in
  let t47 = w(t46, 147, 95) in
  let t48 = w(t47, 148, 115) in
  let t49 = w(t48, 149, 99) in
  let t50 = w(t49, 150, 104) in
  let t51 = w(t50, 151, 101) in
  let t52 = w(t51, 152, 109) in
  let t53 = w(t52, 153, 97) in
  let t54 = w(t53, 154, 46) in
  let t55 = w(t54, 155, 106) in
  let t56 = w(t55, 156, 115) in
  let t57 = w(t56, 157, 111) in
  let t58 = w(t57, 158, 110) in
  let t59 = w(t58, 159, 34) in
  let t60 = w(t59, 160, 125) in
  t60;

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 121) in
  let t15 = w(t14, 115, 112) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 99) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 112) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 44) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 101) in
  let t28 = w(t27, 128, 97) in
  let t29 = w(t28, 129, 99) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 93) in
  let t33 = w(t32, 133, 125) in
  t33;

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 93) in
  let t13 = w(t12, 113, 125) in
  t13;

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 117) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 120) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 105) in
  let t30 = w(t29, 130, 109) in
  let t31 = w(t30, 131, 112) in
  let t32 = w(t31, 132, 111) in
  let t33 = w(t32, 133, 114) in
  let t34 = w(t33, 134, 116) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 93) in
  let t37 = w(t36, 137, 125) in
  t37;

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 114) in
  let t33 = w(t32, 133, 111) in
  let t34 = w(t33, 134, 114) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 125) in
  let t37 = w(t36, 137, 125) in
  t37;

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 117) in
  let t18 = w(t17, 118, 115) in
  let t19 = w(t18, 119, 112) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 105) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 58) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 119) in
  let t30 = w(t29, 130, 97) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 110) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 44) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 112) in
  let t37 = w(t36, 137, 101) in
  let t38 = w(t37, 138, 100) in
  let t39 = w(t38, 139, 97) in
  let t40 = w(t39, 140, 110) in
  let t41 = w(t40, 141, 116) in
  let t42 = w(t41, 142, 105) in
  let t43 = w(t42, 143, 99) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 58) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 111) in
  let t48 = w(t47, 148, 102) in
  let t49 = w(t48, 149, 102) in
  let t50 = w(t49, 150, 34) in
  let t51 = w(t50, 151, 125) in
  let t52 = w(t51, 152, 125) in
  t52;

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 112) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 102) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 110) in
  let t26 = w(t25, 126, 121) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 44) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 115) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 121) in
  let t33 = w(t32, 133, 108) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 58) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 97) in
  let t39 = w(t38, 139, 108) in
  let t40 = w(t39, 140, 108) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 119) in
  let t43 = w(t42, 143, 34) in
  let t44 = w(t43, 144, 125) in
  let t45 = w(t44, 145, 125) in
  t45;

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 115) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 114) in
  let t21 = w(t20, 121, 105) in
  let t22 = w(t21, 122, 99) in
  let t23 = w(t22, 123, 116) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 111) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 119) in
  let t31 = w(t30, 131, 97) in
  let t32 = w(t31, 132, 114) in
  let t33 = w(t32, 133, 110) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 44) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 117) in
  let t39 = w(t38, 139, 114) in
  let t40 = w(t39, 140, 115) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 114) in
  let t43 = w(t42, 143, 121) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 58) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 111) in
  let t48 = w(t47, 148, 102) in
  let t49 = w(t48, 149, 102) in
  let t50 = w(t49, 150, 34) in
  let t51 = w(t50, 151, 125) in
  let t52 = w(t51, 152, 125) in
  t52;

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 125) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 123) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 110) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 45) in
  let t14 = w(t13, 114, 117) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 117) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 100) in
  let t20 = w(t19, 120, 45) in
  let t21 = w(t20, 121, 118) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 115) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 58) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 114) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 114) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 125) in
  let t35 = w(t34, 135, 125) in
  t35;

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 123) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 113) in
  let t13 = w(t12, 113, 101) in
  let t14 = w(t13, 114, 113) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 113) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 91) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 119) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 44) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 97) in
  let t29 = w(t28, 129, 108) in
  let t30 = w(t29, 130, 119) in
  let t31 = w(t30, 131, 97) in
  let t32 = w(t31, 132, 121) in
  let t33 = w(t32, 133, 115) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 93) in
  let t36 = w(t35, 136, 125) in
  let t37 = w(t36, 137, 125) in
  t37;

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 123) in
  let t10 = w(t9, 110, 125) in
  let t11 = w(t10, 111, 125) in
  t11;

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 123) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 98) in
  let t10 = w(t9, 110, 114) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 119) in
  let t13 = w(t12, 113, 115) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 116) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 117) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 44) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 111) in
  let t26 = w(t25, 126, 100) in
  let t27 = w(t26, 127, 101) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 102) in
  let t31 = w(t30, 131, 97) in
  let t32 = w(t31, 132, 108) in
  let t33 = w(t32, 133, 115) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 125) in
  let t36 = w(t35, 136, 125) in
  t36;

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 123) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 101) in
  let t10 = w(t9, 110, 115) in
  let t11 = w(t10, 111, 50) in
  let t12 = w(t11, 112, 48) in
  let t13 = w(t12, 113, 50) in
  let t14 = w(t13, 114, 50) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 117) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 125) in
  let t22 = w(t21, 122, 125) in
  t22;

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 103) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 98) in
  let t6 = w(t5, 106, 97) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 123) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 82) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 97) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 114) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 97) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 111) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 108) in
  let t28 = w(t27, 128, 121) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 125) in
  let t31 = w(t30, 131, 125) in
  t31;

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 103) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 80) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 91) in
  let t19 = w(t18, 119, 34) in
  let t20 = w(t19, 120, 100) in
  let t21 = w(t20, 121, 105) in
  let t22 = w(t21, 122, 115) in
  let t23 = w(t22, 123, 116) in
  let t24 = w(t23, 124, 47) in
  let t25 = w(t24, 125, 42) in
  let t26 = w(t25, 126, 42) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 44) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 42) in
  let t31 = w(t30, 131, 46) in
  let t32 = w(t31, 132, 109) in
  let t33 = w(t32, 133, 105) in
  let t34 = w(t33, 134, 110) in
  let t35 = w(t34, 135, 46) in
  let t36 = w(t35, 136, 106) in
  let t37 = w(t36, 137, 115) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 93) in
  let t40 = w(t39, 140, 125) in
  t40;

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 103) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 80) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 91) in
  let t19 = w(t18, 119, 93) in
  let t20 = w(t19, 120, 125) in
  t20;

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 121) in
  let t15 = w(t14, 115, 112) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 99) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 112) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 93) in
  let t25 = w(t24, 125, 44) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 99) in
  let t28 = w(t27, 128, 97) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 103) in
  let t32 = w(t31, 132, 111) in
  let t33 = w(t32, 133, 114) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 101) in
  let t36 = w(t35, 136, 115) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 123) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 99) in
  let t42 = w(t41, 142, 111) in
  let t43 = w(t42, 143, 114) in
  let t44 = w(t43, 144, 114) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 99) in
  let t47 = w(t46, 147, 116) in
  let t48 = w(t47, 148, 110) in
  let t49 = w(t48, 149, 101) in
  let t50 = w(t49, 150, 115) in
  let t51 = w(t50, 151, 115) in
  let t52 = w(t51, 152, 34) in
  let t53 = w(t52, 153, 58) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 101) in
  let t56 = w(t55, 156, 114) in
  let t57 = w(t56, 157, 114) in
  let t58 = w(t57, 158, 111) in
  let t59 = w(t58, 159, 114) in
  let t60 = w(t59, 160, 34) in
  let t61 = w(t60, 161, 125) in
  let t62 = w(t61, 162, 44) in
  let t63 = w(t62, 163, 34) in
  let t64 = w(t63, 164, 114) in
  let t65 = w(t64, 165, 117) in
  let t66 = w(t65, 166, 108) in
  let t67 = w(t66, 167, 101) in
  let t68 = w(t67, 168, 115) in
  let t69 = w(t68, 169, 34) in
  let t70 = w(t69, 170, 58) in
  let t71 = w(t70, 171, 123) in
  let t72 = w(t71, 172, 34) in
  let t73 = w(t72, 173, 110) in
  let t74 = w(t73, 174, 111) in
  let t75 = w(t74, 175, 45) in
  let t76 = w(t75, 176, 99) in
  let t77 = w(t76, 177, 111) in
  let t78 = w(t77, 178, 110) in
  let t79 = w(t78, 179, 115) in
  let t80 = w(t79, 180, 111) in
  let t81 = w(t80, 181, 108) in
  let t82 = w(t81, 182, 101) in
  let t83 = w(t82, 183, 34) in
  let t84 = w(t83, 184, 58) in
  let t85 = w(t84, 185, 34) in
  let t86 = w(t85, 186, 119) in
  let t87 = w(t86, 187, 97) in
  let t88 = w(t87, 188, 114) in
  let t89 = w(t88, 189, 110) in
  let t90 = w(t89, 190, 34) in
  let t91 = w(t90, 191, 125) in
  let t92 = w(t91, 192, 125) in
  t92;

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 36) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 104) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 104) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 112) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 47) in
  let t19 = w(t18, 119, 47) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 120) in
  let t22 = w(t21, 122, 99) in
  let t23 = w(t22, 123, 46) in
  let t24 = w(t23, 124, 114) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 47) in
  let t27 = w(t26, 127, 115) in
  let t28 = w(t27, 128, 99) in
  let t29 = w(t28, 129, 104) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 109) in
  let t32 = w(t31, 132, 97) in
  let t33 = w(t32, 133, 46) in
  let t34 = w(t33, 134, 106) in
  let t35 = w(t34, 135, 115) in
  let t36 = w(t35, 136, 111) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 44) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 110) in
  let t43 = w(t42, 143, 118) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 58) in
  let t46 = w(t45, 146, 123) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 110) in
  let t49 = w(t48, 149, 111) in
  let t50 = w(t49, 150, 100) in
  let t51 = w(t50, 151, 101) in
  let t52 = w(t51, 152, 34) in
  let t53 = w(t52, 153, 58) in
  let t54 = w(t53, 154, 116) in
  let t55 = w(t54, 155, 114) in
  let t56 = w(t55, 156, 117) in
  let t57 = w(t56, 157, 101) in
  let t58 = w(t57, 158, 125) in
  let t59 = w(t58, 159, 44) in
  let t60 = w(t59, 160, 34) in
  let t61 = w(t60, 161, 105) in
  let t62 = w(t61, 162, 103) in
  let t63 = w(t62, 163, 110) in
  let t64 = w(t63, 164, 111) in
  let t65 = w(t64, 165, 114) in
  let t66 = w(t65, 166, 101) in
  let t67 = w(t66, 167, 80) in
  let t68 = w(t67, 168, 97) in
  let t69 = w(t68, 169, 116) in
  let t70 = w(t69, 170, 116) in
  let t71 = w(t70, 171, 101) in
  let t72 = w(t71, 172, 114) in
  let t73 = w(t72, 173, 110) in
  let t74 = w(t73, 174, 115) in
  let t75 = w(t74, 175, 34) in
  let t76 = w(t75, 176, 58) in
  let t77 = w(t76, 177, 91) in
  let t78 = w(t77, 178, 34) in
  let t79 = w(t78, 179, 98) in
  let t80 = w(t79, 180, 117) in
  let t81 = w(t80, 181, 105) in
  let t82 = w(t81, 182, 108) in
  let t83 = w(t82, 183, 100) in
  let t84 = w(t83, 184, 34) in
  let t85 = w(t84, 185, 93) in
  let t86 = w(t85, 186, 125) in
  t86;

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 32) in
  let t1 = w(t0, 101, 123) in
  let t2 = w(t1, 102, 32) in
  let t3 = w(t2, 103, 34) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 103) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 115) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 32) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 32) in
  let t15 = w(t14, 115, 91) in
  let t16 = w(t15, 116, 32) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 97) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 32) in
  let t25 = w(t24, 125, 93) in
  let t26 = w(t25, 126, 32) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 32) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 110) in
  let t32 = w(t31, 132, 118) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 32) in
  let t35 = w(t34, 135, 58) in
  let t36 = w(t35, 136, 32) in
  let t37 = w(t36, 137, 123) in
  let t38 = w(t37, 138, 32) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 98) in
  let t41 = w(t40, 141, 114) in
  let t42 = w(t41, 142, 111) in
  let t43 = w(t42, 143, 119) in
  let t44 = w(t43, 144, 115) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 114) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 32) in
  let t49 = w(t48, 149, 58) in
  let t50 = w(t49, 150, 32) in
  let t51 = w(t50, 151, 116) in
  let t52 = w(t51, 152, 114) in
  let t53 = w(t52, 153, 117) in
  let t54 = w(t53, 154, 101) in
  let t55 = w(t54, 155, 32) in
  let t56 = w(t55, 156, 125) in
  let t57 = w(t56, 157, 32) in
  let t58 = w(t57, 158, 125) in
  let t59 = w(t58, 159, 32) in
  t59;

fn load_c20(s:ints) -> ints =
  s;

fn load_c21(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 125) in
  t1;

fn load_c22(s:ints) -> ints =
  let t0 = w(s, 100, 91) in
  let t1 = w(t0, 101, 93) in
  t1;

fn load_c23(s:ints) -> ints =
  let t0 = w(s, 100, 91) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 121) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 99) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 93) in
  t13;

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 34) in
  let t1 = w(t0, 101, 104) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 34) in
  t6;

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 100, 49) in
  let t1 = w(t0, 101, 50) in
  let t2 = w(t1, 102, 51) in
  t2;

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 100, 116) in
  let t1 = w(t0, 101, 114) in
  let t2 = w(t1, 102, 117) in
  let t3 = w(t2, 103, 101) in
  t3;

fn load_c27(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 117) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 107) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 111) in
  let t7 = w(t6, 107, 119) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 117) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c28(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 93) in
  let t16 = w(t15, 116, 44) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 112) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 117) in
  let t21 = w(t20, 121, 103) in
  let t22 = w(t21, 122, 105) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 115) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 58) in
  let t27 = w(t26, 127, 91) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 98) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 93) in
  let t32 = w(t31, 132, 125) in
  t32;

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 123) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 100) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 116) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 117) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 125) in
  let t20 = w(t19, 120, 44) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 118) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 58) in
  let t27 = w(t26, 127, 123) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 98) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 119) in
  let t33 = w(t32, 133, 115) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 114) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 58) in
  let t38 = w(t37, 138, 116) in
  let t39 = w(t38, 139, 114) in
  let t40 = w(t39, 140, 117) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 125) in
  let t43 = w(t42, 143, 125) in
  t43;

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 36) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 104) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 97) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 44) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 36) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 99) in
  let t19 = w(t18, 119, 104) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 58) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 98) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 125) in
  t28;

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 36) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 104) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 49) in
  let t12 = w(t11, 112, 50) in
  let t13 = w(t12, 113, 51) in
  let t14 = w(t13, 114, 125) in
  t14;

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 36) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 104) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 125) in
  t13;

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 121) in
  let t14 = w(t13, 114, 112) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 99) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 105) in
  let t20 = w(t19, 120, 112) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 125) in
  t23;

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 50) in
  let t14 = w(t13, 114, 51) in
  let t15 = w(t14, 115, 93) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 93) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 97) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 93) in
  let t21 = w(t20, 121, 125) in
  t21;

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 117) in
  let t17 = w(t16, 117, 110) in
  let t18 = w(t17, 118, 107) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 119) in
  let t22 = w(t21, 122, 110) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 58) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 119) in
  let t27 = w(t26, 127, 97) in
  let t28 = w(t27, 128, 114) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 125) in
  let t32 = w(t31, 132, 125) in
  t32;

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 105) in
  let t31 = w(t30, 131, 110) in
  let t32 = w(t31, 132, 118) in
  let t33 = w(t32, 133, 97) in
  let t34 = w(t33, 134, 108) in
  let t35 = w(t34, 135, 105) in
  let t36 = w(t35, 136, 100) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 125) in
  let t39 = w(t38, 139, 125) in
  t39;

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 49) in
  let t30 = w(t29, 130, 125) in
  let t31 = w(t30, 131, 125) in
  t31;

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 105) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 114) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 125) in
  t21;

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 91) in
  let t10 = w(t9, 110, 93) in
  let t11 = w(t10, 111, 125) in
  t11;

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 123) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 100) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 121) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 115) in
  let t19 = w(t18, 119, 34) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 125) in
  t21;

fn load_c43(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 123) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 100) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 49) in
  let t16 = w(t15, 116, 125) in
  let t17 = w(t16, 117, 125) in
  t17;

fn load_c44(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 103) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 98) in
  let t6 = w(t5, 106, 97) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 93) in
  let t13 = w(t12, 113, 125) in
  t13;

fn load_c45(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 103) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 80) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 100) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 125) in
  t24;

fn load_c46(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 103) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 80) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 91) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 114) in
  let t21 = w(t20, 121, 117) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 93) in
  let t24 = w(t23, 124, 125) in
  t24;

fn load_c47(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 117) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 1) in
  let t15 = w(t14, 115, 98) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 93) in
  let t18 = w(t17, 118, 125) in
  t18;

fn main(s0:ints) -> ints =
  let l0 = load_c0(s0) in
  let r0 = run_case(l0, 0, 61, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 34, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 14, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 38, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 38, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 53, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 46, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 53, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 17, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 36, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 38, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 12, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 37, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 23, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 32, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 41, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 21, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 93, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 87, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 60, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 14, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 7, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 3, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 4, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 33, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 44, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 29, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 15, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 14, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 24, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 17, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 16, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 22, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 33, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 40, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 32, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 22, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 12, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 22, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 18, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 25, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 25, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 19, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
