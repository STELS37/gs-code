// dprint_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc validator for dprint dprint.json configuration.
// Strict RFC 8259 root object (>=1 key), balanced {}/[] (depth <= 16),
// allowlisted top-level keys ($schema, lineWidth, indentWidth, useTabs, newLineKind,
// includes, excludes, plugins, extends, typescript, json, markdown, toml, incremental),
// 14-bit duplicate key mask, trailing-comma & control-byte rejection (< 0x20).
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=lit_val,
//   83=str_role, 84=lit_bad, 85=lit_neg
// Input: 100..299, stack: 310..326 (1=obj, 2=arr), str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn key_bit(tk:int) -> int =
  (tk == 1) ? 1 : (tk == 2) ? 2 : (tk == 3) ? 4 : (tk == 4) ? 8 :
  (tk == 5) ? 16 : (tk == 6) ? 32 : (tk == 7) ? 64 : (tk == 8) ? 128 :
  (tk == 9) ? 256 : (tk == 10) ? 512 : (tk == 11) ? 1024 : (tk == 12) ? 2048 :
  (tk == 13) ? 4096 : (tk == 14) ? 8192 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn top_key_kind(s:ints, n:int) -> int =
  (n == 7 && r(s,340)==36 && r(s,341)==115 && r(s,342)==99 && r(s,343)==104 && r(s,344)==101 && r(s,345)==109 && r(s,346)==97) ? 1 :
  (n == 9 && r(s,340)==108 && r(s,341)==105 && r(s,342)==110 && r(s,343)==101 && r(s,344)==87 && r(s,345)==105 && r(s,346)==100 && r(s,347)==116 && r(s,348)==104) ? 2 :
  (n == 11 && r(s,340)==105 && r(s,341)==110 && r(s,342)==100 && r(s,343)==101 && r(s,344)==110 && r(s,345)==116 && r(s,346)==87 && r(s,347)==105 && r(s,348)==100 && r(s,349)==116 && r(s,350)==104) ? 3 :
  (n == 7 && r(s,340)==117 && r(s,341)==115 && r(s,342)==101 && r(s,343)==84 && r(s,344)==97 && r(s,345)==98 && r(s,346)==115) ? 4 :
  (n == 11 && r(s,340)==110 && r(s,341)==101 && r(s,342)==119 && r(s,343)==76 && r(s,344)==105 && r(s,345)==110 && r(s,346)==101 && r(s,347)==75 && r(s,348)==105 && r(s,349)==110 && r(s,350)==100) ? 5 :
  (n == 8 && r(s,340)==105 && r(s,341)==110 && r(s,342)==99 && r(s,343)==108 && r(s,344)==117 && r(s,345)==100 && r(s,346)==101 && r(s,347)==115) ? 6 :
  (n == 8 && r(s,340)==101 && r(s,341)==120 && r(s,342)==99 && r(s,343)==108 && r(s,344)==117 && r(s,345)==100 && r(s,346)==101 && r(s,347)==115) ? 7 :
  (n == 7 && r(s,340)==112 && r(s,341)==108 && r(s,342)==117 && r(s,343)==103 && r(s,344)==105 && r(s,345)==110 && r(s,346)==115) ? 8 :
  (n == 7 && r(s,340)==101 && r(s,341)==120 && r(s,342)==116 && r(s,343)==101 && r(s,344)==110 && r(s,345)==100 && r(s,346)==115) ? 9 :
  (n == 10 && r(s,340)==116 && r(s,341)==121 && r(s,342)==112 && r(s,343)==101 && r(s,344)==115 && r(s,345)==99 && r(s,346)==114 && r(s,347)==105 && r(s,348)==112 && r(s,349)==116) ? 10 :
  (n == 4 && r(s,340)==106 && r(s,341)==115 && r(s,342)==111 && r(s,343)==110) ? 11 :
  (n == 8 && r(s,340)==109 && r(s,341)==97 && r(s,342)==114 && r(s,343)==107 && r(s,344)==100 && r(s,345)==111 && r(s,346)==119 && r(s,347)==110) ? 12 :
  (n == 4 && r(s,340)==116 && r(s,341)==111 && r(s,342)==109 && r(s,343)==108) ? 13 :
  (n == 11 && r(s,340)==105 && r(s,341)==110 && r(s,342)==99 && r(s,343)==114 && r(s,344)==101 && r(s,345)==109 && r(s,346)==101 && r(s,347)==110 && r(s,348)==116 && r(s,349)==97 && r(s,350)==108) ? 14 :
  0;

fn str_eq_nl(s:ints, n:int) -> int =
  ((n == 4 && r(s,340)==97 && r(s,341)==117 && r(s,342)==116 && r(s,343)==111) || (n == 2 && r(s,340)==108 && r(s,341)==102) || (n == 4 && r(s,340)==99 && r(s,341)==114 && r(s,342)==108 && r(s,343)==102) || (n == 6 && r(s,340)==115 && r(s,341)==121 && r(s,342)==115 && r(s,343)==116 && r(s,344)==101 && r(s,345)==109)) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) || (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn is_bool_key(sec:int) -> int = (sec == 4 || sec == 14) ? 1 : 0;
fn is_arr_key(sec:int) -> int = (sec == 6 || sec == 7 || sec == 8 || sec == 9) ? 1 : 0;
fn is_obj_key(sec:int) -> int = (sec >= 10 && sec <= 13) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let lv = r(s, 82) in
  let lbad = r(s, 84) in
  let lneg = r(s, 85) in
  let isb = lit_is_bool(s, n) in
  let isint = (n > 0 && lbad == 0 && lneg == 0) ? 1 : 0 in
  let ok_top = (d != 1) ? ((is_obj_key(sec) == 1) ? 1 : 0) :
    (is_bool_key(sec) == 1) ? isb :
    (sec == 2) ? ((isint == 1 && lv >= 20 && lv <= 500) ? 1 : 0) :
    (sec == 3) ? ((isint == 1 && lv >= 1 && lv <= 16) ? 1 : 0) :
    0 in
  let s1 = (ok_top == 1 && (isb == 1 || isint == 1)) ? s : set_err(s, 6) in
  let s2 = w(s1, 79, 0) in
  let s3 = w(s2, 82, 0) in
  let s4 = w(s3, 84, 0) in
  let s5 = w(s4, 85, 0) in
  w(s5, 78, 5);

fn close_str(s:ints) -> ints =
  let role = r(s, 83) in
  let n = r(s, 77) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  let s0 = w(s, 75, 0) in
  let s1 = w(s0, 76, 0) in
  (role == 1 && d == 1) ?
    let tk = top_key_kind(s1, n) in
    let bit = key_bit(tk) in
    let seen = r(s1, 80) in
    let dup = (bit != 0 && ((seen / bit) % 2) == 1) ? 1 : 0 in
    let se = (tk == 0) ? set_err(s1, 2) : (dup == 1) ? set_err(s1, 3) : s1 in
    let sk = w(se, 74, r(se, 74) + 1) in
    let sm = (tk != 0 && dup == 0) ? w(sk, 80, seen + bit) : sk in
    let ss = w(sm, 81, tk) in
    w(ss, 78, 3)
  : (role == 1) ?
    let se = (n == 0) ? set_err(s1, 4) : s1 in
    w(se, 78, 3)
  : (role == 2 && d == 1) ?
    let ok = (sec == 5) ? str_eq_nl(s1, n) : ((sec == 1 || sec == 9) && n > 0) ? 1 : 0 in
    let se = (ok == 1) ? s1 : set_err(s1, 5) in
    w(se, 78, 5)
  : (role == 2 && d == 2 && r(s1, 310 + d) == 2 && is_arr_key(sec) == 1) ?
    let se = (n > 0) ? s1 : set_err(s1, 5) in
    w(se, 78, 5)
  : (role == 2 && d >= 2 && is_obj_key(sec) == 1) ?
    w(s1, 78, 5)
  : w(set_err(s1, 5), 78, 5);

fn step_str(s:ints, c:int) -> ints =
  let esc = r(s, 76) in
  (c < 32) ? set_err(s, 9) :
  (esc == 1) ?
    let n = r(s, 77) in
    let s1 = (n < 40) ? w(s, 340 + n, c) : s in
    let s2 = w(s1, 77, n + 1) in
    w(s2, 76, 0)
  : (c == 92) ? w(s, 76, 1)
  : (c == 34) ? close_str(s)
  : let n = r(s, 77) in
    let s1 = (n < 40) ? w(s, 340 + n, c) : s in
    w(s1, 77, n + 1);

fn push_frame(s:ints, kind:int, nxt_st:int) -> ints =
  let d = r(s, 72) in
  (d >= 16) ? set_err(s, 8) :
  let nd = d + 1 in
  let s1 = w(s, 310 + nd, kind) in
  let s2 = w(s1, 72, nd) in
  w(s2, 78, nxt_st);

fn pop_frame(s:ints, kind:int) -> ints =
  let s0 = finish_lit(s) in
  let st = r(s0, 78) in
  let d = r(s0, 72) in
  (d <= 0 || r(s0, 310 + d) != kind) ? set_err(s0, 7) :
  (st == 2 || st == 3 || st == 4 || st == 9) ? set_err(s0, 7) :
  let nd = d - 1 in
  let s1 = w(s0, 72, nd) in
  w(s1, 78, (nd == 0) ? 6 : 5);

fn step_non_str(s:ints, c:int) -> ints =
  let isw = is_ws(c) in
  (isw == 1) ? finish_lit(s) :
  (c < 32) ? set_err(s, 9) :
  let st0 = r(s, 78) in
  let d = r(s, 72) in
  let sec = r(s, 81) in
  (st0 == 6) ? set_err(s, 10) :
  (st0 == 0) ? ((c == 123) ? push_frame(s, 1, 1) : set_err(s, 1)) :
  (c == 123) ?
    ((st0 == 4 && is_obj_key(sec) == 1) ? push_frame(s, 1, 1) : set_err(s, 5)) :
  (c == 125) ? pop_frame(s, 1) :
  (c == 91) ?
    ((st0 == 4 && d == 1 && is_arr_key(sec) == 1) ? push_frame(s, 2, 7) : set_err(s, 5)) :
  (c == 93) ? pop_frame(s, 2) :
  (c == 58) ? ((st0 == 3) ? w(s, 78, 4) : set_err(s, 7)) :
  (c == 44) ?
    let s0 = finish_lit(s) in
    let st1 = r(s0, 78) in
    let fkind = (d > 0) ? r(s0, 310 + d) : 0 in
    ((st1 == 5) ? w(s0, 78, (fkind == 2) ? 9 : 2) : set_err(s0, 7)) :
  (c == 34) ?
    let role = (st0 == 1 || st0 == 2) ? 1 : (st0 == 4 || st0 == 7 || st0 == 9) ? 2 : 0 in
    (role == 0) ? set_err(s, 7) :
    let s1 = w(s, 75, 1) in
    let s2 = w(s1, 76, 0) in
    let s3 = w(s2, 77, 0) in
    w(s3, 83, role)
  :
    ((st0 == 4 || st0 == 7 || st0 == 8 || st0 == 9) ?
      let s1 = (st0 != 8) ? w(w(w(w(w(s, 78, 8), 79, 0), 82, 0), 84, 0), 85, 0) : s in
      let n = r(s1, 79) in
      let s2 = (n < 20) ? w(s1, 390 + n, c) : s1 in
      let s3 = w(s2, 79, n + 1) in
      (c == 45) ? w(s3, 85, 1) : (is_dig(c) == 1) ? w(s3, 82, r(s3, 82) * 10 + (c - 48)) : w(s3, 84, 1)
    : set_err(s, 7));

fn parse_step(s:ints, i:int) -> ints =
  (r(s, 71) != 0) ? s :
  let c = r(s, 100 + i) in
  (r(s, 75) == 1) ? step_str(s, c) : step_non_str(s, c);

fn reset_state(s:ints, n:int) -> ints =
  let s1 = w(s, 70, n) in
  let s2 = w(s1, 71, 0) in
  let s3 = w(s2, 72, 0) in
  let s4 = w(s3, 73, 0) in
  let s5 = w(s4, 74, 0) in
  let s6 = w(s5, 75, 0) in
  let s7 = w(s6, 76, 0) in
  let s8 = w(s7, 77, 0) in
  let s9 = w(s8, 78, 0) in
  let s10 = w(s9, 79, 0) in
  let s11 = w(s10, 80, 0) in
  let s12 = w(s11, 81, 0) in
  let s13 = w(s12, 82, 0) in
  let s14 = w(s13, 83, 0) in
  let s15 = w(s14, 84, 0) in
  w(s15, 85, 0);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s0 = reset_state(s, n) in
  let s1 = iterate(parse_step, n, s0) in
  let s2 = (r(s1, 71) == 0 && (r(s1, 75) != 0 || r(s1, 72) != 0 || r(s1, 78) != 6 || r(s1, 74) < 1)) ? set_err(s1, 11) : s1 in
  let got = (r(s2, 71) == 0) ? 1 : 0 in
  w(s2, idx, (got == exp) ? 1 : 0);

fn load_c0(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 36) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 104) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 109) in
  let a8 = w(a7, 108, 97) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 104) in
  let a13 = w(a12, 113, 116) in
  let a14 = w(a13, 114, 116) in
  let a15 = w(a14, 115, 112) in
  let a16 = w(a15, 116, 115) in
  let a17 = w(a16, 117, 58) in
  let a18 = w(a17, 118, 47) in
  let a19 = w(a18, 119, 47) in
  let a20 = w(a19, 120, 100) in
  let a21 = w(a20, 121, 112) in
  let a22 = w(a21, 122, 114) in
  let a23 = w(a22, 123, 105) in
  let a24 = w(a23, 124, 110) in
  let a25 = w(a24, 125, 116) in
  let a26 = w(a25, 126, 46) in
  let a27 = w(a26, 127, 100) in
  let a28 = w(a27, 128, 101) in
  let a29 = w(a28, 129, 118) in
  let a30 = w(a29, 130, 47) in
  let a31 = w(a30, 131, 115) in
  let a32 = w(a31, 132, 99) in
  let a33 = w(a32, 133, 104) in
  let a34 = w(a33, 134, 101) in
  let a35 = w(a34, 135, 109) in
  let a36 = w(a35, 136, 97) in
  let a37 = w(a36, 137, 115) in
  let a38 = w(a37, 138, 47) in
  let a39 = w(a38, 139, 118) in
  let a40 = w(a39, 140, 48) in
  let a41 = w(a40, 141, 46) in
  let a42 = w(a41, 142, 106) in
  let a43 = w(a42, 143, 115) in
  let a44 = w(a43, 144, 111) in
  let a45 = w(a44, 145, 110) in
  let a46 = w(a45, 146, 34) in
  let a47 = w(a46, 147, 125) in
  a47;
fn load_c1(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 49) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 48) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c2(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 50) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c3(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 53) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 48) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c4(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 87) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 100) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 104) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 50) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c5(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 87) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 100) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 104) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 49) in
  let a16 = w(a15, 116, 54) in
  let a17 = w(a16, 117, 125) in
  a17;
fn load_c6(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 84) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 98) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 102) in
  let a12 = w(a11, 112, 97) in
  let a13 = w(a12, 113, 108) in
  let a14 = w(a13, 114, 115) in
  let a15 = w(a14, 115, 101) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c7(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 101) in
  let a4 = w(a3, 104, 119) in
  let a5 = w(a4, 105, 76) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 75) in
  let a10 = w(a9, 110, 105) in
  let a11 = w(a10, 111, 110) in
  let a12 = w(a11, 112, 100) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 108) in
  let a17 = w(a16, 117, 102) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 125) in
  a19;
fn load_c8(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 101) in
  let a4 = w(a3, 104, 119) in
  let a5 = w(a4, 105, 76) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 75) in
  let a10 = w(a9, 110, 105) in
  let a11 = w(a10, 111, 110) in
  let a12 = w(a11, 112, 100) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 99) in
  let a17 = w(a16, 117, 114) in
  let a18 = w(a17, 118, 108) in
  let a19 = w(a18, 119, 102) in
  let a20 = w(a19, 120, 34) in
  let a21 = w(a20, 121, 125) in
  a21;
fn load_c9(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 101) in
  let a4 = w(a3, 104, 119) in
  let a5 = w(a4, 105, 76) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 75) in
  let a10 = w(a9, 110, 105) in
  let a11 = w(a10, 111, 110) in
  let a12 = w(a11, 112, 100) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 97) in
  let a17 = w(a16, 117, 117) in
  let a18 = w(a17, 118, 116) in
  let a19 = w(a18, 119, 111) in
  let a20 = w(a19, 120, 34) in
  let a21 = w(a20, 121, 125) in
  a21;
fn load_c10(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 101) in
  let a4 = w(a3, 104, 119) in
  let a5 = w(a4, 105, 76) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 75) in
  let a10 = w(a9, 110, 105) in
  let a11 = w(a10, 111, 110) in
  let a12 = w(a11, 112, 100) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 115) in
  let a17 = w(a16, 117, 121) in
  let a18 = w(a17, 118, 115) in
  let a19 = w(a18, 119, 116) in
  let a20 = w(a19, 120, 101) in
  let a21 = w(a20, 121, 109) in
  let a22 = w(a21, 122, 34) in
  let a23 = w(a22, 123, 125) in
  a23;
fn load_c11(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 117) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 115) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 91) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 42) in
  let a15 = w(a14, 115, 42) in
  let a16 = w(a15, 116, 47) in
  let a17 = w(a16, 117, 42) in
  let a18 = w(a17, 118, 46) in
  let a19 = w(a18, 119, 116) in
  let a20 = w(a19, 120, 115) in
  let a21 = w(a20, 121, 34) in
  let a22 = w(a21, 122, 93) in
  let a23 = w(a22, 123, 125) in
  a23;
fn load_c12(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 117) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 115) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 91) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 42) in
  let a15 = w(a14, 115, 42) in
  let a16 = w(a15, 116, 47) in
  let a17 = w(a16, 117, 100) in
  let a18 = w(a17, 118, 105) in
  let a19 = w(a18, 119, 115) in
  let a20 = w(a19, 120, 116) in
  let a21 = w(a20, 121, 47) in
  let a22 = w(a21, 122, 42) in
  let a23 = w(a22, 123, 42) in
  let a24 = w(a23, 124, 34) in
  let a25 = w(a24, 125, 93) in
  let a26 = w(a25, 126, 125) in
  a26;
fn load_c13(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 112) in
  let a3 = w(a2, 103, 108) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 103) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 91) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 104) in
  let a14 = w(a13, 114, 116) in
  let a15 = w(a14, 115, 116) in
  let a16 = w(a15, 116, 112) in
  let a17 = w(a16, 117, 115) in
  let a18 = w(a17, 118, 58) in
  let a19 = w(a18, 119, 47) in
  let a20 = w(a19, 120, 47) in
  let a21 = w(a20, 121, 112) in
  let a22 = w(a21, 122, 108) in
  let a23 = w(a22, 123, 117) in
  let a24 = w(a23, 124, 103) in
  let a25 = w(a24, 125, 105) in
  let a26 = w(a25, 126, 110) in
  let a27 = w(a26, 127, 115) in
  let a28 = w(a27, 128, 46) in
  let a29 = w(a28, 129, 100) in
  let a30 = w(a29, 130, 112) in
  let a31 = w(a30, 131, 114) in
  let a32 = w(a31, 132, 105) in
  let a33 = w(a32, 133, 110) in
  let a34 = w(a33, 134, 116) in
  let a35 = w(a34, 135, 46) in
  let a36 = w(a35, 136, 100) in
  let a37 = w(a36, 137, 101) in
  let a38 = w(a37, 138, 118) in
  let a39 = w(a38, 139, 47) in
  let a40 = w(a39, 140, 106) in
  let a41 = w(a40, 141, 115) in
  let a42 = w(a41, 142, 111) in
  let a43 = w(a42, 143, 110) in
  let a44 = w(a43, 144, 46) in
  let a45 = w(a44, 145, 119) in
  let a46 = w(a45, 146, 97) in
  let a47 = w(a46, 147, 115) in
  let a48 = w(a47, 148, 109) in
  let a49 = w(a48, 149, 34) in
  let a50 = w(a49, 150, 93) in
  let a51 = w(a50, 151, 125) in
  a51;
fn load_c14(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 116) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 46) in
  let a13 = w(a12, 113, 47) in
  let a14 = w(a13, 114, 98) in
  let a15 = w(a14, 115, 97) in
  let a16 = w(a15, 116, 115) in
  let a17 = w(a16, 117, 101) in
  let a18 = w(a17, 118, 46) in
  let a19 = w(a18, 119, 106) in
  let a20 = w(a19, 120, 115) in
  let a21 = w(a20, 121, 111) in
  let a22 = w(a21, 122, 110) in
  let a23 = w(a22, 123, 34) in
  let a24 = w(a23, 124, 125) in
  a24;
fn load_c15(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 116) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 91) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 46) in
  let a14 = w(a13, 114, 47) in
  let a15 = w(a14, 115, 97) in
  let a16 = w(a15, 116, 46) in
  let a17 = w(a16, 117, 106) in
  let a18 = w(a17, 118, 115) in
  let a19 = w(a18, 119, 111) in
  let a20 = w(a19, 120, 110) in
  let a21 = w(a20, 121, 34) in
  let a22 = w(a21, 122, 44) in
  let a23 = w(a22, 123, 34) in
  let a24 = w(a23, 124, 46) in
  let a25 = w(a24, 125, 47) in
  let a26 = w(a25, 126, 98) in
  let a27 = w(a26, 127, 46) in
  let a28 = w(a27, 128, 106) in
  let a29 = w(a28, 129, 115) in
  let a30 = w(a29, 130, 111) in
  let a31 = w(a30, 131, 110) in
  let a32 = w(a31, 132, 34) in
  let a33 = w(a32, 133, 93) in
  let a34 = w(a33, 134, 125) in
  a34;
fn load_c16(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 116) in
  let a3 = w(a2, 103, 121) in
  let a4 = w(a3, 104, 112) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 115) in
  let a7 = w(a6, 107, 99) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 112) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 58) in
  let a14 = w(a13, 114, 123) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 113) in
  let a17 = w(a16, 117, 117) in
  let a18 = w(a17, 118, 111) in
  let a19 = w(a18, 119, 116) in
  let a20 = w(a19, 120, 101) in
  let a21 = w(a20, 121, 83) in
  let a22 = w(a21, 122, 116) in
  let a23 = w(a22, 123, 121) in
  let a24 = w(a23, 124, 108) in
  let a25 = w(a24, 125, 101) in
  let a26 = w(a25, 126, 34) in
  let a27 = w(a26, 127, 58) in
  let a28 = w(a27, 128, 34) in
  let a29 = w(a28, 129, 112) in
  let a30 = w(a29, 130, 114) in
  let a31 = w(a30, 131, 101) in
  let a32 = w(a31, 132, 102) in
  let a33 = w(a32, 133, 101) in
  let a34 = w(a33, 134, 114) in
  let a35 = w(a34, 135, 83) in
  let a36 = w(a35, 136, 105) in
  let a37 = w(a36, 137, 110) in
  let a38 = w(a37, 138, 103) in
  let a39 = w(a38, 139, 108) in
  let a40 = w(a39, 140, 101) in
  let a41 = w(a40, 141, 34) in
  let a42 = w(a41, 142, 125) in
  let a43 = w(a42, 143, 125) in
  a43;
fn load_c17(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 106) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 110) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 123) in
  let a9 = w(a8, 109, 125) in
  let a10 = w(a9, 110, 44) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 109) in
  let a13 = w(a12, 113, 97) in
  let a14 = w(a13, 114, 114) in
  let a15 = w(a14, 115, 107) in
  let a16 = w(a15, 116, 100) in
  let a17 = w(a16, 117, 111) in
  let a18 = w(a17, 118, 119) in
  let a19 = w(a18, 119, 110) in
  let a20 = w(a19, 120, 34) in
  let a21 = w(a20, 121, 58) in
  let a22 = w(a21, 122, 123) in
  let a23 = w(a22, 123, 125) in
  let a24 = w(a23, 124, 44) in
  let a25 = w(a24, 125, 34) in
  let a26 = w(a25, 126, 116) in
  let a27 = w(a26, 127, 111) in
  let a28 = w(a27, 128, 109) in
  let a29 = w(a28, 129, 108) in
  let a30 = w(a29, 130, 34) in
  let a31 = w(a30, 131, 58) in
  let a32 = w(a31, 132, 123) in
  let a33 = w(a32, 133, 125) in
  let a34 = w(a33, 134, 125) in
  a34;
fn load_c18(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 114) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 109) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 110) in
  let a10 = w(a9, 110, 116) in
  let a11 = w(a10, 111, 97) in
  let a12 = w(a11, 112, 108) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 116) in
  let a16 = w(a15, 116, 114) in
  let a17 = w(a16, 117, 117) in
  let a18 = w(a17, 118, 101) in
  let a19 = w(a18, 119, 125) in
  a19;
fn load_c19(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 56) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 44) in
  let a16 = w(a15, 116, 34) in
  let a17 = w(a16, 117, 105) in
  let a18 = w(a17, 118, 110) in
  let a19 = w(a18, 119, 100) in
  let a20 = w(a19, 120, 101) in
  let a21 = w(a20, 121, 110) in
  let a22 = w(a21, 122, 116) in
  let a23 = w(a22, 123, 87) in
  let a24 = w(a23, 124, 105) in
  let a25 = w(a24, 125, 100) in
  let a26 = w(a25, 126, 116) in
  let a27 = w(a26, 127, 104) in
  let a28 = w(a27, 128, 34) in
  let a29 = w(a28, 129, 58) in
  let a30 = w(a29, 130, 52) in
  let a31 = w(a30, 131, 44) in
  let a32 = w(a31, 132, 34) in
  let a33 = w(a32, 133, 117) in
  let a34 = w(a33, 134, 115) in
  let a35 = w(a34, 135, 101) in
  let a36 = w(a35, 136, 84) in
  let a37 = w(a36, 137, 97) in
  let a38 = w(a37, 138, 98) in
  let a39 = w(a38, 139, 115) in
  let a40 = w(a39, 140, 34) in
  let a41 = w(a40, 141, 58) in
  let a42 = w(a41, 142, 116) in
  let a43 = w(a42, 143, 114) in
  let a44 = w(a43, 144, 117) in
  let a45 = w(a44, 145, 101) in
  let a46 = w(a45, 146, 125) in
  a46;
fn load_c20(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 125) in
  a1;
fn load_c21(s:ints) -> ints =
  let a0 = w(s, 100, 91) in
  let a1 = w(a0, 101, 93) in
  a1;
fn load_c22(s:ints) -> ints =
  let a0 = w(s, 100, 116) in
  let a1 = w(a0, 101, 114) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 101) in
  a3;
fn load_c23(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 107) in
  let a5 = w(a4, 105, 110) in
  let a6 = w(a5, 106, 111) in
  let a7 = w(a6, 107, 119) in
  let a8 = w(a7, 108, 110) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c24(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 84) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 98) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  let a15 = w(a14, 115, 44) in
  let a16 = w(a15, 116, 34) in
  let a17 = w(a16, 117, 117) in
  let a18 = w(a17, 118, 115) in
  let a19 = w(a18, 119, 101) in
  let a20 = w(a19, 120, 84) in
  let a21 = w(a20, 121, 97) in
  let a22 = w(a21, 122, 98) in
  let a23 = w(a22, 123, 115) in
  let a24 = w(a23, 124, 34) in
  let a25 = w(a24, 125, 58) in
  let a26 = w(a25, 126, 102) in
  let a27 = w(a26, 127, 97) in
  let a28 = w(a27, 128, 108) in
  let a29 = w(a28, 129, 115) in
  let a30 = w(a29, 130, 101) in
  let a31 = w(a30, 131, 125) in
  a31;
fn load_c25(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 56) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 44) in
  let a16 = w(a15, 116, 34) in
  let a17 = w(a16, 117, 108) in
  let a18 = w(a17, 118, 105) in
  let a19 = w(a18, 119, 110) in
  let a20 = w(a19, 120, 101) in
  let a21 = w(a20, 121, 87) in
  let a22 = w(a21, 122, 105) in
  let a23 = w(a22, 123, 100) in
  let a24 = w(a23, 124, 116) in
  let a25 = w(a24, 125, 104) in
  let a26 = w(a25, 126, 34) in
  let a27 = w(a26, 127, 58) in
  let a28 = w(a27, 128, 49) in
  let a29 = w(a28, 129, 48) in
  let a30 = w(a29, 130, 48) in
  let a31 = w(a30, 131, 125) in
  a31;
fn load_c26(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 36) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 104) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 109) in
  let a8 = w(a7, 108, 97) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c27(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 49) in
  let a14 = w(a13, 114, 57) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c28(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 53) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 49) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c29(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 108) in
  let a3 = w(a2, 103, 105) in
  let a4 = w(a3, 104, 110) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 87) in
  let a7 = w(a6, 107, 105) in
  let a8 = w(a7, 108, 100) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 104) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 56) in
  let a15 = w(a14, 115, 48) in
  let a16 = w(a15, 116, 34) in
  let a17 = w(a16, 117, 125) in
  a17;
fn load_c30(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 87) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 100) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 104) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 48) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c31(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 87) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 100) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 104) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 49) in
  let a16 = w(a15, 116, 55) in
  let a17 = w(a16, 117, 125) in
  a17;
fn load_c32(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 84) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 98) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 110) in
  let a13 = w(a12, 113, 111) in
  let a14 = w(a13, 114, 34) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c33(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 101) in
  let a4 = w(a3, 104, 119) in
  let a5 = w(a4, 105, 76) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 75) in
  let a10 = w(a9, 110, 105) in
  let a11 = w(a10, 111, 110) in
  let a12 = w(a11, 112, 100) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 99) in
  let a17 = w(a16, 117, 114) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 125) in
  a19;
fn load_c34(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 117) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 115) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 42) in
  let a14 = w(a13, 114, 46) in
  let a15 = w(a14, 115, 116) in
  let a16 = w(a15, 116, 115) in
  let a17 = w(a16, 117, 34) in
  let a18 = w(a17, 118, 125) in
  a18;
fn load_c35(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 117) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 115) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 91) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 34) in
  let a15 = w(a14, 115, 93) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c36(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 117) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 115) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 91) in
  let a13 = w(a12, 113, 49) in
  let a14 = w(a13, 114, 50) in
  let a15 = w(a14, 115, 51) in
  let a16 = w(a15, 116, 93) in
  let a17 = w(a16, 117, 125) in
  a17;
fn load_c37(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 112) in
  let a3 = w(a2, 103, 108) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 103) in
  let a6 = w(a5, 106, 105) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 112) in
  let a13 = w(a12, 113, 46) in
  let a14 = w(a13, 114, 119) in
  let a15 = w(a14, 115, 97) in
  let a16 = w(a15, 116, 115) in
  let a17 = w(a16, 117, 109) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 125) in
  a19;
fn load_c38(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 116) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c39(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 120) in
  let a4 = w(a3, 104, 116) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 91) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 93) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c40(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 116) in
  let a3 = w(a2, 103, 121) in
  let a4 = w(a3, 104, 112) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 115) in
  let a7 = w(a6, 107, 99) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 105) in
  let a10 = w(a9, 110, 112) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 58) in
  let a14 = w(a13, 114, 116) in
  let a15 = w(a14, 115, 114) in
  let a16 = w(a15, 116, 117) in
  let a17 = w(a16, 117, 101) in
  let a18 = w(a17, 118, 125) in
  a18;
fn load_c41(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 106) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 110) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 91) in
  let a9 = w(a8, 109, 93) in
  let a10 = w(a9, 110, 125) in
  a10;
fn load_c42(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 109) in
  let a3 = w(a2, 103, 97) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 107) in
  let a6 = w(a5, 106, 100) in
  let a7 = w(a6, 107, 111) in
  let a8 = w(a7, 108, 119) in
  let a9 = w(a8, 109, 110) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 120) in
  let a14 = w(a13, 114, 34) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c43(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 116) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 109) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 49) in
  let a9 = w(a8, 109, 125) in
  a9;
fn load_c44(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 114) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 109) in
  let a8 = w(a7, 108, 101) in
  let a9 = w(a8, 109, 110) in
  let a10 = w(a9, 110, 116) in
  let a11 = w(a10, 111, 97) in
  let a12 = w(a11, 112, 108) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 58) in
  let a15 = w(a14, 115, 48) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c45(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 84) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 98) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  let a15 = w(a14, 115, 44) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c46(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 84) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 98) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  a14;
fn load_c47(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 36) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 99) in
  let a5 = w(a4, 105, 104) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 109) in
  let a8 = w(a7, 108, 97) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 97) in
  let a13 = w(a12, 113, 1) in
  let a14 = w(a13, 114, 98) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));

fn main(s0:ints) -> ints =
  let l0 = load_c0(s0) in
  let r0 = run_case(l0, 0, 48, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 17, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 16, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 17, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 17, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 18, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 17, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 20, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 22, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 22, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 24, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 24, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 27, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 52, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 25, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 35, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 44, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 35, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 20, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 47, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 2, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 4, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 32, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 32, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 14, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 17, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 18, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 17, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 18, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 16, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 20, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 19, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 17, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 18, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 20, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 14, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 16, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 19, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 11, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 16, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 10, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 17, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 17, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 15, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 17, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
