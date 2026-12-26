// Pure-GS zero-libc validator for Remark .remarkrc.json config files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys (plugins, settings) with 2-bit duplicate mask,
// settings object allowlisted keys (bullet, emphasis, strong, listItemIndent,
// rule, fences, commonmark, pedantic) with 8-bit duplicate mask & enum/bool checks,
// trailing-comma rejection, and control-byte (< 0x20) rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=set_mask, 83=str_role, 84=lit_bad, 85=set_k
// Input: 100..299, stack: 310..326 (1=obj, 2=arr), str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn top_key_bit(tk:int) -> int = (tk == 1) ? 1 : (tk == 2) ? 2 : 0;
fn set_key_bit(sk:int) -> int =
  (sk == 1) ? 1 : (sk == 2) ? 2 : (sk == 3) ? 4 : (sk == 4) ? 8 :
  (sk == 5) ? 16 : (sk == 6) ? 32 : (sk == 7) ? 64 : (sk == 8) ? 128 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn top_key_kind(s:ints, n:int) -> int =
  (n == 7 && r(s,340)==112 && r(s,341)==108 && r(s,342)==117 && r(s,343)==103 && r(s,344)==105 && r(s,345)==110 && r(s,346)==115) ? 1 :
  (n == 8 && r(s,340)==115 && r(s,341)==101 && r(s,342)==116 && r(s,343)==116 && r(s,344)==105 && r(s,345)==110 && r(s,346)==103 && r(s,347)==115) ? 2 : 0;

fn set_key_kind(s:ints, n:int) -> int =
  (n == 6 && r(s,340)==98 && r(s,341)==117 && r(s,342)==108 && r(s,343)==108 && r(s,344)==101 && r(s,345)==116) ? 1 :
  (n == 8 && r(s,340)==101 && r(s,341)==109 && r(s,342)==112 && r(s,343)==104 && r(s,344)==97 && r(s,345)==115 && r(s,346)==105 && r(s,347)==115) ? 2 :
  (n == 6 && r(s,340)==115 && r(s,341)==116 && r(s,342)==114 && r(s,343)==111 && r(s,344)==110 && r(s,345)==103) ? 3 :
  (n == 14 && r(s,340)==108 && r(s,341)==105 && r(s,342)==115 && r(s,343)==116 && r(s,344)==73 && r(s,345)==116 && r(s,346)==101 && r(s,347)==109 && r(s,348)==73 && r(s,349)==110 && r(s,350)==100 && r(s,351)==101 && r(s,352)==110 && r(s,353)==116) ? 4 :
  (n == 4 && r(s,340)==114 && r(s,341)==117 && r(s,342)==108 && r(s,343)==101) ? 5 :
  (n == 6 && r(s,340)==102 && r(s,341)==101 && r(s,342)==110 && r(s,343)==99 && r(s,344)==101 && r(s,345)==115) ? 6 :
  (n == 10 && r(s,340)==99 && r(s,341)==111 && r(s,342)==109 && r(s,343)==109 && r(s,344)==111 && r(s,345)==110 && r(s,346)==109 && r(s,347)==97 && r(s,348)==114 && r(s,349)==107) ? 7 :
  (n == 8 && r(s,340)==112 && r(s,341)==101 && r(s,342)==100 && r(s,343)==97 && r(s,344)==110 && r(s,345)==116 && r(s,346)==105 && r(s,347)==99) ? 8 :
  0;

fn set_val_ok(s:ints, sk:int, n:int) -> int =
  (sk == 1) ? (((n == 1 && r(s,340)==45) || (n == 1 && r(s,340)==42) || (n == 1 && r(s,340)==43)) ? 1 : 0) :
  (sk == 2) ? (((n == 1 && r(s,340)==95) || (n == 1 && r(s,340)==42)) ? 1 : 0) :
  (sk == 3) ? (((n == 1 && r(s,340)==95) || (n == 1 && r(s,340)==42)) ? 1 : 0) :
  (sk == 4) ? (((n == 3 && r(s,340)==111 && r(s,341)==110 && r(s,342)==101) || (n == 3 && r(s,340)==116 && r(s,341)==97 && r(s,342)==98) || (n == 5 && r(s,340)==109 && r(s,341)==105 && r(s,342)==120 && r(s,343)==101 && r(s,344)==100) || (n == 1 && r(s,340)==49)) ? 1 : 0) :
  (sk == 5) ? (((n == 1 && r(s,340)==45) || (n == 1 && r(s,340)==42) || (n == 1 && r(s,340)==95)) ? 1 : 0) : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) ||
   (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn lit_is_valid(s:ints, n:int) -> int =
  (lit_is_bool(s, n) == 1 ||
   (n == 4 && r(s,390)==110 && r(s,391)==117 && r(s,392)==108 && r(s,393)==108)) ? 1 :
  let c0 = r(s, 390) in
  (n > 0 && ((c0 >= 48 && c0 <= 57) || c0 == 45)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let sk = r(s, 85) in
  let is_b = lit_is_bool(s, n) in
  let is_v = lit_is_valid(s, n) in
  let is_set_bool = (sec == 2 && d == 2 && (sk == 6 || sk == 7 || sk == 8)) ? 1 : 0 in
  let is_plug_bool = (sec == 1 && d == 3 && is_b == 1) ? 1 : 0 in
  let is_plug_nested = (sec == 1 && d >= 4) ? 1 : 0 in
  let ec = (is_v == 0) ? 1 :
           (is_set_bool == 1 && is_b == 0) ? 2 :
           (is_set_bool == 1) ? 0 :
           (is_plug_bool == 1) ? 0 :
           (is_plug_nested == 1) ? 0 : 2 in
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
  let old_sk = r(s, 85) in
  let tk = (role == 1) ? top_key_kind(s, n) : old_tk in
  let sk = (role == 2) ? set_key_kind(s, n) : old_sk in
  let mask = r(s, 80) in
  let smask = r(s, 82) in
  let kb = top_key_bit(tk) in
  let skb = set_key_bit(sk) in
  let dup_top = (role == 1 && tk != 0 && ((mask / kb) % 2) == 1) ? 1 : 0 in
  let dup_set = (role == 2 && sk != 0 && ((smask / skb) % 2) == 1) ? 1 : 0 in
  let enum_bad = (role == 3 && set_val_ok(s, old_sk, n) == 0) ? 1 : 0 in
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup_top == 1) ? 4 :
           (role == 2 && sk == 0) ? 3 :
           (dup_set == 1) ? 4 :
           (enum_bad == 1) ? 7 :
           ((role == 4 || role == 5) && n == 0) ? 7 :
           (role == 9) ? 2 : 0 in
  let nmask = (role == 1 && tk != 0 && dup_top == 0) ? (mask + kb) : mask in
  let nsmask = (role == 2 && sk != 0 && dup_set == 0) ? (smask + skb) : smask in
  let kc = r(s, 74) in
  let nkc = (role == 1 && ec == 0) ? (kc + 1) : kc in
  let old_sec = r(s, 81) in
  let nsec = (role == 1 && ec == 0) ? tk : old_sec in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (role == 1 || role == 2 || role == 5) ? 3 : (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 73, tk) in
  let s3 = w(s2, 85, sk) in
  let s4 = w(s3, 80, nmask) in
  let s5 = w(s4, 82, nsmask) in
  let s6 = w(s5, 74, nkc) in
  let s7 = w(s6, 81, nsec) in
  let s8 = w(s7, 78, nst) in
  let s9 = w(s8, 75, 0) in
  let s10 = w(s9, 76, 0) in
  w(s10, 77, 0);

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
  let is_root = (st == 0) ? 1 : 0 in
  let is_settings = (st == 4 && d == 1 && sec == 2) ? 1 : 0 in
  let is_plug_opt = ((st == 4 || st == 7) && d >= 3 && sec == 1) ? 1 : 0 in
  let ok = (is_root == 1 || is_settings == 1 || is_plug_opt == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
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
  let is_plug_arr = (st == 4 && d == 1 && sec == 1) ? 1 : 0 in
  let is_plug_tuple = (st == 7 && d == 2 && sec == 1) ? 1 : 0 in
  let is_plug_nested = ((st == 4 || st == 7) && d >= 4 && sec == 1) ? 1 : 0 in
  let ok = (is_plug_arr == 1 || is_plug_tuple == 1 || is_plug_nested == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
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
  let sk = r(s, 85) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let is_set_enum = (sec == 2 && d == 2 && st == 4 && sk >= 1 && sk <= 5) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d == 2 && sec == 2) ? 2 :
             (is_key == 1 && d >= 4 && sec == 1) ? 5 :
             (is_set_enum == 1) ? 3 :
             (sec == 1 && st == 7 && (d == 2 || d == 3)) ? 4 :
             (sec == 1 && d >= 4 && is_val == 1) ? 0 : 9 in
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
  let s15 = w(s14, 85, 0) in
  let s16 = iterate(step_char, len, s15) in
  let s17 = finish_lit(s16) in
  let e = r(s17, 71) in
  let d = r(s17, 72) in
  let st = r(s17, 78) in
  let in_s = r(s17, 75) in
  let kc = r(s17, 74) in
  let rc = (e != 0) ? e : (in_s != 0 || d != 0 || st != 9) ? 1 : (kc == 0) ? 3 : 0 in
  w(s17, 71, rc);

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
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 97) in
  let t17 = w(t16, 117, 114) in
  let t18 = w(t17, 118, 107) in
  let t19 = w(t18, 119, 45) in
  let t20 = w(t19, 120, 112) in
  let t21 = w(t20, 121, 114) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 116) in
  let t26 = w(t25, 126, 45) in
  let t27 = w(t26, 127, 108) in
  let t28 = w(t27, 128, 105) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 45) in
  let t32 = w(t31, 132, 114) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 99) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 109) in
  let t37 = w(t36, 137, 109) in
  let t38 = w(t37, 138, 101) in
  let t39 = w(t38, 139, 110) in
  let t40 = w(t39, 140, 100) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 100) in
  let t43 = w(t42, 143, 34) in
  let t44 = w(t43, 144, 93) in
  w(t44, 145, 125);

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
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 97) in
  let t17 = w(t16, 117, 114) in
  let t18 = w(t17, 118, 107) in
  let t19 = w(t18, 119, 45) in
  let t20 = w(t19, 120, 103) in
  let t21 = w(t20, 121, 102) in
  let t22 = w(t21, 122, 109) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 44) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 101) in
  let t28 = w(t27, 128, 109) in
  let t29 = w(t28, 129, 97) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 107) in
  let t32 = w(t31, 132, 45) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 111) in
  let t35 = w(t34, 135, 99) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 93) in
  w(t37, 138, 125);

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
  let t12 = w(t11, 112, 91) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 109) in
  let t17 = w(t16, 117, 97) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 107) in
  let t20 = w(t19, 120, 45) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 44) in
  let t26 = w(t25, 126, 123) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 116) in
  let t29 = w(t28, 129, 105) in
  let t30 = w(t29, 130, 103) in
  let t31 = w(t30, 131, 104) in
  let t32 = w(t31, 132, 116) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 58) in
  let t35 = w(t34, 135, 116) in
  let t36 = w(t35, 136, 114) in
  let t37 = w(t36, 137, 117) in
  let t38 = w(t37, 138, 101) in
  let t39 = w(t38, 139, 125) in
  let t40 = w(t39, 140, 93) in
  let t41 = w(t40, 141, 93) in
  w(t41, 142, 125);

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
  let t12 = w(t11, 112, 91) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 109) in
  let t17 = w(t16, 117, 97) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 107) in
  let t20 = w(t19, 120, 45) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 44) in
  let t26 = w(t25, 126, 102) in
  let t27 = w(t26, 127, 97) in
  let t28 = w(t27, 128, 108) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 93) in
  let t32 = w(t31, 132, 44) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 114) in
  let t35 = w(t34, 135, 101) in
  let t36 = w(t35, 136, 109) in
  let t37 = w(t36, 137, 97) in
  let t38 = w(t37, 138, 114) in
  let t39 = w(t38, 139, 107) in
  let t40 = w(t39, 140, 45) in
  let t41 = w(t40, 141, 103) in
  let t42 = w(t41, 142, 102) in
  let t43 = w(t42, 143, 109) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 93) in
  w(t45, 146, 125);

fn load_c4(s:ints) -> ints =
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
  w(t12, 113, 125);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 45) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  w(t25, 126, 125);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 42) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  w(t25, 126, 125);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 43) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  w(t25, 126, 125);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 112) in
  let t17 = w(t16, 117, 104) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 58) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 95) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 111) in
  let t33 = w(t32, 133, 110) in
  let t34 = w(t33, 134, 103) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 58) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 42) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 125) in
  w(t40, 141, 125);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 112) in
  let t17 = w(t16, 117, 104) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 58) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 42) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 111) in
  let t33 = w(t32, 133, 110) in
  let t34 = w(t33, 134, 103) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 58) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 95) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 125) in
  w(t40, 141, 125);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 73) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 73) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 110) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 125) in
  w(t35, 136, 125);

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 73) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 73) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 97) in
  let t33 = w(t32, 133, 98) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 125) in
  w(t35, 136, 125);

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 73) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 73) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 109) in
  let t32 = w(t31, 132, 105) in
  let t33 = w(t32, 133, 120) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 100) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 73) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 73) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 49) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 125) in
  w(t33, 134, 125);

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 45) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 125) in
  w(t23, 124, 125);

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 42) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 44) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 102) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 110) in
  let t28 = w(t27, 128, 99) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 115) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 58) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 114) in
  let t35 = w(t34, 135, 117) in
  let t36 = w(t35, 136, 101) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 95) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 44) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 111) in
  let t27 = w(t26, 127, 109) in
  let t28 = w(t27, 128, 109) in
  let t29 = w(t28, 129, 111) in
  let t30 = w(t29, 130, 110) in
  let t31 = w(t30, 131, 109) in
  let t32 = w(t31, 132, 97) in
  let t33 = w(t32, 133, 114) in
  let t34 = w(t33, 134, 107) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 58) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 114) in
  let t39 = w(t38, 139, 117) in
  let t40 = w(t39, 140, 101) in
  let t41 = w(t40, 141, 44) in
  let t42 = w(t41, 142, 34) in
  let t43 = w(t42, 143, 112) in
  let t44 = w(t43, 144, 101) in
  let t45 = w(t44, 145, 100) in
  let t46 = w(t45, 146, 97) in
  let t47 = w(t46, 147, 110) in
  let t48 = w(t47, 148, 116) in
  let t49 = w(t48, 149, 105) in
  let t50 = w(t49, 150, 99) in
  let t51 = w(t50, 151, 34) in
  let t52 = w(t51, 152, 58) in
  let t53 = w(t52, 153, 102) in
  let t54 = w(t53, 154, 97) in
  let t55 = w(t54, 155, 108) in
  let t56 = w(t55, 156, 115) in
  let t57 = w(t56, 157, 101) in
  let t58 = w(t57, 158, 125) in
  w(t58, 159, 125);

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 125) in
  w(t13, 114, 125);

fn load_c18(s:ints) -> ints =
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
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 97) in
  let t17 = w(t16, 117, 114) in
  let t18 = w(t17, 118, 107) in
  let t19 = w(t18, 119, 45) in
  let t20 = w(t19, 120, 103) in
  let t21 = w(t20, 121, 102) in
  let t22 = w(t21, 122, 109) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 93) in
  let t25 = w(t24, 125, 44) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 115) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 105) in
  let t32 = w(t31, 132, 110) in
  let t33 = w(t32, 133, 103) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 58) in
  let t37 = w(t36, 137, 123) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 98) in
  let t40 = w(t39, 140, 117) in
  let t41 = w(t40, 141, 108) in
  let t42 = w(t41, 142, 108) in
  let t43 = w(t42, 143, 101) in
  let t44 = w(t43, 144, 116) in
  let t45 = w(t44, 145, 34) in
  let t46 = w(t45, 146, 58) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 45) in
  let t49 = w(t48, 149, 34) in
  let t50 = w(t49, 150, 44) in
  let t51 = w(t50, 151, 34) in
  let t52 = w(t51, 152, 102) in
  let t53 = w(t52, 153, 101) in
  let t54 = w(t53, 154, 110) in
  let t55 = w(t54, 155, 99) in
  let t56 = w(t55, 156, 101) in
  let t57 = w(t56, 157, 115) in
  let t58 = w(t57, 158, 34) in
  let t59 = w(t58, 159, 58) in
  let t60 = w(t59, 160, 116) in
  let t61 = w(t60, 161, 114) in
  let t62 = w(t61, 162, 117) in
  let t63 = w(t62, 163, 101) in
  let t64 = w(t63, 164, 44) in
  let t65 = w(t64, 165, 34) in
  let t66 = w(t65, 166, 99) in
  let t67 = w(t66, 167, 111) in
  let t68 = w(t67, 168, 109) in
  let t69 = w(t68, 169, 109) in
  let t70 = w(t69, 170, 111) in
  let t71 = w(t70, 171, 110) in
  let t72 = w(t71, 172, 109) in
  let t73 = w(t72, 173, 97) in
  let t74 = w(t73, 174, 114) in
  let t75 = w(t74, 175, 107) in
  let t76 = w(t75, 176, 34) in
  let t77 = w(t76, 177, 58) in
  let t78 = w(t77, 178, 102) in
  let t79 = w(t78, 179, 97) in
  let t80 = w(t79, 180, 108) in
  let t81 = w(t80, 181, 115) in
  let t82 = w(t81, 182, 101) in
  let t83 = w(t82, 183, 125) in
  w(t83, 184, 125);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 32) in
  let t2 = w(t1, 102, 34) in
  let t3 = w(t2, 103, 112) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 117) in
  let t6 = w(t5, 106, 103) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 32) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 32) in
  let t14 = w(t13, 114, 91) in
  let t15 = w(t14, 115, 32) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 97) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 32) in
  let t20 = w(t19, 120, 93) in
  let t21 = w(t20, 121, 32) in
  let t22 = w(t21, 122, 44) in
  let t23 = w(t22, 123, 32) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 116) in
  let t29 = w(t28, 129, 105) in
  let t30 = w(t29, 130, 110) in
  let t31 = w(t30, 131, 103) in
  let t32 = w(t31, 132, 115) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 32) in
  let t35 = w(t34, 135, 58) in
  let t36 = w(t35, 136, 32) in
  let t37 = w(t36, 137, 123) in
  let t38 = w(t37, 138, 32) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 112) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 100) in
  let t43 = w(t42, 143, 97) in
  let t44 = w(t43, 144, 110) in
  let t45 = w(t44, 145, 116) in
  let t46 = w(t45, 146, 105) in
  let t47 = w(t46, 147, 99) in
  let t48 = w(t47, 148, 34) in
  let t49 = w(t48, 149, 32) in
  let t50 = w(t49, 150, 58) in
  let t51 = w(t50, 151, 32) in
  let t52 = w(t51, 152, 116) in
  let t53 = w(t52, 153, 114) in
  let t54 = w(t53, 154, 117) in
  let t55 = w(t54, 155, 101) in
  let t56 = w(t55, 156, 32) in
  let t57 = w(t56, 157, 44) in
  let t58 = w(t57, 158, 32) in
  let t59 = w(t58, 159, 34) in
  let t60 = w(t59, 160, 108) in
  let t61 = w(t60, 161, 105) in
  let t62 = w(t61, 162, 115) in
  let t63 = w(t62, 163, 116) in
  let t64 = w(t63, 164, 73) in
  let t65 = w(t64, 165, 116) in
  let t66 = w(t65, 166, 101) in
  let t67 = w(t66, 167, 109) in
  let t68 = w(t67, 168, 73) in
  let t69 = w(t68, 169, 110) in
  let t70 = w(t69, 170, 100) in
  let t71 = w(t70, 171, 101) in
  let t72 = w(t71, 172, 110) in
  let t73 = w(t72, 173, 116) in
  let t74 = w(t73, 174, 34) in
  let t75 = w(t74, 175, 32) in
  let t76 = w(t75, 176, 58) in
  let t77 = w(t76, 177, 32) in
  let t78 = w(t77, 178, 34) in
  let t79 = w(t78, 179, 111) in
  let t80 = w(t79, 180, 110) in
  let t81 = w(t80, 181, 101) in
  let t82 = w(t81, 182, 34) in
  let t83 = w(t82, 183, 32) in
  let t84 = w(t83, 184, 125) in
  let t85 = w(t84, 185, 32) in
  w(t85, 186, 125);

fn load_c20(s:ints) -> ints =
  s;

fn load_c21(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  w(t0, 101, 125);

fn load_c22(s:ints) -> ints =
  let t0 = w(s, 100, 91) in
  w(t0, 101, 93);

fn load_c23(s:ints) -> ints =
  let t0 = w(s, 100, 34) in
  let t1 = w(t0, 101, 104) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 111) in
  w(t5, 106, 34);

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 49) in
  let t1 = w(t0, 101, 50) in
  w(t1, 102, 51);

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 100, 116) in
  let t1 = w(t0, 101, 114) in
  let t2 = w(t1, 102, 117) in
  w(t2, 103, 101);

fn load_c26(s:ints) -> ints =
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
  w(t14, 115, 125);

fn load_c27(s:ints) -> ints =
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
  w(t31, 132, 125);

fn load_c28(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 125) in
  let t14 = w(t13, 114, 44) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 116) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 110) in
  let t22 = w(t21, 122, 103) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 58) in
  let t26 = w(t25, 126, 123) in
  let t27 = w(t26, 127, 125) in
  w(t27, 128, 125);

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 45) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 44) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 98) in
  let t28 = w(t27, 128, 117) in
  let t29 = w(t28, 129, 108) in
  let t30 = w(t29, 130, 108) in
  let t31 = w(t30, 131, 101) in
  let t32 = w(t31, 132, 116) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 58) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 42) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 125) in
  w(t38, 139, 125);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 102) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 99) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 44) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 102) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 110) in
  let t31 = w(t30, 131, 99) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 115) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 58) in
  let t36 = w(t35, 136, 102) in
  let t37 = w(t36, 137, 97) in
  let t38 = w(t37, 138, 108) in
  let t39 = w(t38, 139, 115) in
  let t40 = w(t39, 140, 101) in
  let t41 = w(t40, 141, 125) in
  w(t41, 142, 125);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 97) in
  let t16 = w(t15, 116, 100) in
  let t17 = w(t16, 117, 75) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 121) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 125) in
  w(t26, 127, 125);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 120) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  w(t25, 126, 125);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 125) in
  w(t24, 125, 125);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 109) in
  let t16 = w(t15, 116, 112) in
  let t17 = w(t16, 117, 104) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 58) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 126) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 125) in
  w(t27, 128, 125);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 116) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 103) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 43) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  w(t25, 126, 125);

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 73) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 73) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 100) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 119) in
  let t33 = w(t32, 133, 111) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 125) in
  w(t35, 136, 125);

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 43) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 125) in
  w(t23, 124, 125);

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 102) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 99) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 121) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 125) in
  w(t27, 128, 125);

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 109) in
  let t17 = w(t16, 117, 109) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 109) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 107) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 58) in
  let t26 = w(t25, 126, 49) in
  let t27 = w(t26, 127, 125) in
  w(t27, 128, 125);

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 112) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 100) in
  let t17 = w(t16, 117, 97) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 58) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 117) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 108) in
  let t28 = w(t27, 128, 125) in
  w(t28, 129, 125);

fn load_c41(s:ints) -> ints =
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
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 101) in
  let t14 = w(t13, 114, 109) in
  let t15 = w(t14, 115, 97) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 107) in
  let t18 = w(t17, 118, 45) in
  let t19 = w(t18, 119, 103) in
  let t20 = w(t19, 120, 102) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 34) in
  w(t22, 123, 125);

fn load_c42(s:ints) -> ints =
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
  w(t14, 115, 125);

fn load_c43(s:ints) -> ints =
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
  w(t15, 116, 125);

fn load_c44(s:ints) -> ints =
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
  let t12 = w(t11, 112, 91) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 44) in
  let t16 = w(t15, 116, 123) in
  let t17 = w(t16, 117, 125) in
  let t18 = w(t17, 118, 93) in
  let t19 = w(t18, 119, 93) in
  w(t19, 120, 125);

fn load_c45(s:ints) -> ints =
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
  w(t16, 117, 125);

fn load_c46(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 103) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 123) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 116) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 58) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 45) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  let t26 = w(t25, 126, 44) in
  w(t26, 127, 125);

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
  let t13 = w(t12, 113, 98) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 100) in
  let t16 = w(t15, 116, 1) in
  let t17 = w(t16, 117, 118) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 93) in
  w(t21, 122, 125);

fn main(s0:ints) -> ints =
  let l0 = load_c0(s0) in
  let r0 = run_case(l0, 0, 46, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 39, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 43, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 47, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 14, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 27, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 27, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 27, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 42, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 42, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 37, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 37, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 39, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 35, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 25, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 39, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 60, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 15, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 85, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 87, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 7, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 3, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 4, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 16, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 33, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 29, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 40, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 43, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 28, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 27, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 26, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 29, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 27, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 37, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 25, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 29, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 29, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 30, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 24, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 16, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 17, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 21, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 18, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 28, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 23, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
