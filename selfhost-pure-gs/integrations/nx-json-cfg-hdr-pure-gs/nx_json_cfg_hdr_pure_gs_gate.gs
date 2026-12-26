// Pure-GS zero-libc validator for Nx monorepo nx.json configuration files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys ($schema, npmScope, defaultBase, namedInputs, targetDefaults, tasksRunnerOptions, parallel),
// duplicate top-level key 7-bit mask, non-empty strings for $schema/npmScope/defaultBase,
// JSON objects for namedInputs/targetDefaults/tasksRunnerOptions, integer 1..64 for parallel,
// trailing-comma rejection, and control-byte rejection.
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
  (n == 8 && r(s,340)==110 && r(s,341)==112 && r(s,342)==109 && r(s,343)==83 && r(s,344)==99 && r(s,345)==111 && r(s,346)==112 && r(s,347)==101) ? 2 :
  (n == 11 && r(s,340)==100 && r(s,341)==101 && r(s,342)==102 && r(s,343)==97 && r(s,344)==117 && r(s,345)==108 && r(s,346)==116 && r(s,347)==66 && r(s,348)==97 && r(s,349)==115 && r(s,350)==101) ? 3 :
  (n == 11 && r(s,340)==110 && r(s,341)==97 && r(s,342)==109 && r(s,343)==101 && r(s,344)==100 && r(s,345)==73 && r(s,346)==110 && r(s,347)==112 && r(s,348)==117 && r(s,349)==116 && r(s,350)==115) ? 4 :
  (n == 14 && r(s,340)==116 && r(s,341)==97 && r(s,342)==114 && r(s,343)==103 && r(s,344)==101 && r(s,345)==116 && r(s,346)==68 && r(s,347)==101 && r(s,348)==102 && r(s,349)==97 && r(s,350)==117 && r(s,351)==108 && r(s,352)==116 && r(s,353)==115) ? 5 :
  (n == 18 && r(s,340)==116 && r(s,341)==97 && r(s,342)==115 && r(s,343)==107 && r(s,344)==115 && r(s,345)==82 && r(s,346)==117 && r(s,347)==110 && r(s,348)==110 && r(s,349)==101 && r(s,350)==114 && r(s,351)==79 && r(s,352)==112 && r(s,353)==116 && r(s,354)==105 && r(s,355)==111 && r(s,356)==110 && r(s,357)==115) ? 6 :
  (n == 8 && r(s,340)==112 && r(s,341)==97 && r(s,342)==114 && r(s,343)==97 && r(s,344)==108 && r(s,345)==108 && r(s,346)==101 && r(s,347)==108) ? 7 : 0;

fn lit_is_bool_or_null(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) ||
   (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101) ||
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
  let lv = r(s, 82) in
  let lbad = r(s, 84) in
  let is_v = lit_is_valid(s, n) in
  let par_ok = (lbad == 0 && n > 0 && n <= 3 && lv >= 1 && lv <= 64) ? 1 : 0 in
  let ec = (is_v == 0) ? 1 :
           (d == 1 && tk >= 1 && tk <= 6) ? 2 :
           (d == 1 && tk == 7 && par_ok == 0) ? 2 : 0 in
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
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup == 1) ? 4 :
           (role == 3 && n == 0) ? 7 :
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
  let tk = r(s, 73) in
  let is_root = (st == 0) ? 1 : 0 in
  let is_sec_obj = (st == 4 && d == 1 && (tk == 4 || tk == 5 || tk == 6)) ? 1 : 0 in
  let is_nested = ((st == 4 || st == 7) && d >= 2) ? 1 : 0 in
  let ok = (is_root == 1 || is_sec_obj == 1 || is_nested == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 310 + d, 1) in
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
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : (empty_root == 1) ? 3 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  w(s2, 78, nst);

fn on_open_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let is_nested = ((st == 4 || st == 7) && d >= 2) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (is_nested == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 310 + d, 2) in
  let s3 = w(s2, 72, d + 1) in
  w(s3, 78, 7);

fn on_close_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let ok = (d > 0 && top_t == 2 && (st == 6 || st == 7)) ? 1 : 0 in
  let nd = (ok == 1) ? (d - 1) : d in
  let p_t = (nd > 0) ? r(s, 310 + nd - 1) : 0 in
  let nst = (nd == 0) ? 9 : (p_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (ok == 0) ? 1 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  w(s2, 78, nst);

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
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d >= 2) ? 2 :
             (is_val == 1 && d == 1 && (tk == 1 || tk == 2 || tk == 3)) ? 3 :
             (is_val == 1 && d >= 2) ? 8 : 9 in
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
  let dig = is_dig(c) in
  let nbad = (dig == 1 && lbad == 0 && lv <= 1000) ? 0 : 1 in
  let nlv = (dig == 1 && lbad == 0 && lv <= 1000) ? (lv * 10 + (c - 48)) : lv in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (cont == 0 && start_ok == 0) ? 2 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = (ll < 19) ? w(s1, 390 + ll, c) : s1 in
  let s3 = w(s2, 79, ll + 1) in
  let s4 = w(s3, 82, nlv) in
  let s5 = w(s4, 84, nbad) in
  w(s5, 78, 8);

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

// c0: exp=1 (valid $schema)
fn load_c0(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 36) in
  let v3 = w(v2, 103, 115) in
  let v4 = w(v3, 104, 99) in
  let v5 = w(v4, 105, 104) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 109) in
  let v8 = w(v7, 108, 97) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 46) in
  let v13 = w(v12, 113, 47) in
  let v14 = w(v13, 114, 110) in
  let v15 = w(v14, 115, 111) in
  let v16 = w(v15, 116, 100) in
  let v17 = w(v16, 117, 101) in
  let v18 = w(v17, 118, 95) in
  let v19 = w(v18, 119, 109) in
  let v20 = w(v19, 120, 111) in
  let v21 = w(v20, 121, 100) in
  let v22 = w(v21, 122, 117) in
  let v23 = w(v22, 123, 108) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 115) in
  let v26 = w(v25, 126, 47) in
  let v27 = w(v26, 127, 110) in
  let v28 = w(v27, 128, 120) in
  let v29 = w(v28, 129, 47) in
  let v30 = w(v29, 130, 115) in
  let v31 = w(v30, 131, 99) in
  let v32 = w(v31, 132, 104) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 109) in
  let v35 = w(v34, 135, 97) in
  let v36 = w(v35, 136, 115) in
  let v37 = w(v36, 137, 47) in
  let v38 = w(v37, 138, 110) in
  let v39 = w(v38, 139, 120) in
  let v40 = w(v39, 140, 45) in
  let v41 = w(v40, 141, 115) in
  let v42 = w(v41, 142, 99) in
  let v43 = w(v42, 143, 104) in
  let v44 = w(v43, 144, 101) in
  let v45 = w(v44, 145, 109) in
  let v46 = w(v45, 146, 97) in
  let v47 = w(v46, 147, 46) in
  let v48 = w(v47, 148, 106) in
  let v49 = w(v48, 149, 115) in
  let v50 = w(v49, 150, 111) in
  let v51 = w(v50, 151, 110) in
  let v52 = w(v51, 152, 34) in
  let v53 = w(v52, 153, 125) in
  v53;

// c1: exp=1 (valid npmScope)
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 112) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 83) in
  let v6 = w(v5, 106, 99) in
  let v7 = w(v6, 107, 111) in
  let v8 = w(v7, 108, 112) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 97) in
  let v14 = w(v13, 114, 99) in
  let v15 = w(v14, 115, 109) in
  let v16 = w(v15, 116, 101) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 125) in
  v18;

// c2: exp=1 (valid defaultBase main)
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 109) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 105) in
  let v19 = w(v18, 119, 110) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 125) in
  v21;

// c3: exp=1 (valid defaultBase master)
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 109) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 116) in
  let v20 = w(v19, 120, 101) in
  let v21 = w(v20, 121, 114) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 125) in
  v23;

// c4: exp=1 (valid defaultBase origin/main)
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 111) in
  let v17 = w(v16, 117, 114) in
  let v18 = w(v17, 118, 105) in
  let v19 = w(v18, 119, 103) in
  let v20 = w(v19, 120, 105) in
  let v21 = w(v20, 121, 110) in
  let v22 = w(v21, 122, 47) in
  let v23 = w(v22, 123, 109) in
  let v24 = w(v23, 124, 97) in
  let v25 = w(v24, 125, 105) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 125) in
  v28;

// c5: exp=1 (valid namedInputs empty obj)
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 125) in
  let v17 = w(v16, 117, 125) in
  v17;

// c6: exp=1 (valid namedInputs with array)
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 100) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 102) in
  let v20 = w(v19, 120, 97) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 108) in
  let v23 = w(v22, 123, 116) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 58) in
  let v26 = w(v25, 126, 91) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 123) in
  let v29 = w(v28, 129, 112) in
  let v30 = w(v29, 130, 114) in
  let v31 = w(v30, 131, 111) in
  let v32 = w(v31, 132, 106) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 99) in
  let v35 = w(v34, 135, 116) in
  let v36 = w(v35, 136, 82) in
  let v37 = w(v36, 137, 111) in
  let v38 = w(v37, 138, 111) in
  let v39 = w(v38, 139, 116) in
  let v40 = w(v39, 140, 125) in
  let v41 = w(v40, 141, 47) in
  let v42 = w(v41, 142, 42) in
  let v43 = w(v42, 143, 42) in
  let v44 = w(v43, 144, 47) in
  let v45 = w(v44, 145, 42) in
  let v46 = w(v45, 146, 34) in
  let v47 = w(v46, 147, 93) in
  let v48 = w(v47, 148, 125) in
  let v49 = w(v48, 149, 125) in
  v49;

// c7: exp=1 (valid namedInputs production)
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 114) in
  let v19 = w(v18, 119, 111) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 99) in
  let v23 = w(v22, 123, 116) in
  let v24 = w(v23, 124, 105) in
  let v25 = w(v24, 125, 111) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 58) in
  let v29 = w(v28, 129, 91) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 100) in
  let v32 = w(v31, 132, 101) in
  let v33 = w(v32, 133, 102) in
  let v34 = w(v33, 134, 97) in
  let v35 = w(v34, 135, 117) in
  let v36 = w(v35, 136, 108) in
  let v37 = w(v36, 137, 116) in
  let v38 = w(v37, 138, 34) in
  let v39 = w(v38, 139, 44) in
  let v40 = w(v39, 140, 34) in
  let v41 = w(v40, 141, 33) in
  let v42 = w(v41, 142, 123) in
  let v43 = w(v42, 143, 112) in
  let v44 = w(v43, 144, 114) in
  let v45 = w(v44, 145, 111) in
  let v46 = w(v45, 146, 106) in
  let v47 = w(v46, 147, 101) in
  let v48 = w(v47, 148, 99) in
  let v49 = w(v48, 149, 116) in
  let v50 = w(v49, 150, 82) in
  let v51 = w(v50, 151, 111) in
  let v52 = w(v51, 152, 111) in
  let v53 = w(v52, 153, 116) in
  let v54 = w(v53, 154, 125) in
  let v55 = w(v54, 155, 47) in
  let v56 = w(v55, 156, 42) in
  let v57 = w(v56, 157, 42) in
  let v58 = w(v57, 158, 47) in
  let v59 = w(v58, 159, 42) in
  let v60 = w(v59, 160, 46) in
  let v61 = w(v60, 161, 115) in
  let v62 = w(v61, 162, 112) in
  let v63 = w(v62, 163, 101) in
  let v64 = w(v63, 164, 99) in
  let v65 = w(v64, 165, 46) in
  let v66 = w(v65, 166, 116) in
  let v67 = w(v66, 167, 115) in
  let v68 = w(v67, 168, 34) in
  let v69 = w(v68, 169, 93) in
  let v70 = w(v69, 170, 125) in
  let v71 = w(v70, 171, 125) in
  v71;

// c8: exp=1 (valid targetDefaults empty obj)
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 102) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 108) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 125) in
  let v20 = w(v19, 120, 125) in
  v20;

// c9: exp=1 (valid targetDefaults build)
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 102) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 108) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 98) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 105) in
  let v23 = w(v22, 123, 108) in
  let v24 = w(v23, 124, 100) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 123) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 99) in
  let v30 = w(v29, 130, 97) in
  let v31 = w(v30, 131, 99) in
  let v32 = w(v31, 132, 104) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 58) in
  let v36 = w(v35, 136, 116) in
  let v37 = w(v36, 137, 114) in
  let v38 = w(v37, 138, 117) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 44) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 100) in
  let v43 = w(v42, 143, 101) in
  let v44 = w(v43, 144, 112) in
  let v45 = w(v44, 145, 101) in
  let v46 = w(v45, 146, 110) in
  let v47 = w(v46, 147, 100) in
  let v48 = w(v47, 148, 115) in
  let v49 = w(v48, 149, 79) in
  let v50 = w(v49, 150, 110) in
  let v51 = w(v50, 151, 34) in
  let v52 = w(v51, 152, 58) in
  let v53 = w(v52, 153, 91) in
  let v54 = w(v53, 154, 34) in
  let v55 = w(v54, 155, 94) in
  let v56 = w(v55, 156, 98) in
  let v57 = w(v56, 157, 117) in
  let v58 = w(v57, 158, 105) in
  let v59 = w(v58, 159, 108) in
  let v60 = w(v59, 160, 100) in
  let v61 = w(v60, 161, 34) in
  let v62 = w(v61, 162, 93) in
  let v63 = w(v62, 163, 125) in
  let v64 = w(v63, 164, 125) in
  let v65 = w(v64, 165, 125) in
  v65;

// c10: exp=1 (valid targetDefaults test)
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 102) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 108) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 116) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 115) in
  let v23 = w(v22, 123, 116) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 58) in
  let v26 = w(v25, 126, 123) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 105) in
  let v29 = w(v28, 129, 110) in
  let v30 = w(v29, 130, 112) in
  let v31 = w(v30, 131, 117) in
  let v32 = w(v31, 132, 116) in
  let v33 = w(v32, 133, 115) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 58) in
  let v36 = w(v35, 136, 91) in
  let v37 = w(v36, 137, 34) in
  let v38 = w(v37, 138, 100) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 102) in
  let v41 = w(v40, 141, 97) in
  let v42 = w(v41, 142, 117) in
  let v43 = w(v42, 143, 108) in
  let v44 = w(v43, 144, 116) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 44) in
  let v47 = w(v46, 147, 34) in
  let v48 = w(v47, 148, 94) in
  let v49 = w(v48, 149, 100) in
  let v50 = w(v49, 150, 101) in
  let v51 = w(v50, 151, 102) in
  let v52 = w(v51, 152, 97) in
  let v53 = w(v52, 153, 117) in
  let v54 = w(v53, 154, 108) in
  let v55 = w(v54, 155, 116) in
  let v56 = w(v55, 156, 34) in
  let v57 = w(v56, 157, 93) in
  let v58 = w(v57, 158, 125) in
  let v59 = w(v58, 159, 125) in
  let v60 = w(v59, 160, 125) in
  v60;

// c11: exp=1 (valid tasksRunnerOptions empty obj)
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 82) in
  let v8 = w(v7, 108, 117) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 79) in
  let v14 = w(v13, 114, 112) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 105) in
  let v17 = w(v16, 117, 111) in
  let v18 = w(v17, 118, 110) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 123) in
  let v23 = w(v22, 123, 125) in
  let v24 = w(v23, 124, 125) in
  v24;

// c12: exp=1 (valid tasksRunnerOptions default)
fn load_c12(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 82) in
  let v8 = w(v7, 108, 117) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 79) in
  let v14 = w(v13, 114, 112) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 105) in
  let v17 = w(v16, 117, 111) in
  let v18 = w(v17, 118, 110) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 123) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 100) in
  let v25 = w(v24, 125, 101) in
  let v26 = w(v25, 126, 102) in
  let v27 = w(v26, 127, 97) in
  let v28 = w(v27, 128, 117) in
  let v29 = w(v28, 129, 108) in
  let v30 = w(v29, 130, 116) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 58) in
  let v33 = w(v32, 133, 123) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 114) in
  let v36 = w(v35, 136, 117) in
  let v37 = w(v36, 137, 110) in
  let v38 = w(v37, 138, 110) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 114) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 58) in
  let v43 = w(v42, 143, 34) in
  let v44 = w(v43, 144, 110) in
  let v45 = w(v44, 145, 120) in
  let v46 = w(v45, 146, 47) in
  let v47 = w(v46, 147, 116) in
  let v48 = w(v47, 148, 97) in
  let v49 = w(v48, 149, 115) in
  let v50 = w(v49, 150, 107) in
  let v51 = w(v50, 151, 115) in
  let v52 = w(v51, 152, 45) in
  let v53 = w(v52, 153, 114) in
  let v54 = w(v53, 154, 117) in
  let v55 = w(v54, 155, 110) in
  let v56 = w(v55, 156, 110) in
  let v57 = w(v56, 157, 101) in
  let v58 = w(v57, 158, 114) in
  let v59 = w(v58, 159, 115) in
  let v60 = w(v59, 160, 47) in
  let v61 = w(v60, 161, 100) in
  let v62 = w(v61, 162, 101) in
  let v63 = w(v62, 163, 102) in
  let v64 = w(v63, 164, 97) in
  let v65 = w(v64, 165, 117) in
  let v66 = w(v65, 166, 108) in
  let v67 = w(v66, 167, 116) in
  let v68 = w(v67, 168, 34) in
  let v69 = w(v68, 169, 125) in
  let v70 = w(v69, 170, 125) in
  let v71 = w(v70, 171, 125) in
  v71;

// c13: exp=1 (valid parallel min 1)
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 49) in
  let v13 = w(v12, 113, 125) in
  v13;

// c14: exp=1 (valid parallel 3)
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 51) in
  let v13 = w(v12, 113, 125) in
  v13;

// c15: exp=1 (valid parallel 8)
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 56) in
  let v13 = w(v12, 113, 125) in
  v13;

// c16: exp=1 (valid parallel max 64)
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 54) in
  let v13 = w(v12, 113, 52) in
  let v14 = w(v13, 114, 125) in
  v14;

// c17: exp=1 (valid multi scalar keys)
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 112) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 83) in
  let v6 = w(v5, 106, 99) in
  let v7 = w(v6, 107, 111) in
  let v8 = w(v7, 108, 112) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 109) in
  let v14 = w(v13, 114, 121) in
  let v15 = w(v14, 115, 111) in
  let v16 = w(v15, 116, 114) in
  let v17 = w(v16, 117, 103) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 44) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 100) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 102) in
  let v24 = w(v23, 124, 97) in
  let v25 = w(v24, 125, 117) in
  let v26 = w(v25, 126, 108) in
  let v27 = w(v26, 127, 116) in
  let v28 = w(v27, 128, 66) in
  let v29 = w(v28, 129, 97) in
  let v30 = w(v29, 130, 115) in
  let v31 = w(v30, 131, 101) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 58) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 109) in
  let v36 = w(v35, 136, 97) in
  let v37 = w(v36, 137, 105) in
  let v38 = w(v37, 138, 110) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 44) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 112) in
  let v43 = w(v42, 143, 97) in
  let v44 = w(v43, 144, 114) in
  let v45 = w(v44, 145, 97) in
  let v46 = w(v45, 146, 108) in
  let v47 = w(v46, 147, 108) in
  let v48 = w(v47, 148, 101) in
  let v49 = w(v48, 149, 108) in
  let v50 = w(v49, 150, 34) in
  let v51 = w(v50, 151, 58) in
  let v52 = w(v51, 152, 52) in
  let v53 = w(v52, 153, 125) in
  v53;

// c18: exp=1 (valid inputs and defaults)
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 58) in
  let v20 = w(v19, 120, 91) in
  let v21 = w(v20, 121, 34) in
  let v22 = w(v21, 122, 120) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 93) in
  let v25 = w(v24, 125, 125) in
  let v26 = w(v25, 126, 44) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 116) in
  let v29 = w(v28, 129, 97) in
  let v30 = w(v29, 130, 114) in
  let v31 = w(v30, 131, 103) in
  let v32 = w(v31, 132, 101) in
  let v33 = w(v32, 133, 116) in
  let v34 = w(v33, 134, 68) in
  let v35 = w(v34, 135, 101) in
  let v36 = w(v35, 136, 102) in
  let v37 = w(v36, 137, 97) in
  let v38 = w(v37, 138, 117) in
  let v39 = w(v38, 139, 108) in
  let v40 = w(v39, 140, 116) in
  let v41 = w(v40, 141, 115) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 58) in
  let v44 = w(v43, 144, 123) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 98) in
  let v47 = w(v46, 147, 117) in
  let v48 = w(v47, 148, 105) in
  let v49 = w(v48, 149, 108) in
  let v50 = w(v49, 150, 100) in
  let v51 = w(v50, 151, 34) in
  let v52 = w(v51, 152, 58) in
  let v53 = w(v52, 153, 123) in
  let v54 = w(v53, 154, 34) in
  let v55 = w(v54, 155, 99) in
  let v56 = w(v55, 156, 97) in
  let v57 = w(v56, 157, 99) in
  let v58 = w(v57, 158, 104) in
  let v59 = w(v58, 159, 101) in
  let v60 = w(v59, 160, 34) in
  let v61 = w(v60, 161, 58) in
  let v62 = w(v61, 162, 102) in
  let v63 = w(v62, 163, 97) in
  let v64 = w(v63, 164, 108) in
  let v65 = w(v64, 165, 115) in
  let v66 = w(v65, 166, 101) in
  let v67 = w(v66, 167, 125) in
  let v68 = w(v67, 168, 125) in
  let v69 = w(v68, 169, 125) in
  v69;

// c19: exp=1 (valid all 7 keys)
fn load_c19(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 36) in
  let v3 = w(v2, 103, 115) in
  let v4 = w(v3, 104, 99) in
  let v5 = w(v4, 105, 104) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 109) in
  let v8 = w(v7, 108, 97) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 120) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 44) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 110) in
  let v17 = w(v16, 117, 112) in
  let v18 = w(v17, 118, 109) in
  let v19 = w(v18, 119, 83) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 111) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 58) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 97) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 44) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 100) in
  let v32 = w(v31, 132, 101) in
  let v33 = w(v32, 133, 102) in
  let v34 = w(v33, 134, 97) in
  let v35 = w(v34, 135, 117) in
  let v36 = w(v35, 136, 108) in
  let v37 = w(v36, 137, 116) in
  let v38 = w(v37, 138, 66) in
  let v39 = w(v38, 139, 97) in
  let v40 = w(v39, 140, 115) in
  let v41 = w(v40, 141, 101) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 58) in
  let v44 = w(v43, 144, 34) in
  let v45 = w(v44, 145, 109) in
  let v46 = w(v45, 146, 97) in
  let v47 = w(v46, 147, 105) in
  let v48 = w(v47, 148, 110) in
  let v49 = w(v48, 149, 34) in
  let v50 = w(v49, 150, 44) in
  let v51 = w(v50, 151, 34) in
  let v52 = w(v51, 152, 110) in
  let v53 = w(v52, 153, 97) in
  let v54 = w(v53, 154, 109) in
  let v55 = w(v54, 155, 101) in
  let v56 = w(v55, 156, 100) in
  let v57 = w(v56, 157, 73) in
  let v58 = w(v57, 158, 110) in
  let v59 = w(v58, 159, 112) in
  let v60 = w(v59, 160, 117) in
  let v61 = w(v60, 161, 116) in
  let v62 = w(v61, 162, 115) in
  let v63 = w(v62, 163, 34) in
  let v64 = w(v63, 164, 58) in
  let v65 = w(v64, 165, 123) in
  let v66 = w(v65, 166, 125) in
  let v67 = w(v66, 167, 44) in
  let v68 = w(v67, 168, 34) in
  let v69 = w(v68, 169, 116) in
  let v70 = w(v69, 170, 97) in
  let v71 = w(v70, 171, 114) in
  let v72 = w(v71, 172, 103) in
  let v73 = w(v72, 173, 101) in
  let v74 = w(v73, 174, 116) in
  let v75 = w(v74, 175, 68) in
  let v76 = w(v75, 176, 101) in
  let v77 = w(v76, 177, 102) in
  let v78 = w(v77, 178, 97) in
  let v79 = w(v78, 179, 117) in
  let v80 = w(v79, 180, 108) in
  let v81 = w(v80, 181, 116) in
  let v82 = w(v81, 182, 115) in
  let v83 = w(v82, 183, 34) in
  let v84 = w(v83, 184, 58) in
  let v85 = w(v84, 185, 123) in
  let v86 = w(v85, 186, 125) in
  let v87 = w(v86, 187, 44) in
  let v88 = w(v87, 188, 34) in
  let v89 = w(v88, 189, 116) in
  let v90 = w(v89, 190, 97) in
  let v91 = w(v90, 191, 115) in
  let v92 = w(v91, 192, 107) in
  let v93 = w(v92, 193, 115) in
  let v94 = w(v93, 194, 82) in
  let v95 = w(v94, 195, 117) in
  let v96 = w(v95, 196, 110) in
  let v97 = w(v96, 197, 110) in
  let v98 = w(v97, 198, 101) in
  let v99 = w(v98, 199, 114) in
  let v100 = w(v99, 200, 79) in
  let v101 = w(v100, 201, 112) in
  let v102 = w(v101, 202, 116) in
  let v103 = w(v102, 203, 105) in
  let v104 = w(v103, 204, 111) in
  let v105 = w(v104, 205, 110) in
  let v106 = w(v105, 206, 115) in
  let v107 = w(v106, 207, 34) in
  let v108 = w(v107, 208, 58) in
  let v109 = w(v108, 209, 123) in
  let v110 = w(v109, 210, 125) in
  let v111 = w(v110, 211, 44) in
  let v112 = w(v111, 212, 34) in
  let v113 = w(v112, 213, 112) in
  let v114 = w(v113, 214, 97) in
  let v115 = w(v114, 215, 114) in
  let v116 = w(v115, 216, 97) in
  let v117 = w(v116, 217, 108) in
  let v118 = w(v117, 218, 108) in
  let v119 = w(v118, 219, 101) in
  let v120 = w(v119, 220, 108) in
  let v121 = w(v120, 221, 34) in
  let v122 = w(v121, 222, 58) in
  let v123 = w(v122, 223, 50) in
  let v124 = w(v123, 224, 125) in
  v124;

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

// c24: exp=0 (unlisted key extends)
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 101) in
  let v3 = w(v2, 103, 120) in
  let v4 = w(v3, 104, 116) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 110) in
  let v7 = w(v6, 107, 100) in
  let v8 = w(v7, 108, 115) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 120) in
  let v14 = w(v13, 114, 47) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 114) in
  let v17 = w(v16, 117, 101) in
  let v18 = w(v17, 118, 115) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 116) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 47) in
  let v23 = w(v22, 123, 110) in
  let v24 = w(v23, 124, 112) in
  let v25 = w(v24, 125, 109) in
  let v26 = w(v25, 126, 46) in
  let v27 = w(v26, 127, 106) in
  let v28 = w(v27, 128, 115) in
  let v29 = w(v28, 129, 111) in
  let v30 = w(v29, 130, 110) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 125) in
  v32;

// c25: exp=0 (duplicate parallel key)
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 49) in
  let v13 = w(v12, 113, 44) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 97) in
  let v17 = w(v16, 117, 114) in
  let v18 = w(v17, 118, 97) in
  let v19 = w(v18, 119, 108) in
  let v20 = w(v19, 120, 108) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 108) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 58) in
  let v25 = w(v24, 125, 50) in
  let v26 = w(v25, 126, 125) in
  v26;

// c26: exp=0 (duplicate defaultBase key)
fn load_c26(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 97) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 44) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 102) in
  let v23 = w(v22, 123, 97) in
  let v24 = w(v23, 124, 117) in
  let v25 = w(v24, 125, 108) in
  let v26 = w(v25, 126, 116) in
  let v27 = w(v26, 127, 66) in
  let v28 = w(v27, 128, 97) in
  let v29 = w(v28, 129, 115) in
  let v30 = w(v29, 130, 101) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 58) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 98) in
  let v35 = w(v34, 135, 34) in
  let v36 = w(v35, 136, 125) in
  v36;

// c27: exp=0 (duplicate namedInputs key)
fn load_c27(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 125) in
  let v17 = w(v16, 117, 44) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 110) in
  let v20 = w(v19, 120, 97) in
  let v21 = w(v20, 121, 109) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 100) in
  let v24 = w(v23, 124, 73) in
  let v25 = w(v24, 125, 110) in
  let v26 = w(v25, 126, 112) in
  let v27 = w(v26, 127, 117) in
  let v28 = w(v27, 128, 116) in
  let v29 = w(v28, 129, 115) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 58) in
  let v32 = w(v31, 132, 123) in
  let v33 = w(v32, 133, 125) in
  let v34 = w(v33, 134, 125) in
  v34;

// c28: exp=0 (empty $schema)
fn load_c28(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 36) in
  let v3 = w(v2, 103, 115) in
  let v4 = w(v3, 104, 99) in
  let v5 = w(v4, 105, 104) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 109) in
  let v8 = w(v7, 108, 97) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 125) in
  v13;

// c29: exp=0 ($schema int)
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 36) in
  let v3 = w(v2, 103, 115) in
  let v4 = w(v3, 104, 99) in
  let v5 = w(v4, 105, 104) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 109) in
  let v8 = w(v7, 108, 97) in
  let v9 = w(v8, 109, 34) in
  let v10 = w(v9, 110, 58) in
  let v11 = w(v10, 111, 49) in
  let v12 = w(v11, 112, 50) in
  let v13 = w(v12, 113, 51) in
  let v14 = w(v13, 114, 125) in
  v14;

// c30: exp=0 (empty npmScope)
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 112) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 83) in
  let v6 = w(v5, 106, 99) in
  let v7 = w(v6, 107, 111) in
  let v8 = w(v7, 108, 112) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 125) in
  v14;

// c31: exp=0 (npmScope bool)
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 112) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 83) in
  let v6 = w(v5, 106, 99) in
  let v7 = w(v6, 107, 111) in
  let v8 = w(v7, 108, 112) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 116) in
  let v13 = w(v12, 113, 114) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 101) in
  let v16 = w(v15, 116, 125) in
  v16;

// c32: exp=0 (empty defaultBase)
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 125) in
  v17;

// c33: exp=0 (defaultBase null)
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 100) in
  let v3 = w(v2, 103, 101) in
  let v4 = w(v3, 104, 102) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 117) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 116) in
  let v9 = w(v8, 109, 66) in
  let v10 = w(v9, 110, 97) in
  let v11 = w(v10, 111, 115) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 117) in
  let v17 = w(v16, 117, 108) in
  let v18 = w(v17, 118, 108) in
  let v19 = w(v18, 119, 125) in
  v19;

// c34: exp=0 (namedInputs array)
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 91) in
  let v16 = w(v15, 116, 93) in
  let v17 = w(v16, 117, 125) in
  v17;

// c35: exp=0 (namedInputs string)
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 98) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 100) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 125) in
  v20;

// c36: exp=0 (targetDefaults array)
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 102) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 108) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 91) in
  let v19 = w(v18, 119, 93) in
  let v20 = w(v19, 120, 125) in
  v20;

// c37: exp=0 (targetDefaults bool)
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 103) in
  let v6 = w(v5, 106, 101) in
  let v7 = w(v6, 107, 116) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 102) in
  let v11 = w(v10, 111, 97) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 108) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 102) in
  let v19 = w(v18, 119, 97) in
  let v20 = w(v19, 120, 108) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 125) in
  v23;

// c38: exp=0 (tasksRunnerOptions string)
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 82) in
  let v8 = w(v7, 108, 117) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 79) in
  let v14 = w(v13, 114, 112) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 105) in
  let v17 = w(v16, 117, 111) in
  let v18 = w(v17, 118, 110) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 100) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 102) in
  let v26 = w(v25, 126, 97) in
  let v27 = w(v26, 127, 117) in
  let v28 = w(v27, 128, 108) in
  let v29 = w(v28, 129, 116) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 125) in
  v31;

// c39: exp=0 (tasksRunnerOptions int)
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 82) in
  let v8 = w(v7, 108, 117) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 110) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 114) in
  let v13 = w(v12, 113, 79) in
  let v14 = w(v13, 114, 112) in
  let v15 = w(v14, 115, 116) in
  let v16 = w(v15, 116, 105) in
  let v17 = w(v16, 117, 111) in
  let v18 = w(v17, 118, 110) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 49) in
  let v23 = w(v22, 123, 125) in
  v23;

// c40: exp=0 (parallel 0 out of bounds)
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 48) in
  let v13 = w(v12, 113, 125) in
  v13;

// c41: exp=0 (parallel negative)
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 45) in
  let v13 = w(v12, 113, 49) in
  let v14 = w(v13, 114, 125) in
  v14;

// c42: exp=0 (parallel 65 out of bounds)
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 54) in
  let v13 = w(v12, 113, 53) in
  let v14 = w(v13, 114, 125) in
  v14;

// c43: exp=0 (parallel float)
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 49) in
  let v13 = w(v12, 113, 46) in
  let v14 = w(v13, 114, 53) in
  let v15 = w(v14, 115, 125) in
  v15;

// c44: exp=0 (parallel string)
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 52) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 125) in
  v15;

// c45: exp=0 (parallel bool)
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 116) in
  let v13 = w(v12, 113, 114) in
  let v14 = w(v13, 114, 117) in
  let v15 = w(v14, 115, 101) in
  let v16 = w(v15, 116, 125) in
  v16;

// c46: exp=0 (trailing comma)
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 114) in
  let v5 = w(v4, 105, 97) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 101) in
  let v9 = w(v8, 109, 108) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 51) in
  let v13 = w(v12, 113, 44) in
  let v14 = w(v13, 114, 125) in
  v14;

// c47: exp=0 (nesting depth > 16)
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 110) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 109) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 100) in
  let v7 = w(v6, 107, 73) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 112) in
  let v10 = w(v9, 110, 117) in
  let v11 = w(v10, 111, 116) in
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 58) in
  let v15 = w(v14, 115, 123) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 97) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 58) in
  let v20 = w(v19, 120, 123) in
  let v21 = w(v20, 121, 34) in
  let v22 = w(v21, 122, 97) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 58) in
  let v25 = w(v24, 125, 123) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 97) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 58) in
  let v30 = w(v29, 130, 123) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 97) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 58) in
  let v35 = w(v34, 135, 123) in
  let v36 = w(v35, 136, 34) in
  let v37 = w(v36, 137, 97) in
  let v38 = w(v37, 138, 34) in
  let v39 = w(v38, 139, 58) in
  let v40 = w(v39, 140, 123) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 97) in
  let v43 = w(v42, 143, 34) in
  let v44 = w(v43, 144, 58) in
  let v45 = w(v44, 145, 123) in
  let v46 = w(v45, 146, 34) in
  let v47 = w(v46, 147, 97) in
  let v48 = w(v47, 148, 34) in
  let v49 = w(v48, 149, 58) in
  let v50 = w(v49, 150, 123) in
  let v51 = w(v50, 151, 34) in
  let v52 = w(v51, 152, 97) in
  let v53 = w(v52, 153, 34) in
  let v54 = w(v53, 154, 58) in
  let v55 = w(v54, 155, 123) in
  let v56 = w(v55, 156, 34) in
  let v57 = w(v56, 157, 97) in
  let v58 = w(v57, 158, 34) in
  let v59 = w(v58, 159, 58) in
  let v60 = w(v59, 160, 123) in
  let v61 = w(v60, 161, 34) in
  let v62 = w(v61, 162, 97) in
  let v63 = w(v62, 163, 34) in
  let v64 = w(v63, 164, 58) in
  let v65 = w(v64, 165, 123) in
  let v66 = w(v65, 166, 34) in
  let v67 = w(v66, 167, 97) in
  let v68 = w(v67, 168, 34) in
  let v69 = w(v68, 169, 58) in
  let v70 = w(v69, 170, 123) in
  let v71 = w(v70, 171, 34) in
  let v72 = w(v71, 172, 97) in
  let v73 = w(v72, 173, 34) in
  let v74 = w(v73, 174, 58) in
  let v75 = w(v74, 175, 123) in
  let v76 = w(v75, 176, 34) in
  let v77 = w(v76, 177, 97) in
  let v78 = w(v77, 178, 34) in
  let v79 = w(v78, 179, 58) in
  let v80 = w(v79, 180, 123) in
  let v81 = w(v80, 181, 34) in
  let v82 = w(v81, 182, 97) in
  let v83 = w(v82, 183, 34) in
  let v84 = w(v83, 184, 58) in
  let v85 = w(v84, 185, 123) in
  let v86 = w(v85, 186, 34) in
  let v87 = w(v86, 187, 97) in
  let v88 = w(v87, 188, 34) in
  let v89 = w(v88, 189, 58) in
  let v90 = w(v89, 190, 123) in
  let v91 = w(v90, 191, 34) in
  let v92 = w(v91, 192, 97) in
  let v93 = w(v92, 193, 34) in
  let v94 = w(v93, 194, 58) in
  let v95 = w(v94, 195, 49) in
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
  let v109 = w(v108, 209, 125) in
  let v110 = w(v109, 210, 125) in
  let v111 = w(v110, 211, 125) in
  let v112 = w(v111, 212, 125) in
  v112;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 54, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 19, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 22, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 24, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 29, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 18, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 50, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 72, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 21, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 66, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 61, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 25, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 72, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 14, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 14, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 14, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 15, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 54, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 70, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 125, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 33, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 27, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 37, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 35, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 14, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 15, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 15, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 17, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 18, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 20, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 18, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 21, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 21, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 24, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 32, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 24, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 14, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 15, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 15, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 16, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 16, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 17, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 15, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 113, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
