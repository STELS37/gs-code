// Pure-GS zero-libc validator for Istanbul/nyc .nycrc.json coverage config files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys (all, check-coverage, branches, lines, functions, statements,
// include, exclude, reporter, report-dir, temp-dir, extension, watermarks),
// 13-bit duplicate top-level key mask, thresholds 0..100, booleans, non-empty strings/arrays,
// watermarks object with metric arrays (0..100), trailing-comma & control-byte rejection.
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
  (tk == 5) ? 16 : (tk == 6) ? 32 : (tk == 7) ? 64 : (tk == 8) ? 128 :
  (tk == 9) ? 256 : (tk == 10) ? 512 : (tk == 11) ? 1024 : (tk == 12) ? 2048 :
  (tk == 13) ? 4096 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn top_key_kind(s:ints, n:int) -> int =
  (n == 3 && r(s,340)==97 && r(s,341)==108 && r(s,342)==108) ? 1 :
  (n == 14 && r(s,340)==99 && r(s,341)==104 && r(s,342)==101 && r(s,343)==99 && r(s,344)==107 && r(s,345)==45 && r(s,346)==99 && r(s,347)==111 && r(s,348)==118 && r(s,349)==101 && r(s,350)==114 && r(s,351)==97 && r(s,352)==103 && r(s,353)==101) ? 2 :
  (n == 8 && r(s,340)==98 && r(s,341)==114 && r(s,342)==97 && r(s,343)==110 && r(s,344)==99 && r(s,345)==104 && r(s,346)==101 && r(s,347)==115) ? 3 :
  (n == 5 && r(s,340)==108 && r(s,341)==105 && r(s,342)==110 && r(s,343)==101 && r(s,344)==115) ? 4 :
  (n == 9 && r(s,340)==102 && r(s,341)==117 && r(s,342)==110 && r(s,343)==99 && r(s,344)==116 && r(s,345)==105 && r(s,346)==111 && r(s,347)==110 && r(s,348)==115) ? 5 :
  (n == 10 && r(s,340)==115 && r(s,341)==116 && r(s,342)==97 && r(s,343)==116 && r(s,344)==101 && r(s,345)==109 && r(s,346)==101 && r(s,347)==110 && r(s,348)==116 && r(s,349)==115) ? 6 :
  (n == 7 && r(s,340)==105 && r(s,341)==110 && r(s,342)==99 && r(s,343)==108 && r(s,344)==117 && r(s,345)==100 && r(s,346)==101) ? 7 :
  (n == 7 && r(s,340)==101 && r(s,341)==120 && r(s,342)==99 && r(s,343)==108 && r(s,344)==117 && r(s,345)==100 && r(s,346)==101) ? 8 :
  (n == 8 && r(s,340)==114 && r(s,341)==101 && r(s,342)==112 && r(s,343)==111 && r(s,344)==114 && r(s,345)==116 && r(s,346)==101 && r(s,347)==114) ? 9 :
  (n == 10 && r(s,340)==114 && r(s,341)==101 && r(s,342)==112 && r(s,343)==111 && r(s,344)==114 && r(s,345)==116 && r(s,346)==45 && r(s,347)==100 && r(s,348)==105 && r(s,349)==114) ? 10 :
  (n == 8 && r(s,340)==116 && r(s,341)==101 && r(s,342)==109 && r(s,343)==112 && r(s,344)==45 && r(s,345)==100 && r(s,346)==105 && r(s,347)==114) ? 11 :
  (n == 9 && r(s,340)==101 && r(s,341)==120 && r(s,342)==116 && r(s,343)==101 && r(s,344)==110 && r(s,345)==115 && r(s,346)==105 && r(s,347)==111 && r(s,348)==110) ? 12 :
  (n == 10 && r(s,340)==119 && r(s,341)==97 && r(s,342)==116 && r(s,343)==101 && r(s,344)==114 && r(s,345)==109 && r(s,346)==97 && r(s,347)==114 && r(s,348)==107 && r(s,349)==115) ? 13 : 0;

fn is_wm_key(s:ints, n:int) -> int =
  ((n == 8 && r(s,340)==98 && r(s,341)==114 && r(s,342)==97 && r(s,343)==110 && r(s,344)==99 && r(s,345)==104 && r(s,346)==101 && r(s,347)==115) ||
   (n == 5 && r(s,340)==108 && r(s,341)==105 && r(s,342)==110 && r(s,343)==101 && r(s,344)==115) ||
   (n == 9 && r(s,340)==102 && r(s,341)==117 && r(s,342)==110 && r(s,343)==99 && r(s,344)==116 && r(s,345)==105 && r(s,346)==111 && r(s,347)==110 && r(s,348)==115) ||
   (n == 10 && r(s,340)==115 && r(s,341)==116 && r(s,342)==97 && r(s,343)==116 && r(s,344)==101 && r(s,345)==109 && r(s,346)==101 && r(s,347)==110 && r(s,348)==116 && r(s,349)==115)) ? 1 : 0;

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
  let lv = r(s, 82) in
  let lbad = r(s, 84) in
  let is_b = lit_is_bool(s, n) in
  let is_v = lit_is_valid(s, n) in
  let pct_ok = (lbad == 0 && n > 0 && n <= 3 && lv >= 0 && lv <= 100) ? 1 : 0 in
  let is_bool_key = (sec == 1 || sec == 2) ? 1 : 0 in
  let is_pct_key = (sec == 3 || sec == 4 || sec == 5 || sec == 6) ? 1 : 0 in
  let ec = (is_v == 0) ? 1 :
           (d == 1 && is_bool_key == 1 && is_b == 0) ? 2 :
           (d == 1 && is_pct_key == 1 && pct_ok == 0) ? 2 :
           (d == 1 && is_bool_key == 0 && is_pct_key == 0) ? 2 :
           (d == 2) ? 2 :
           (d == 3 && sec == 13 && pct_ok == 0) ? 2 :
           (d == 3 && sec != 13) ? 2 : 0 in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 78, nst) in
  let s3 = w(s2, 79, 0) in
  let s4 = w(s3, 82, 0) in
  w(s4, 84, 0);

// str_role: 1=top_key, 2=wm_key, 3=top_str_nonempty, 4=arr_str_nonempty, 9=disallowed
fn finish_str(s:ints) -> ints =
  let role = r(s, 83) in
  let n = r(s, 77) in
  let d = r(s, 72) in
  let old_tk = r(s, 73) in
  let tk = (role == 1) ? top_key_kind(s, n) : old_tk in
  let mask = r(s, 80) in
  let kb = key_bit(tk) in
  let dup = (role == 1 && tk != 0 && ((mask / kb) % 2) == 1) ? 1 : 0 in
  let wmk = is_wm_key(s, n) in
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup == 1) ? 4 :
           (role == 2 && wmk == 0) ? 8 :
           (role == 3 && n == 0) ? 7 :
           (role == 4 && n == 0) ? 7 :
           (role == 9) ? 2 : 0 in
  let nmask = (role == 1 && tk != 0 && dup == 0) ? (mask + kb) : mask in
  let kc = r(s, 74) in
  let nkc = (role == 1 && ec == 0) ? (kc + 1) : kc in
  let old_sec = r(s, 81) in
  let nsec = (role == 1 && ec == 0) ? tk : old_sec in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (role == 1 || role == 2) ? 3 : (top_t == 1) ? 5 : 6 in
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
  let is_root = (st == 0) ? 1 : 0 in
  let is_wm = (st == 4 && d == 1 && sec == 13) ? 1 : 0 in
  let ok = (is_root == 1 || is_wm == 1) ? 1 : 0 in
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
  let is_str_arr = (st == 4 && d == 1 && (sec == 7 || sec == 8 || sec == 9 || sec == 12)) ? 1 : 0 in
  let is_wm_arr = (st == 4 && d == 2 && sec == 13) ? 1 : 0 in
  let ok = (is_str_arr == 1 || is_wm_arr == 1) ? 1 : 0 in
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
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let is_top_str = (sec == 9 || sec == 10 || sec == 11) ? 1 : 0 in
  let is_arr_str = (sec == 7 || sec == 8 || sec == 9 || sec == 12) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d == 2 && sec == 13) ? 2 :
             (st == 4 && d == 1 && is_top_str == 1) ? 3 :
             (st == 7 && d == 2 && is_arr_str == 1) ? 4 : 9 in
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
  let lv = r(s, 82) in
  let lbad = r(s, 84) in
  let start_ok = (st == 4 || st == 7) ? 1 : 0 in
  let cont = (st == 8) ? 1 : 0 in
  let nll = (cont == 1) ? ll : 0 in
  let prev_lv = (cont == 1) ? lv : 0 in
  let prev_bad = (cont == 1) ? lbad : 0 in
  let dig = is_dig(c) in
  let nbad = (dig == 1 && prev_bad == 0 && prev_lv <= 100) ? 0 : 1 in
  let nlv = (dig == 1 && prev_bad == 0 && prev_lv <= 100) ? (prev_lv * 10 + (c - 48)) : prev_lv in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (cont == 0 && start_ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (nll < 19) ? w(s1, 390 + nll, c) : s1 in
  let s3 = w(s2, 79, nll + 1) in
  let s4 = w(s3, 82, nlv) in
  let s5 = w(s4, 84, nbad) in
  w(s5, 78, 8);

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
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 117) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 125) in
  t11;

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 104) in
  let t4 = w(t3, 104, 101) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 107) in
  let t7 = w(t6, 107, 45) in
  let t8 = w(t7, 108, 99) in
  let t9 = w(t8, 109, 111) in
  let t10 = w(t9, 110, 118) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 103) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 116) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 117) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 125) in
  t22;

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 98) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 99) in
  let t7 = w(t6, 107, 104) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 48) in
  let t13 = w(t12, 113, 125) in
  t13;

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 98) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 99) in
  let t7 = w(t6, 107, 104) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 56) in
  let t13 = w(t12, 113, 48) in
  let t14 = w(t13, 114, 125) in
  t14;

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 108) in
  let t3 = w(t2, 103, 105) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 49) in
  let t10 = w(t9, 110, 48) in
  let t11 = w(t10, 111, 48) in
  let t12 = w(t11, 112, 125) in
  t12;

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 102) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 111) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 115) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 57) in
  let t14 = w(t13, 114, 48) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 116) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 56) in
  let t15 = w(t14, 115, 53) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 115) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 99) in
  let t16 = w(t15, 116, 47) in
  let t17 = w(t16, 117, 42) in
  let t18 = w(t17, 118, 42) in
  let t19 = w(t18, 119, 47) in
  let t20 = w(t19, 120, 42) in
  let t21 = w(t20, 121, 46) in
  let t22 = w(t21, 122, 106) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 93) in
  let t26 = w(t25, 126, 125) in
  t26;

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 93) in
  let t13 = w(t12, 113, 125) in
  t13;

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 47) in
  let t18 = w(t17, 118, 42) in
  let t19 = w(t18, 119, 42) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 42) in
  let t24 = w(t23, 124, 42) in
  let t25 = w(t24, 125, 47) in
  let t26 = w(t25, 126, 42) in
  let t27 = w(t26, 127, 46) in
  let t28 = w(t27, 128, 115) in
  let t29 = w(t28, 129, 112) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 99) in
  let t32 = w(t31, 132, 46) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 93) in
  let t37 = w(t36, 137, 125) in
  t37;

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 108) in
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 118) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 125) in
  t18;

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 91) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 120) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 108) in
  let t22 = w(t21, 122, 99) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 118) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 44) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 104) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 109) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 93) in
  let t34 = w(t33, 134, 125) in
  t34;

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 45) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 105) in
  let t11 = w(t10, 111, 114) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 99) in
  let t16 = w(t15, 116, 111) in
  let t17 = w(t16, 117, 118) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 97) in
  let t21 = w(t20, 121, 103) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 125) in
  t24;

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 45) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 46) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 121) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 95) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 117) in
  let t20 = w(t19, 120, 116) in
  let t21 = w(t20, 121, 112) in
  let t22 = w(t21, 122, 117) in
  let t23 = w(t22, 123, 116) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 125) in
  t25;

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 115) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 111) in
  let t10 = w(t9, 110, 110) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 91) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 46) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 46) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 120) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 93) in
  let t27 = w(t26, 127, 125) in
  t27;

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 119) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 107) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 105) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 115) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 58) in
  let t23 = w(t22, 123, 91) in
  let t24 = w(t23, 124, 56) in
  let t25 = w(t24, 125, 48) in
  let t26 = w(t25, 126, 44) in
  let t27 = w(t26, 127, 57) in
  let t28 = w(t27, 128, 53) in
  let t29 = w(t28, 129, 93) in
  let t30 = w(t29, 130, 125) in
  let t31 = w(t30, 131, 125) in
  t31;

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 119) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 107) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 98) in
  let t17 = w(t16, 117, 114) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 104) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 58) in
  let t26 = w(t25, 126, 91) in
  let t27 = w(t26, 127, 53) in
  let t28 = w(t27, 128, 48) in
  let t29 = w(t28, 129, 44) in
  let t30 = w(t29, 130, 56) in
  let t31 = w(t30, 131, 48) in
  let t32 = w(t31, 132, 93) in
  let t33 = w(t32, 133, 44) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 102) in
  let t36 = w(t35, 136, 117) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 99) in
  let t39 = w(t38, 139, 116) in
  let t40 = w(t39, 140, 105) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 110) in
  let t43 = w(t42, 143, 115) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 58) in
  let t46 = w(t45, 146, 91) in
  let t47 = w(t46, 147, 55) in
  let t48 = w(t47, 148, 48) in
  let t49 = w(t48, 149, 44) in
  let t50 = w(t49, 150, 57) in
  let t51 = w(t50, 151, 48) in
  let t52 = w(t51, 152, 93) in
  let t53 = w(t52, 153, 44) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 115) in
  let t56 = w(t55, 156, 116) in
  let t57 = w(t56, 157, 97) in
  let t58 = w(t57, 158, 116) in
  let t59 = w(t58, 159, 101) in
  let t60 = w(t59, 160, 109) in
  let t61 = w(t60, 161, 101) in
  let t62 = w(t61, 162, 110) in
  let t63 = w(t62, 163, 116) in
  let t64 = w(t63, 164, 115) in
  let t65 = w(t64, 165, 34) in
  let t66 = w(t65, 166, 58) in
  let t67 = w(t66, 167, 91) in
  let t68 = w(t67, 168, 54) in
  let t69 = w(t68, 169, 48) in
  let t70 = w(t69, 170, 44) in
  let t71 = w(t70, 171, 56) in
  let t72 = w(t71, 172, 53) in
  let t73 = w(t72, 173, 93) in
  let t74 = w(t73, 174, 125) in
  let t75 = w(t74, 175, 125) in
  t75;

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 119) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 107) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 125) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 117) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 44) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 99) in
  let t14 = w(t13, 114, 104) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 107) in
  let t18 = w(t17, 118, 45) in
  let t19 = w(t18, 119, 99) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 118) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 97) in
  let t25 = w(t24, 125, 103) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 117) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 44) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 108) in
  let t36 = w(t35, 136, 105) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 101) in
  let t39 = w(t38, 139, 115) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 58) in
  let t42 = w(t41, 142, 56) in
  let t43 = w(t42, 143, 48) in
  let t44 = w(t43, 144, 44) in
  let t45 = w(t44, 145, 34) in
  let t46 = w(t45, 146, 114) in
  let t47 = w(t46, 147, 101) in
  let t48 = w(t47, 148, 112) in
  let t49 = w(t48, 149, 111) in
  let t50 = w(t49, 150, 114) in
  let t51 = w(t50, 151, 116) in
  let t52 = w(t51, 152, 101) in
  let t53 = w(t52, 153, 114) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 58) in
  let t56 = w(t55, 156, 91) in
  let t57 = w(t56, 157, 34) in
  let t58 = w(t57, 158, 116) in
  let t59 = w(t58, 159, 101) in
  let t60 = w(t59, 160, 120) in
  let t61 = w(t60, 161, 116) in
  let t62 = w(t61, 162, 34) in
  let t63 = w(t62, 163, 44) in
  let t64 = w(t63, 164, 34) in
  let t65 = w(t64, 165, 108) in
  let t66 = w(t65, 166, 99) in
  let t67 = w(t66, 167, 111) in
  let t68 = w(t67, 168, 118) in
  let t69 = w(t68, 169, 34) in
  let t70 = w(t69, 170, 93) in
  let t71 = w(t70, 171, 125) in
  t71;

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 32) in
  let t1 = w(t0, 101, 123) in
  let t2 = w(t1, 102, 32) in
  let t3 = w(t2, 103, 34) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 114) in
  let t6 = w(t5, 106, 97) in
  let t7 = w(t6, 107, 110) in
  let t8 = w(t7, 108, 99) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 32) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 32) in
  let t16 = w(t15, 116, 55) in
  let t17 = w(t16, 117, 53) in
  let t18 = w(t17, 118, 32) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 32) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 101) in
  let t24 = w(t23, 124, 112) in
  let t25 = w(t24, 125, 111) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 116) in
  let t28 = w(t27, 128, 45) in
  let t29 = w(t28, 129, 100) in
  let t30 = w(t29, 130, 105) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 32) in
  let t34 = w(t33, 134, 58) in
  let t35 = w(t34, 135, 32) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 99) in
  let t38 = w(t37, 138, 111) in
  let t39 = w(t38, 139, 118) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 32) in
  let t42 = w(t41, 142, 44) in
  let t43 = w(t42, 143, 32) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 120) in
  let t47 = w(t46, 147, 99) in
  let t48 = w(t47, 148, 108) in
  let t49 = w(t48, 149, 117) in
  let t50 = w(t49, 150, 100) in
  let t51 = w(t50, 151, 101) in
  let t52 = w(t51, 152, 34) in
  let t53 = w(t52, 153, 32) in
  let t54 = w(t53, 154, 58) in
  let t55 = w(t54, 155, 32) in
  let t56 = w(t55, 156, 91) in
  let t57 = w(t56, 157, 32) in
  let t58 = w(t57, 158, 34) in
  let t59 = w(t58, 159, 100) in
  let t60 = w(t59, 160, 105) in
  let t61 = w(t60, 161, 115) in
  let t62 = w(t61, 162, 116) in
  let t63 = w(t62, 163, 34) in
  let t64 = w(t63, 164, 32) in
  let t65 = w(t64, 165, 93) in
  let t66 = w(t65, 166, 32) in
  let t67 = w(t66, 167, 125) in
  let t68 = w(t67, 168, 32) in
  t68;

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
  let t2 = w(t1, 102, 108) in
  let t3 = w(t2, 103, 99) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 118) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 93) in
  t7;

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 34) in
  let t1 = w(t0, 101, 110) in
  let t2 = w(t1, 102, 121) in
  let t3 = w(t2, 103, 99) in
  let t4 = w(t3, 104, 34) in
  t4;

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 100, 56) in
  let t1 = w(t0, 101, 48) in
  t1;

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
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 117) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 44) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 108) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 102) in
  let t19 = w(t18, 119, 97) in
  let t20 = w(t19, 120, 108) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 125) in
  t23;

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 108) in
  let t3 = w(t2, 103, 105) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 56) in
  let t10 = w(t9, 110, 48) in
  let t11 = w(t10, 111, 44) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 108) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 57) in
  let t21 = w(t20, 121, 48) in
  let t22 = w(t21, 122, 125) in
  t22;

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 120) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 44) in
  let t19 = w(t18, 119, 34) in
  let t20 = w(t19, 120, 114) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 112) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 114) in
  let t25 = w(t24, 125, 116) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 114) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 104) in
  let t32 = w(t31, 132, 116) in
  let t33 = w(t32, 133, 109) in
  let t34 = w(t33, 134, 108) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 125) in
  t36;

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 108) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 121) in
  let t9 = w(t8, 109, 101) in
  let t10 = w(t9, 110, 115) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 125) in
  t12;

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 104) in
  let t4 = w(t3, 104, 101) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 107) in
  let t7 = w(t6, 107, 45) in
  let t8 = w(t7, 108, 99) in
  let t9 = w(t8, 109, 111) in
  let t10 = w(t9, 110, 118) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 103) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 49) in
  let t19 = w(t18, 119, 125) in
  t19;

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 98) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 99) in
  let t7 = w(t6, 107, 104) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 115) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 48) in
  let t14 = w(t13, 114, 49) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 108) in
  let t3 = w(t2, 103, 105) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 45) in
  let t10 = w(t9, 110, 49) in
  let t11 = w(t10, 111, 125) in
  t11;

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 102) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 111) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 115) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 57) in
  let t15 = w(t14, 115, 48) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 125) in
  t17;

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 116) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 117) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 125) in
  t18;

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 115) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 50) in
  let t14 = w(t13, 114, 51) in
  let t15 = w(t14, 115, 93) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 105) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 93) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 99) in
  let t5 = w(t4, 105, 108) in
  let t6 = w(t5, 106, 117) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 44) in
  let t19 = w(t18, 119, 93) in
  let t20 = w(t19, 120, 125) in
  t20;

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 50) in
  let t14 = w(t13, 114, 51) in
  let t15 = w(t14, 115, 125) in
  t15;

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 125) in
  t14;

fn load_c43(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 112) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 116) in
  let t8 = w(t7, 108, 45) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 105) in
  let t11 = w(t10, 111, 114) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c44(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 45) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 117) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 125) in
  t16;

fn load_c45(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 115) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 111) in
  let t10 = w(t9, 110, 110) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 91) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 93) in
  let t17 = w(t16, 117, 125) in
  t17;

fn load_c46(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 119) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 107) in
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
  let t25 = w(t24, 125, 91) in
  let t26 = w(t25, 126, 53) in
  let t27 = w(t26, 127, 48) in
  let t28 = w(t27, 128, 44) in
  let t29 = w(t28, 129, 56) in
  let t30 = w(t29, 130, 48) in
  let t31 = w(t30, 131, 93) in
  let t32 = w(t31, 132, 125) in
  let t33 = w(t32, 133, 125) in
  t33;

fn load_c47(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 119) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 109) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 107) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 123) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 105) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 115) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 58) in
  let t23 = w(t22, 123, 91) in
  let t24 = w(t23, 124, 49) in
  let t25 = w(t24, 125, 48) in
  let t26 = w(t25, 126, 49) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 56) in
  let t29 = w(t28, 129, 48) in
  let t30 = w(t29, 130, 93) in
  let t31 = w(t30, 131, 125) in
  let t32 = w(t31, 132, 125) in
  t32;

fn main(s0:ints) -> ints =
  let l0 = load_c0(s0) in
  let r0 = run_case(l0, 0, 12, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 23, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 14, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 15, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 13, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 16, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 17, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 27, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 14, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 38, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 19, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 35, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 25, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 26, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 28, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 32, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 76, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 17, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 72, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 69, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 8, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 5, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 2, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 4, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 24, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 23, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 37, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 13, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 20, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 16, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 12, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 18, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 19, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 17, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 17, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 16, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 21, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 16, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 15, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 17, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 17, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 18, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 34, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 33, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
