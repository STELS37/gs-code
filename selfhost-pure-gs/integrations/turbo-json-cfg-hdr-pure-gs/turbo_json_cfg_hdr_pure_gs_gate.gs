// Pure-GS zero-libc validator for Turborepo turbo.json configuration files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys ($schema, globalDependencies, globalEnv, tasks, pipeline),
// duplicate top-level key 5-bit mask, non-empty string arrays for globalDependencies/globalEnv,
// task objects with allowlisted keys (dependsOn, outputs, inputs -> non-empty string arrays;
// cache, persistent -> booleans), trailing-comma rejection, and control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=task_k, 83=str_role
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
  (n == 7 && r(s,340)==36 && r(s,341)==115 && r(s,342)==99 && r(s,343)==104 && r(s,344)==101 && r(s,345)==109 && r(s,346)==97) ? 1 :
  (n == 18 && r(s,340)==103 && r(s,341)==108 && r(s,342)==111 && r(s,343)==98 && r(s,344)==97 && r(s,345)==108 && r(s,346)==68 && r(s,347)==101 && r(s,348)==112 && r(s,349)==101 && r(s,350)==110 && r(s,351)==100 && r(s,352)==101 && r(s,353)==110 && r(s,354)==99 && r(s,355)==105 && r(s,356)==101 && r(s,357)==115) ? 2 :
  (n == 9 && r(s,340)==103 && r(s,341)==108 && r(s,342)==111 && r(s,343)==98 && r(s,344)==97 && r(s,345)==108 && r(s,346)==69 && r(s,347)==110 && r(s,348)==118) ? 3 :
  (n == 5 && r(s,340)==116 && r(s,341)==97 && r(s,342)==115 && r(s,343)==107 && r(s,344)==115) ? 4 :
  (n == 8 && r(s,340)==112 && r(s,341)==105 && r(s,342)==112 && r(s,343)==101 && r(s,344)==108 && r(s,345)==105 && r(s,346)==110 && r(s,347)==101) ? 5 : 0;

fn task_key_kind(s:ints, n:int) -> int =
  (n == 9 && r(s,340)==100 && r(s,341)==101 && r(s,342)==112 && r(s,343)==101 && r(s,344)==110 && r(s,345)==100 && r(s,346)==115 && r(s,347)==79 && r(s,348)==110) ? 1 :
  (n == 7 && r(s,340)==111 && r(s,341)==117 && r(s,342)==116 && r(s,343)==112 && r(s,344)==117 && r(s,345)==116 && r(s,346)==115) ? 2 :
  (n == 6 && r(s,340)==105 && r(s,341)==110 && r(s,342)==112 && r(s,343)==117 && r(s,344)==116 && r(s,345)==115) ? 3 :
  (n == 5 && r(s,340)==99 && r(s,341)==97 && r(s,342)==99 && r(s,343)==104 && r(s,344)==101) ? 4 :
  (n == 10 && r(s,340)==112 && r(s,341)==101 && r(s,342)==114 && r(s,343)==115 && r(s,344)==105 && r(s,345)==115 && r(s,346)==116 && r(s,347)==101 && r(s,348)==110 && r(s,349)==116) ? 5 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) ||
   (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let d = r(s, 72) in
  let task_k = r(s, 82) in
  let is_b = lit_is_bool(s, n) in
  let ok = (d == 3 && (task_k == 4 || task_k == 5) && is_b == 1) ? 1 : 0 in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ok == 0) ? 2 : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 78, nst) in
  w(s2, 79, 0);

fn finish_str(s:ints) -> ints =
  let role = r(s, 83) in
  let n = r(s, 77) in
  let d = r(s, 72) in
  let old_tk = r(s, 73) in
  let old_task_k = r(s, 82) in
  let tk = (role == 1) ? top_key_kind(s, n) : old_tk in
  let task_k = (role == 5) ? task_key_kind(s, n) : old_task_k in
  let mask = r(s, 80) in
  let kb = key_bit(tk) in
  let dup = (role == 1 && tk != 0 && ((mask / kb) % 2) == 1) ? 1 : 0 in
  let ec = (role == 1 && tk == 0) ? 3 :
           (dup == 1) ? 4 :
           (role == 5 && task_k == 0) ? 3 :
           ((role == 3 || role == 4 || role == 6) && n == 0) ? 7 :
           (role == 9) ? 2 : 0 in
  let nmask = (role == 1 && tk != 0 && dup == 0) ? (mask + kb) : mask in
  let kc = r(s, 74) in
  let nkc = (role == 1 && ec == 0) ? (kc + 1) : kc in
  let old_sec = r(s, 81) in
  let nsec = (role == 1 && ec == 0) ? tk : old_sec in
  let top_t = (d > 0) ? r(s, 310 + d - 1) : 0 in
  let nst = (role == 1 || role == 4 || role == 5) ? 3 : (top_t == 1) ? 5 : 6 in
  let cur_e = r(s, 71) in
  let ne = (cur_e == 0 && ec != 0) ? ec : cur_e in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 73, tk) in
  let s3 = w(s2, 80, nmask) in
  let s4 = w(s3, 74, nkc) in
  let s5 = w(s4, 81, nsec) in
  let s6 = w(s5, 82, task_k) in
  let s7 = w(s6, 78, nst) in
  let s8 = w(s7, 75, 0) in
  let s9 = w(s8, 76, 0) in
  w(s9, 77, 0);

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
  let is_root = (st == 0) ? 1 : 0 in
  let is_tasks_obj = (st == 4 && d == 1 && (tk == 4 || tk == 5)) ? 1 : 0 in
  let is_task_cfg = (st == 4 && d == 2 && (sec == 4 || sec == 5)) ? 1 : 0 in
  let ok = (is_root == 1 || is_tasks_obj == 1 || is_task_cfg == 1) ? 1 : 0 in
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
  let tk = r(s, 73) in
  let task_k = r(s, 82) in
  let is_garr = (st == 4 && d == 1 && (tk == 2 || tk == 3)) ? 1 : 0 in
  let is_tarr = (st == 4 && d == 3 && (task_k == 1 || task_k == 2 || task_k == 3)) ? 1 : 0 in
  let ok = (is_garr == 1 || is_tarr == 1) ? 1 : 0 in
  let d_err = (d >= 16) ? 1 : 0 in
  let cur_e = r(s, 71) in
  let ne = (cur_e != 0) ? cur_e : (d_err == 1) ? 5 : (ok == 0) ? 2 : 0 in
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
  let sec = r(s, 81) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 7) ? 1 : 0 in
  let role = (is_key == 1 && d == 1) ? 1 :
             (is_key == 1 && d == 2 && (sec == 4 || sec == 5)) ? 4 :
             (is_key == 1 && d == 3) ? 5 :
             (is_val == 1 && d == 1 && tk == 1) ? 3 :
             (is_val == 1 && d == 2 && (sec == 2 || sec == 3)) ? 6 :
             (is_val == 1 && d == 4) ? 6 : 9 in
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
  let v12 = w(v11, 112, 104) in
  let v13 = w(v12, 113, 116) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 112) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 47) in
  let v19 = w(v18, 119, 47) in
  let v20 = w(v19, 120, 116) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 114) in
  let v23 = w(v22, 123, 98) in
  let v24 = w(v23, 124, 111) in
  let v25 = w(v24, 125, 46) in
  let v26 = w(v25, 126, 98) in
  let v27 = w(v26, 127, 117) in
  let v28 = w(v27, 128, 105) in
  let v29 = w(v28, 129, 108) in
  let v30 = w(v29, 130, 100) in
  let v31 = w(v30, 131, 47) in
  let v32 = w(v31, 132, 115) in
  let v33 = w(v32, 133, 99) in
  let v34 = w(v33, 134, 104) in
  let v35 = w(v34, 135, 101) in
  let v36 = w(v35, 136, 109) in
  let v37 = w(v36, 137, 97) in
  let v38 = w(v37, 138, 46) in
  let v39 = w(v38, 139, 106) in
  let v40 = w(v39, 140, 115) in
  let v41 = w(v40, 141, 111) in
  let v42 = w(v41, 142, 110) in
  let v43 = w(v42, 143, 34) in
  let v44 = w(v43, 144, 125) in
  v44;

// c1: exp=1 (valid globalDependencies)
fn load_c1(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 112) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 100) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 99) in
  let v17 = w(v16, 117, 105) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 91) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 42) in
  let v25 = w(v24, 125, 42) in
  let v26 = w(v25, 126, 47) in
  let v27 = w(v26, 127, 46) in
  let v28 = w(v27, 128, 101) in
  let v29 = w(v28, 129, 110) in
  let v30 = w(v29, 130, 118) in
  let v31 = w(v30, 131, 46) in
  let v32 = w(v31, 132, 42) in
  let v33 = w(v32, 133, 108) in
  let v34 = w(v33, 134, 111) in
  let v35 = w(v34, 135, 99) in
  let v36 = w(v35, 136, 97) in
  let v37 = w(v36, 137, 108) in
  let v38 = w(v37, 138, 34) in
  let v39 = w(v38, 139, 93) in
  let v40 = w(v39, 140, 125) in
  v40;

// c2: exp=1 (valid globalDependencies empty)
fn load_c2(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 112) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 100) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 99) in
  let v17 = w(v16, 117, 105) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 91) in
  let v23 = w(v22, 123, 93) in
  let v24 = w(v23, 124, 125) in
  v24;

// c3: exp=1 (valid globalEnv)
fn load_c3(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 91) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 78) in
  let v16 = w(v15, 116, 79) in
  let v17 = w(v16, 117, 68) in
  let v18 = w(v17, 118, 69) in
  let v19 = w(v18, 119, 95) in
  let v20 = w(v19, 120, 69) in
  let v21 = w(v20, 121, 78) in
  let v22 = w(v21, 122, 86) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 44) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 65) in
  let v27 = w(v26, 127, 80) in
  let v28 = w(v27, 128, 73) in
  let v29 = w(v28, 129, 95) in
  let v30 = w(v29, 130, 85) in
  let v31 = w(v30, 131, 82) in
  let v32 = w(v31, 132, 76) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 93) in
  let v35 = w(v34, 135, 125) in
  v35;

// c4: exp=1 (valid globalEnv empty)
fn load_c4(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 91) in
  let v14 = w(v13, 114, 93) in
  let v15 = w(v14, 115, 125) in
  v15;

// c5: exp=1 (valid tasks empty obj)
fn load_c5(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 125) in
  let v11 = w(v10, 111, 125) in
  v11;

// c6: exp=1 (valid tasks build empty)
fn load_c6(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 125) in
  let v20 = w(v19, 120, 125) in
  let v21 = w(v20, 121, 125) in
  v21;

// c7: exp=1 (valid tasks dependsOn)
fn load_c7(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 110) in
  let v25 = w(v24, 125, 100) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 79) in
  let v28 = w(v27, 128, 110) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 58) in
  let v31 = w(v30, 131, 91) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 94) in
  let v34 = w(v33, 134, 98) in
  let v35 = w(v34, 135, 117) in
  let v36 = w(v35, 136, 105) in
  let v37 = w(v36, 137, 108) in
  let v38 = w(v37, 138, 100) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 93) in
  let v41 = w(v40, 141, 125) in
  let v42 = w(v41, 142, 125) in
  let v43 = w(v42, 143, 125) in
  v43;

// c8: exp=1 (valid tasks outputs)
fn load_c8(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 111) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 116) in
  let v23 = w(v22, 123, 112) in
  let v24 = w(v23, 124, 117) in
  let v25 = w(v24, 125, 116) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 58) in
  let v29 = w(v28, 129, 91) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 46) in
  let v32 = w(v31, 132, 110) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 120) in
  let v35 = w(v34, 135, 116) in
  let v36 = w(v35, 136, 47) in
  let v37 = w(v36, 137, 42) in
  let v38 = w(v37, 138, 42) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 44) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 100) in
  let v43 = w(v42, 143, 105) in
  let v44 = w(v43, 144, 115) in
  let v45 = w(v44, 145, 116) in
  let v46 = w(v45, 146, 47) in
  let v47 = w(v46, 147, 42) in
  let v48 = w(v47, 148, 42) in
  let v49 = w(v48, 149, 34) in
  let v50 = w(v49, 150, 93) in
  let v51 = w(v50, 151, 125) in
  let v52 = w(v51, 152, 125) in
  let v53 = w(v52, 153, 125) in
  v53;

// c9: exp=1 (valid tasks inputs)
fn load_c9(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 105) in
  let v21 = w(v20, 121, 110) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 117) in
  let v24 = w(v23, 124, 116) in
  let v25 = w(v24, 125, 115) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 58) in
  let v28 = w(v27, 128, 91) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 115) in
  let v31 = w(v30, 131, 114) in
  let v32 = w(v31, 132, 99) in
  let v33 = w(v32, 133, 47) in
  let v34 = w(v33, 134, 42) in
  let v35 = w(v34, 135, 42) in
  let v36 = w(v35, 136, 47) in
  let v37 = w(v36, 137, 42) in
  let v38 = w(v37, 138, 46) in
  let v39 = w(v38, 139, 116) in
  let v40 = w(v39, 140, 115) in
  let v41 = w(v40, 141, 34) in
  let v42 = w(v41, 142, 93) in
  let v43 = w(v42, 143, 125) in
  let v44 = w(v43, 144, 125) in
  let v45 = w(v44, 145, 125) in
  v45;

// c10: exp=1 (valid tasks cache true)
fn load_c10(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 97) in
  let v22 = w(v21, 122, 99) in
  let v23 = w(v22, 123, 104) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 116) in
  let v28 = w(v27, 128, 114) in
  let v29 = w(v28, 129, 117) in
  let v30 = w(v29, 130, 101) in
  let v31 = w(v30, 131, 125) in
  let v32 = w(v31, 132, 125) in
  let v33 = w(v32, 133, 125) in
  v33;

// c11: exp=1 (valid tasks cache false)
fn load_c11(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 97) in
  let v22 = w(v21, 122, 99) in
  let v23 = w(v22, 123, 104) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 102) in
  let v28 = w(v27, 128, 97) in
  let v29 = w(v28, 129, 108) in
  let v30 = w(v29, 130, 115) in
  let v31 = w(v30, 131, 101) in
  let v32 = w(v31, 132, 125) in
  let v33 = w(v32, 133, 125) in
  let v34 = w(v33, 134, 125) in
  v34;

// c12: exp=1 (valid tasks persistent true)
fn load_c12(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 100) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 118) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 123) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 112) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 114) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 105) in
  let v23 = w(v22, 123, 115) in
  let v24 = w(v23, 124, 116) in
  let v25 = w(v24, 125, 101) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 116) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 58) in
  let v30 = w(v29, 130, 116) in
  let v31 = w(v30, 131, 114) in
  let v32 = w(v31, 132, 117) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 125) in
  let v35 = w(v34, 135, 125) in
  let v36 = w(v35, 136, 125) in
  v36;

// c13: exp=1 (valid tasks dev combo)
fn load_c13(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 100) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 118) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 123) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 99) in
  let v19 = w(v18, 119, 97) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 104) in
  let v22 = w(v21, 122, 101) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 58) in
  let v25 = w(v24, 125, 102) in
  let v26 = w(v25, 126, 97) in
  let v27 = w(v26, 127, 108) in
  let v28 = w(v27, 128, 115) in
  let v29 = w(v28, 129, 101) in
  let v30 = w(v29, 130, 44) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 112) in
  let v33 = w(v32, 133, 101) in
  let v34 = w(v33, 134, 114) in
  let v35 = w(v34, 135, 115) in
  let v36 = w(v35, 136, 105) in
  let v37 = w(v36, 137, 115) in
  let v38 = w(v37, 138, 116) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 110) in
  let v41 = w(v40, 141, 116) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 58) in
  let v44 = w(v43, 144, 116) in
  let v45 = w(v44, 145, 114) in
  let v46 = w(v45, 146, 117) in
  let v47 = w(v46, 147, 101) in
  let v48 = w(v47, 148, 125) in
  let v49 = w(v48, 149, 125) in
  let v50 = w(v49, 150, 125) in
  v50;

// c14: exp=1 (valid pipeline empty obj)
fn load_c14(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 105) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 105) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 123) in
  let v13 = w(v12, 113, 125) in
  let v14 = w(v13, 114, 125) in
  v14;

// c15: exp=1 (valid pipeline build)
fn load_c15(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 105) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 105) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 123) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 98) in
  let v15 = w(v14, 115, 117) in
  let v16 = w(v15, 116, 105) in
  let v17 = w(v16, 117, 108) in
  let v18 = w(v17, 118, 100) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 58) in
  let v21 = w(v20, 121, 123) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 100) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 112) in
  let v26 = w(v25, 126, 101) in
  let v27 = w(v26, 127, 110) in
  let v28 = w(v27, 128, 100) in
  let v29 = w(v28, 129, 115) in
  let v30 = w(v29, 130, 79) in
  let v31 = w(v30, 131, 110) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 58) in
  let v34 = w(v33, 134, 91) in
  let v35 = w(v34, 135, 34) in
  let v36 = w(v35, 136, 94) in
  let v37 = w(v36, 137, 98) in
  let v38 = w(v37, 138, 117) in
  let v39 = w(v38, 139, 105) in
  let v40 = w(v39, 140, 108) in
  let v41 = w(v40, 141, 100) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 93) in
  let v44 = w(v43, 144, 44) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 111) in
  let v47 = w(v46, 147, 117) in
  let v48 = w(v47, 148, 116) in
  let v49 = w(v48, 149, 112) in
  let v50 = w(v49, 150, 117) in
  let v51 = w(v50, 151, 116) in
  let v52 = w(v51, 152, 115) in
  let v53 = w(v52, 153, 34) in
  let v54 = w(v53, 154, 58) in
  let v55 = w(v54, 155, 91) in
  let v56 = w(v55, 156, 34) in
  let v57 = w(v56, 157, 100) in
  let v58 = w(v57, 158, 105) in
  let v59 = w(v58, 159, 115) in
  let v60 = w(v59, 160, 116) in
  let v61 = w(v60, 161, 47) in
  let v62 = w(v61, 162, 42) in
  let v63 = w(v62, 163, 42) in
  let v64 = w(v63, 164, 34) in
  let v65 = w(v64, 165, 93) in
  let v66 = w(v65, 166, 125) in
  let v67 = w(v66, 167, 125) in
  let v68 = w(v67, 168, 125) in
  v68;

// c16: exp=1 (valid pipeline lint)
fn load_c16(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 105) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 105) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 123) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 105) in
  let v16 = w(v15, 116, 110) in
  let v17 = w(v16, 117, 116) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 58) in
  let v20 = w(v19, 120, 123) in
  let v21 = w(v20, 121, 34) in
  let v22 = w(v21, 122, 105) in
  let v23 = w(v22, 123, 110) in
  let v24 = w(v23, 124, 112) in
  let v25 = w(v24, 125, 117) in
  let v26 = w(v25, 126, 116) in
  let v27 = w(v26, 127, 115) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 58) in
  let v30 = w(v29, 130, 91) in
  let v31 = w(v30, 131, 93) in
  let v32 = w(v31, 132, 44) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 99) in
  let v35 = w(v34, 135, 97) in
  let v36 = w(v35, 136, 99) in
  let v37 = w(v36, 137, 104) in
  let v38 = w(v37, 138, 101) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 58) in
  let v41 = w(v40, 141, 116) in
  let v42 = w(v41, 142, 114) in
  let v43 = w(v42, 143, 117) in
  let v44 = w(v43, 144, 101) in
  let v45 = w(v44, 145, 125) in
  let v46 = w(v45, 146, 125) in
  let v47 = w(v46, 147, 125) in
  v47;

// c17: exp=1 (valid pipeline test)
fn load_c17(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 112) in
  let v3 = w(v2, 103, 105) in
  let v4 = w(v3, 104, 112) in
  let v5 = w(v4, 105, 101) in
  let v6 = w(v5, 106, 108) in
  let v7 = w(v6, 107, 105) in
  let v8 = w(v7, 108, 110) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 58) in
  let v12 = w(v11, 112, 123) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 101) in
  let v16 = w(v15, 116, 115) in
  let v17 = w(v16, 117, 116) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 58) in
  let v20 = w(v19, 120, 123) in
  let v21 = w(v20, 121, 34) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 114) in
  let v25 = w(v24, 125, 115) in
  let v26 = w(v25, 126, 105) in
  let v27 = w(v26, 127, 115) in
  let v28 = w(v27, 128, 116) in
  let v29 = w(v28, 129, 101) in
  let v30 = w(v29, 130, 110) in
  let v31 = w(v30, 131, 116) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 58) in
  let v34 = w(v33, 134, 102) in
  let v35 = w(v34, 135, 97) in
  let v36 = w(v35, 136, 108) in
  let v37 = w(v36, 137, 115) in
  let v38 = w(v37, 138, 101) in
  let v39 = w(v38, 139, 125) in
  let v40 = w(v39, 140, 125) in
  let v41 = w(v40, 141, 125) in
  v41;

// c18: exp=1 (valid multi task)
fn load_c18(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 110) in
  let v25 = w(v24, 125, 100) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 79) in
  let v28 = w(v27, 128, 110) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 58) in
  let v31 = w(v30, 131, 91) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 94) in
  let v34 = w(v33, 134, 98) in
  let v35 = w(v34, 135, 117) in
  let v36 = w(v35, 136, 105) in
  let v37 = w(v36, 137, 108) in
  let v38 = w(v37, 138, 100) in
  let v39 = w(v38, 139, 34) in
  let v40 = w(v39, 140, 93) in
  let v41 = w(v40, 141, 125) in
  let v42 = w(v41, 142, 44) in
  let v43 = w(v42, 143, 34) in
  let v44 = w(v43, 144, 116) in
  let v45 = w(v44, 145, 101) in
  let v46 = w(v45, 146, 115) in
  let v47 = w(v46, 147, 116) in
  let v48 = w(v47, 148, 34) in
  let v49 = w(v48, 149, 58) in
  let v50 = w(v49, 150, 123) in
  let v51 = w(v50, 151, 34) in
  let v52 = w(v51, 152, 100) in
  let v53 = w(v52, 153, 101) in
  let v54 = w(v53, 154, 112) in
  let v55 = w(v54, 155, 101) in
  let v56 = w(v55, 156, 110) in
  let v57 = w(v56, 157, 100) in
  let v58 = w(v57, 158, 115) in
  let v59 = w(v58, 159, 79) in
  let v60 = w(v59, 160, 110) in
  let v61 = w(v60, 161, 34) in
  let v62 = w(v61, 162, 58) in
  let v63 = w(v62, 163, 91) in
  let v64 = w(v63, 164, 34) in
  let v65 = w(v64, 165, 98) in
  let v66 = w(v65, 166, 117) in
  let v67 = w(v66, 167, 105) in
  let v68 = w(v67, 168, 108) in
  let v69 = w(v68, 169, 100) in
  let v70 = w(v69, 170, 34) in
  let v71 = w(v70, 171, 93) in
  let v72 = w(v71, 172, 125) in
  let v73 = w(v72, 173, 125) in
  let v74 = w(v73, 174, 125) in
  v74;

// c19: exp=1 (valid all 5 keys)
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
  let v12 = w(v11, 112, 115) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 44) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 103) in
  let v17 = w(v16, 117, 108) in
  let v18 = w(v17, 118, 111) in
  let v19 = w(v18, 119, 98) in
  let v20 = w(v19, 120, 97) in
  let v21 = w(v20, 121, 108) in
  let v22 = w(v21, 122, 68) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 112) in
  let v25 = w(v24, 125, 101) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 100) in
  let v28 = w(v27, 128, 101) in
  let v29 = w(v28, 129, 110) in
  let v30 = w(v29, 130, 99) in
  let v31 = w(v30, 131, 105) in
  let v32 = w(v31, 132, 101) in
  let v33 = w(v32, 133, 115) in
  let v34 = w(v33, 134, 34) in
  let v35 = w(v34, 135, 58) in
  let v36 = w(v35, 136, 91) in
  let v37 = w(v36, 137, 34) in
  let v38 = w(v37, 138, 46) in
  let v39 = w(v38, 139, 101) in
  let v40 = w(v39, 140, 110) in
  let v41 = w(v40, 141, 118) in
  let v42 = w(v41, 142, 34) in
  let v43 = w(v42, 143, 93) in
  let v44 = w(v43, 144, 44) in
  let v45 = w(v44, 145, 34) in
  let v46 = w(v45, 146, 103) in
  let v47 = w(v46, 147, 108) in
  let v48 = w(v47, 148, 111) in
  let v49 = w(v48, 149, 98) in
  let v50 = w(v49, 150, 97) in
  let v51 = w(v50, 151, 108) in
  let v52 = w(v51, 152, 69) in
  let v53 = w(v52, 153, 110) in
  let v54 = w(v53, 154, 118) in
  let v55 = w(v54, 155, 34) in
  let v56 = w(v55, 156, 58) in
  let v57 = w(v56, 157, 91) in
  let v58 = w(v57, 158, 34) in
  let v59 = w(v58, 159, 67) in
  let v60 = w(v59, 160, 73) in
  let v61 = w(v60, 161, 34) in
  let v62 = w(v61, 162, 93) in
  let v63 = w(v62, 163, 44) in
  let v64 = w(v63, 164, 34) in
  let v65 = w(v64, 165, 116) in
  let v66 = w(v65, 166, 97) in
  let v67 = w(v66, 167, 115) in
  let v68 = w(v67, 168, 107) in
  let v69 = w(v68, 169, 115) in
  let v70 = w(v69, 170, 34) in
  let v71 = w(v70, 171, 58) in
  let v72 = w(v71, 172, 123) in
  let v73 = w(v72, 173, 34) in
  let v74 = w(v73, 174, 100) in
  let v75 = w(v74, 175, 101) in
  let v76 = w(v75, 176, 118) in
  let v77 = w(v76, 177, 34) in
  let v78 = w(v77, 178, 58) in
  let v79 = w(v78, 179, 123) in
  let v80 = w(v79, 180, 34) in
  let v81 = w(v80, 181, 99) in
  let v82 = w(v81, 182, 97) in
  let v83 = w(v82, 183, 99) in
  let v84 = w(v83, 184, 104) in
  let v85 = w(v84, 185, 101) in
  let v86 = w(v85, 186, 34) in
  let v87 = w(v86, 187, 58) in
  let v88 = w(v87, 188, 102) in
  let v89 = w(v88, 189, 97) in
  let v90 = w(v89, 190, 108) in
  let v91 = w(v90, 191, 115) in
  let v92 = w(v91, 192, 101) in
  let v93 = w(v92, 193, 44) in
  let v94 = w(v93, 194, 34) in
  let v95 = w(v94, 195, 112) in
  let v96 = w(v95, 196, 101) in
  let v97 = w(v96, 197, 114) in
  let v98 = w(v97, 198, 115) in
  let v99 = w(v98, 199, 105) in
  let v100 = w(v99, 200, 115) in
  let v101 = w(v100, 201, 116) in
  let v102 = w(v101, 202, 101) in
  let v103 = w(v102, 203, 110) in
  let v104 = w(v103, 204, 116) in
  let v105 = w(v104, 205, 34) in
  let v106 = w(v105, 206, 58) in
  let v107 = w(v106, 207, 116) in
  let v108 = w(v107, 208, 114) in
  let v109 = w(v108, 209, 117) in
  let v110 = w(v109, 210, 101) in
  let v111 = w(v110, 211, 125) in
  let v112 = w(v111, 212, 125) in
  let v113 = w(v112, 213, 44) in
  let v114 = w(v113, 214, 34) in
  let v115 = w(v114, 215, 112) in
  let v116 = w(v115, 216, 105) in
  let v117 = w(v116, 217, 112) in
  let v118 = w(v117, 218, 101) in
  let v119 = w(v118, 219, 108) in
  let v120 = w(v119, 220, 105) in
  let v121 = w(v120, 221, 110) in
  let v122 = w(v121, 222, 101) in
  let v123 = w(v122, 223, 34) in
  let v124 = w(v123, 224, 58) in
  let v125 = w(v124, 225, 123) in
  let v126 = w(v125, 226, 125) in
  let v127 = w(v126, 227, 125) in
  v127;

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

// c24: exp=0 (duplicate tasks key)
fn load_c24(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 125) in
  let v11 = w(v10, 111, 44) in
  let v12 = w(v11, 112, 34) in
  let v13 = w(v12, 113, 116) in
  let v14 = w(v13, 114, 97) in
  let v15 = w(v14, 115, 115) in
  let v16 = w(v15, 116, 107) in
  let v17 = w(v16, 117, 115) in
  let v18 = w(v17, 118, 34) in
  let v19 = w(v18, 119, 58) in
  let v20 = w(v19, 120, 123) in
  let v21 = w(v20, 121, 125) in
  let v22 = w(v21, 122, 125) in
  v22;

// c25: exp=0 (duplicate globalEnv key)
fn load_c25(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 91) in
  let v14 = w(v13, 114, 93) in
  let v15 = w(v14, 115, 44) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 103) in
  let v18 = w(v17, 118, 108) in
  let v19 = w(v18, 119, 111) in
  let v20 = w(v19, 120, 98) in
  let v21 = w(v20, 121, 97) in
  let v22 = w(v21, 122, 108) in
  let v23 = w(v22, 123, 69) in
  let v24 = w(v23, 124, 110) in
  let v25 = w(v24, 125, 118) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 58) in
  let v28 = w(v27, 128, 91) in
  let v29 = w(v28, 129, 93) in
  let v30 = w(v29, 130, 125) in
  v30;

// c26: exp=0 (duplicate $schema key)
fn load_c26(s:ints) -> ints =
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
  let v12 = w(v11, 112, 97) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 44) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 36) in
  let v17 = w(v16, 117, 115) in
  let v18 = w(v17, 118, 99) in
  let v19 = w(v18, 119, 104) in
  let v20 = w(v19, 120, 101) in
  let v21 = w(v20, 121, 109) in
  let v22 = w(v21, 122, 97) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 58) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 98) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 125) in
  v28;

// c27: exp=0 (empty $schema)
fn load_c27(s:ints) -> ints =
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

// c28: exp=0 ($schema int)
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
  let v11 = w(v10, 111, 49) in
  let v12 = w(v11, 112, 50) in
  let v13 = w(v12, 113, 51) in
  let v14 = w(v13, 114, 125) in
  v14;

// c29: exp=0 (globalDependencies string)
fn load_c29(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 112) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 100) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 99) in
  let v17 = w(v16, 117, 105) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 34) in
  let v23 = w(v22, 123, 98) in
  let v24 = w(v23, 124, 97) in
  let v25 = w(v24, 125, 100) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 125) in
  v27;

// c30: exp=0 (globalDependencies empty elem)
fn load_c30(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 112) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 100) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 99) in
  let v17 = w(v16, 117, 105) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 91) in
  let v23 = w(v22, 123, 34) in
  let v24 = w(v23, 124, 34) in
  let v25 = w(v24, 125, 93) in
  let v26 = w(v25, 126, 125) in
  v26;

// c31: exp=0 (globalDependencies int elem)
fn load_c31(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 68) in
  let v9 = w(v8, 109, 101) in
  let v10 = w(v9, 110, 112) in
  let v11 = w(v10, 111, 101) in
  let v12 = w(v11, 112, 110) in
  let v13 = w(v12, 113, 100) in
  let v14 = w(v13, 114, 101) in
  let v15 = w(v14, 115, 110) in
  let v16 = w(v15, 116, 99) in
  let v17 = w(v16, 117, 105) in
  let v18 = w(v17, 118, 101) in
  let v19 = w(v18, 119, 115) in
  let v20 = w(v19, 120, 34) in
  let v21 = w(v20, 121, 58) in
  let v22 = w(v21, 122, 91) in
  let v23 = w(v22, 123, 49) in
  let v24 = w(v23, 124, 50) in
  let v25 = w(v24, 125, 51) in
  let v26 = w(v25, 126, 93) in
  let v27 = w(v26, 127, 125) in
  v27;

// c32: exp=0 (globalEnv string)
fn load_c32(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 34) in
  let v14 = w(v13, 114, 67) in
  let v15 = w(v14, 115, 73) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 125) in
  v17;

// c33: exp=0 (globalEnv empty elem)
fn load_c33(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 91) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 34) in
  let v16 = w(v15, 116, 93) in
  let v17 = w(v16, 117, 125) in
  v17;

// c34: exp=0 (globalEnv bool elem)
fn load_c34(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 103) in
  let v3 = w(v2, 103, 108) in
  let v4 = w(v3, 104, 111) in
  let v5 = w(v4, 105, 98) in
  let v6 = w(v5, 106, 97) in
  let v7 = w(v6, 107, 108) in
  let v8 = w(v7, 108, 69) in
  let v9 = w(v8, 109, 110) in
  let v10 = w(v9, 110, 118) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 91) in
  let v14 = w(v13, 114, 116) in
  let v15 = w(v14, 115, 114) in
  let v16 = w(v15, 116, 117) in
  let v17 = w(v16, 117, 101) in
  let v18 = w(v17, 118, 93) in
  let v19 = w(v18, 119, 125) in
  v19;

// c35: exp=0 (tasks array)
fn load_c35(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 91) in
  let v10 = w(v9, 110, 93) in
  let v11 = w(v10, 111, 125) in
  v11;

// c36: exp=0 (tasks empty task name)
fn load_c36(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 34) in
  let v12 = w(v11, 112, 58) in
  let v13 = w(v12, 113, 123) in
  let v14 = w(v13, 114, 125) in
  let v15 = w(v14, 115, 125) in
  let v16 = w(v15, 116, 125) in
  v16;

// c37: exp=0 (tasks entry not obj)
fn load_c37(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 116) in
  let v19 = w(v18, 119, 114) in
  let v20 = w(v19, 120, 117) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 125) in
  let v23 = w(v22, 123, 125) in
  v23;

// c38: exp=0 (unknown task key)
fn load_c38(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 117) in
  let v21 = w(v20, 121, 110) in
  let v22 = w(v21, 122, 107) in
  let v23 = w(v22, 123, 110) in
  let v24 = w(v23, 124, 111) in
  let v25 = w(v24, 125, 119) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 58) in
  let v29 = w(v28, 129, 49) in
  let v30 = w(v29, 130, 125) in
  let v31 = w(v30, 131, 125) in
  let v32 = w(v31, 132, 125) in
  v32;

// c39: exp=0 (dependsOn not array)
fn load_c39(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 110) in
  let v25 = w(v24, 125, 100) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 79) in
  let v28 = w(v27, 128, 110) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 58) in
  let v31 = w(v30, 131, 34) in
  let v32 = w(v31, 132, 94) in
  let v33 = w(v32, 133, 98) in
  let v34 = w(v33, 134, 117) in
  let v35 = w(v34, 135, 105) in
  let v36 = w(v35, 136, 108) in
  let v37 = w(v36, 137, 100) in
  let v38 = w(v37, 138, 34) in
  let v39 = w(v38, 139, 125) in
  let v40 = w(v39, 140, 125) in
  let v41 = w(v40, 141, 125) in
  v41;

// c40: exp=0 (dependsOn empty elem)
fn load_c40(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 100) in
  let v21 = w(v20, 121, 101) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 101) in
  let v24 = w(v23, 124, 110) in
  let v25 = w(v24, 125, 100) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 79) in
  let v28 = w(v27, 128, 110) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 58) in
  let v31 = w(v30, 131, 91) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 34) in
  let v34 = w(v33, 134, 93) in
  let v35 = w(v34, 135, 125) in
  let v36 = w(v35, 136, 125) in
  let v37 = w(v36, 137, 125) in
  v37;

// c41: exp=0 (outputs int elem)
fn load_c41(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 111) in
  let v21 = w(v20, 121, 117) in
  let v22 = w(v21, 122, 116) in
  let v23 = w(v22, 123, 112) in
  let v24 = w(v23, 124, 117) in
  let v25 = w(v24, 125, 116) in
  let v26 = w(v25, 126, 115) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 58) in
  let v29 = w(v28, 129, 91) in
  let v30 = w(v29, 130, 49) in
  let v31 = w(v30, 131, 50) in
  let v32 = w(v31, 132, 51) in
  let v33 = w(v32, 133, 93) in
  let v34 = w(v33, 134, 125) in
  let v35 = w(v34, 135, 125) in
  let v36 = w(v35, 136, 125) in
  v36;

// c42: exp=0 (inputs empty elem)
fn load_c42(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 105) in
  let v21 = w(v20, 121, 110) in
  let v22 = w(v21, 122, 112) in
  let v23 = w(v22, 123, 117) in
  let v24 = w(v23, 124, 116) in
  let v25 = w(v24, 125, 115) in
  let v26 = w(v25, 126, 34) in
  let v27 = w(v26, 127, 58) in
  let v28 = w(v27, 128, 91) in
  let v29 = w(v28, 129, 34) in
  let v30 = w(v29, 130, 34) in
  let v31 = w(v30, 131, 93) in
  let v32 = w(v31, 132, 125) in
  let v33 = w(v32, 133, 125) in
  let v34 = w(v33, 134, 125) in
  v34;

// c43: exp=0 (cache string)
fn load_c43(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 97) in
  let v22 = w(v21, 122, 99) in
  let v23 = w(v22, 123, 104) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 34) in
  let v28 = w(v27, 128, 116) in
  let v29 = w(v28, 129, 114) in
  let v30 = w(v29, 130, 117) in
  let v31 = w(v30, 131, 101) in
  let v32 = w(v31, 132, 34) in
  let v33 = w(v32, 133, 125) in
  let v34 = w(v33, 134, 125) in
  let v35 = w(v34, 135, 125) in
  v35;

// c44: exp=0 (cache int)
fn load_c44(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 34) in
  let v20 = w(v19, 120, 99) in
  let v21 = w(v20, 121, 97) in
  let v22 = w(v21, 122, 99) in
  let v23 = w(v22, 123, 104) in
  let v24 = w(v23, 124, 101) in
  let v25 = w(v24, 125, 34) in
  let v26 = w(v25, 126, 58) in
  let v27 = w(v26, 127, 49) in
  let v28 = w(v27, 128, 125) in
  let v29 = w(v28, 129, 125) in
  let v30 = w(v29, 130, 125) in
  v30;

// c45: exp=0 (persistent null)
fn load_c45(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 100) in
  let v12 = w(v11, 112, 101) in
  let v13 = w(v12, 113, 118) in
  let v14 = w(v13, 114, 34) in
  let v15 = w(v14, 115, 58) in
  let v16 = w(v15, 116, 123) in
  let v17 = w(v16, 117, 34) in
  let v18 = w(v17, 118, 112) in
  let v19 = w(v18, 119, 101) in
  let v20 = w(v19, 120, 114) in
  let v21 = w(v20, 121, 115) in
  let v22 = w(v21, 122, 105) in
  let v23 = w(v22, 123, 115) in
  let v24 = w(v23, 124, 116) in
  let v25 = w(v24, 125, 101) in
  let v26 = w(v25, 126, 110) in
  let v27 = w(v26, 127, 116) in
  let v28 = w(v27, 128, 34) in
  let v29 = w(v28, 129, 58) in
  let v30 = w(v29, 130, 110) in
  let v31 = w(v30, 131, 117) in
  let v32 = w(v31, 132, 108) in
  let v33 = w(v32, 133, 108) in
  let v34 = w(v33, 134, 125) in
  let v35 = w(v34, 135, 125) in
  let v36 = w(v35, 136, 125) in
  v36;

// c46: exp=0 (trailing comma)
fn load_c46(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 125) in
  let v11 = w(v10, 111, 44) in
  let v12 = w(v11, 112, 125) in
  v12;

// c47: exp=0 (control byte)
fn load_c47(s:ints) -> ints =
  let v0 = w(s, 100, 123) in
  let v1 = w(v0, 101, 34) in
  let v2 = w(v1, 102, 116) in
  let v3 = w(v2, 103, 97) in
  let v4 = w(v3, 104, 115) in
  let v5 = w(v4, 105, 107) in
  let v6 = w(v5, 106, 115) in
  let v7 = w(v6, 107, 34) in
  let v8 = w(v7, 108, 58) in
  let v9 = w(v8, 109, 123) in
  let v10 = w(v9, 110, 34) in
  let v11 = w(v10, 111, 98) in
  let v12 = w(v11, 112, 117) in
  let v13 = w(v12, 113, 105) in
  let v14 = w(v13, 114, 108) in
  let v15 = w(v14, 115, 100) in
  let v16 = w(v15, 116, 34) in
  let v17 = w(v16, 117, 58) in
  let v18 = w(v17, 118, 123) in
  let v19 = w(v18, 119, 125) in
  let v20 = w(v19, 120, 125) in
  let v21 = w(v20, 121, 1) in
  v21;

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 45, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 41, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 25, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 36, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 16, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 12, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 22, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 44, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 54, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 46, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 34, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 35, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 37, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 51, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 15, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 69, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 48, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 42, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 75, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 128, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 23, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 31, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 29, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 14, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 15, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 28, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 27, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 28, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 18, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 18, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 20, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 12, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 17, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 24, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 33, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 42, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 38, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 37, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 35, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 36, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 31, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 37, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 13, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 22, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
