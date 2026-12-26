// jshintrc_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc validator for JSHint .jshintrc JSON configuration.
// Strict RFC 8259 root object (>=1 key), balanced {}/[] (depth <= 16),
// allowlisted top-level keys (esversion, node, browser, undef, unused, strict,
// curly, eqeqeq, indent, maxlen, quotmark, asi, globals), 13-bit duplicate key mask,
// trailing-comma rejection, and control-byte rejection (< 0x20).
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=seen_mask, 81=sec, 82=lit_val,
//   83=str_role, 84=lit_bad, 85=lit_neg, 86=in_globals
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
  (n == 9 && r(s,340)==101 && r(s,341)==115 && r(s,342)==118 && r(s,343)==101 && r(s,344)==114 && r(s,345)==115 && r(s,346)==105 && r(s,347)==111 && r(s,348)==110) ? 1 :
  (n == 4 && r(s,340)==110 && r(s,341)==111 && r(s,342)==100 && r(s,343)==101) ? 2 :
  (n == 7 && r(s,340)==98 && r(s,341)==114 && r(s,342)==111 && r(s,343)==119 && r(s,344)==115 && r(s,345)==101 && r(s,346)==114) ? 3 :
  (n == 5 && r(s,340)==117 && r(s,341)==110 && r(s,342)==100 && r(s,343)==101 && r(s,344)==102) ? 4 :
  (n == 6 && r(s,340)==117 && r(s,341)==110 && r(s,342)==117 && r(s,343)==115 && r(s,344)==101 && r(s,345)==100) ? 5 :
  (n == 6 && r(s,340)==115 && r(s,341)==116 && r(s,342)==114 && r(s,343)==105 && r(s,344)==99 && r(s,345)==116) ? 6 :
  (n == 5 && r(s,340)==99 && r(s,341)==117 && r(s,342)==114 && r(s,343)==108 && r(s,344)==121) ? 7 :
  (n == 6 && r(s,340)==101 && r(s,341)==113 && r(s,342)==101 && r(s,343)==113 && r(s,344)==101 && r(s,345)==113) ? 8 :
  (n == 6 && r(s,340)==105 && r(s,341)==110 && r(s,342)==100 && r(s,343)==101 && r(s,344)==110 && r(s,345)==116) ? 9 :
  (n == 6 && r(s,340)==109 && r(s,341)==97 && r(s,342)==120 && r(s,343)==108 && r(s,344)==101 && r(s,345)==110) ? 10 :
  (n == 8 && r(s,340)==113 && r(s,341)==117 && r(s,342)==111 && r(s,343)==116 && r(s,344)==109 && r(s,345)==97 && r(s,346)==114 && r(s,347)==107) ? 11 :
  (n == 3 && r(s,340)==97 && r(s,341)==115 && r(s,342)==105) ? 12 :
  (n == 7 && r(s,340)==103 && r(s,341)==108 && r(s,342)==111 && r(s,343)==98 && r(s,344)==97 && r(s,345)==108 && r(s,346)==115) ? 13 :
  0;

fn str_eq_unused(s:ints, n:int) -> int =
  ((n == 4 && r(s,340)==118 && r(s,341)==97 && r(s,342)==114 && r(s,343)==115) || (n == 6 && r(s,340)==115 && r(s,341)==116 && r(s,342)==114 && r(s,343)==105 && r(s,344)==99 && r(s,345)==116)) ? 1 : 0;

fn str_eq_strict(s:ints, n:int) -> int =
  ((n == 6 && r(s,340)==103 && r(s,341)==108 && r(s,342)==111 && r(s,343)==98 && r(s,344)==97 && r(s,345)==108) || (n == 7 && r(s,340)==105 && r(s,341)==109 && r(s,342)==112 && r(s,343)==108 && r(s,344)==105 && r(s,345)==101 && r(s,346)==100)) ? 1 : 0;

fn str_eq_quotmark(s:ints, n:int) -> int =
  ((n == 6 && r(s,340)==115 && r(s,341)==105 && r(s,342)==110 && r(s,343)==103 && r(s,344)==108 && r(s,345)==101) || (n == 6 && r(s,340)==100 && r(s,341)==111 && r(s,342)==117 && r(s,343)==98 && r(s,344)==108 && r(s,345)==101)) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s,390)==116 && r(s,391)==114 && r(s,392)==117 && r(s,393)==101) || (n == 5 && r(s,390)==102 && r(s,391)==97 && r(s,392)==108 && r(s,393)==115 && r(s,394)==101)) ? 1 : 0;

fn valid_esversion(v:int) -> int =
  (v == 3 || (v >= 5 && v <= 13) || (v >= 2015 && v <= 2025)) ? 1 : 0;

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
  let ok_top = (d != 1) ? 1 :
    (sec == 1) ? ((isint == 1 && valid_esversion(lv) == 1) ? 1 : 0) :
    (sec == 2 || sec == 3 || sec == 4 || sec == 5 || sec == 6 || sec == 7 || sec == 8 || sec == 11 || sec == 12) ? isb :
    (sec == 9) ? ((isint == 1 && lv >= 1 && lv <= 16) ? 1 : 0) :
    (sec == 10) ? ((isint == 1 && lv >= 1 && lv <= 500) ? 1 : 0) :
    0 in
  let ok_glob = (d == 2 && r(s, 86) == 1) ? isb : 1 in
  let ok_any = (ok_top == 1 && ok_glob == 1 && (isb == 1 || isint == 1)) ? 1 : 0 in
  let s1 = (ok_any == 1) ? s : set_err(s, 6) in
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
    let sg = w(ss, 86, (tk == 13) ? 1 : 0) in
    w(sg, 78, 3)
  : (role == 1 && d == 2 && r(s1, 86) == 1) ?
    let se = (n == 0) ? set_err(s1, 4) : s1 in
    w(se, 78, 3)
  : (role == 1) ?
    w(s1, 78, 3)
  : (role == 2 && d == 1) ?
    let ok = (sec == 5) ? str_eq_unused(s1, n) :
             (sec == 6) ? str_eq_strict(s1, n) :
             (sec == 11) ? str_eq_quotmark(s1, n) : 0 in
    let se = (ok == 1) ? s1 : set_err(s1, 5) in
    w(se, 78, 5)
  : (role == 2 && d == 2 && r(s1, 86) == 1) ?
    let se = set_err(s1, 6) in
    w(se, 78, 5)
  : w(s1, 78, 5);

// pstate: 0=start, 1=expect_key_or_end, 2=expect_key, 3=expect_colon,
//         4=expect_val, 5=expect_comma_or_end, 6=done, 8=in_lit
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

fn step_ws(s:ints, c:int) -> ints =
  (c == 32 || c == 9 || c == 10 || c == 13) ? finish_lit(s) : s;

fn push_obj(s:ints) -> ints =
  let d = r(s, 72) in
  (d >= 16) ? set_err(s, 8) :
  let nd = d + 1 in
  let s1 = w(s, 310 + nd, 1) in
  let s2 = w(s1, 72, nd) in
  w(s2, 78, 1);

fn pop_obj(s:ints) -> ints =
  let s0 = finish_lit(s) in
  let st = r(s0, 78) in
  let d = r(s0, 72) in
  (d <= 0 || r(s0, 310 + d) != 1) ? set_err(s0, 7) :
  (st == 2 || st == 3 || st == 4) ? set_err(s0, 7) :
  let nd = d - 1 in
  let s1 = w(s0, 72, nd) in
  let s2 = (nd == 1) ? w(s1, 86, 0) : s1 in
  w(s2, 78, (nd == 0) ? 6 : 5);

fn step_non_str(s:ints, c:int) -> ints =
  let isw = is_ws(c) in
  (isw == 1) ? finish_lit(s) :
  (c < 32) ? set_err(s, 9) :
  let st0 = r(s, 78) in
  (st0 == 6) ? set_err(s, 10) :
  (st0 == 0) ? ((c == 123) ? push_obj(s) : set_err(s, 1)) :
  (c == 123) ?
    ((st0 == 4 && r(s, 72) == 1 && r(s, 81) == 13) ? push_obj(s) : set_err(s, 5)) :
  (c == 125) ? pop_obj(s) :
  (c == 91 || c == 93) ? set_err(s, 5) :
  (c == 58) ?
    ((st0 == 3) ? w(s, 78, 4) : set_err(s, 7)) :
  (c == 44) ?
    let s0 = finish_lit(s) in
    let st1 = r(s0, 78) in
    ((st1 == 5) ? w(s0, 78, 2) : set_err(s0, 7)) :
  (c == 34) ?
    let role = (st0 == 1 || st0 == 2) ? 1 : (st0 == 4) ? 2 : 0 in
    (role == 0) ? set_err(s, 7) :
    let s1 = w(s, 75, 1) in
    let s2 = w(s1, 76, 0) in
    let s3 = w(s2, 77, 0) in
    w(s3, 83, role)
  :
    ((st0 == 4 || st0 == 8) ?
      let s1 = (st0 == 4) ? w(w(w(w(w(s, 78, 8), 79, 0), 82, 0), 84, 0), 85, 0) : s in
      let n = r(s1, 79) in
      let s2 = (n < 20) ? w(s1, 390 + n, c) : s1 in
      let s3 = w(s2, 79, n + 1) in
      let s4 = (c == 45) ? w(s3, 85, 1) : (is_dig(c) == 1) ? w(s3, 82, r(s3, 82) * 10 + (c - 48)) : w(s3, 84, 1) in
      s4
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
  let s16 = w(s15, 85, 0) in
  w(s16, 86, 0);

fn run_case(s:ints, idx:int, n:int, exp:int) -> ints =
  let s0 = reset_state(s, n) in
  let s1 = iterate(parse_step, n, s0) in
  let s2 = (r(s1, 71) == 0 && (r(s1, 75) != 0 || r(s1, 72) != 0 || r(s1, 78) != 6 || r(s1, 74) < 1)) ? set_err(s1, 11) : s1 in
  let got = (r(s2, 71) == 0) ? 1 : 0 in
  w(s2, idx, (got == exp) ? 1 : 0);

fn load_c0(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 54) in
  let a14 = w(a13, 114, 125) in
  a14;
fn load_c1(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 51) in
  let a14 = w(a13, 114, 125) in
  a14;
fn load_c2(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 53) in
  let a14 = w(a13, 114, 125) in
  a14;
fn load_c3(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 49) in
  let a14 = w(a13, 114, 49) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c4(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 50) in
  let a14 = w(a13, 114, 48) in
  let a15 = w(a14, 115, 50) in
  let a16 = w(a15, 116, 50) in
  let a17 = w(a16, 117, 125) in
  a17;
fn load_c5(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 116) in
  let a9 = w(a8, 109, 114) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 101) in
  let a12 = w(a11, 112, 125) in
  a12;
fn load_c6(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 98) in
  let a3 = w(a2, 103, 114) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 119) in
  let a6 = w(a5, 106, 115) in
  let a7 = w(a6, 107, 101) in
  let a8 = w(a7, 108, 114) in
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
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 102) in
  let a7 = w(a6, 107, 34) in
  let a8 = w(a7, 108, 58) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 114) in
  let a11 = w(a10, 111, 117) in
  let a12 = w(a11, 112, 101) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c8(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 115) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 116) in
  let a11 = w(a10, 111, 114) in
  let a12 = w(a11, 112, 117) in
  let a13 = w(a12, 113, 101) in
  let a14 = w(a13, 114, 125) in
  a14;
fn load_c9(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 115) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 118) in
  let a12 = w(a11, 112, 97) in
  let a13 = w(a12, 113, 114) in
  let a14 = w(a13, 114, 115) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c10(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 115) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 115) in
  let a12 = w(a11, 112, 116) in
  let a13 = w(a12, 113, 114) in
  let a14 = w(a13, 114, 105) in
  let a15 = w(a14, 115, 99) in
  let a16 = w(a15, 116, 116) in
  let a17 = w(a16, 117, 34) in
  let a18 = w(a17, 118, 125) in
  a18;
fn load_c11(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 115) in
  let a3 = w(a2, 103, 116) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 105) in
  let a6 = w(a5, 106, 99) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 103) in
  let a12 = w(a11, 112, 108) in
  let a13 = w(a12, 113, 111) in
  let a14 = w(a13, 114, 98) in
  let a15 = w(a14, 115, 97) in
  let a16 = w(a15, 116, 108) in
  let a17 = w(a16, 117, 34) in
  let a18 = w(a17, 118, 125) in
  a18;
fn load_c12(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 115) in
  let a3 = w(a2, 103, 116) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 105) in
  let a6 = w(a5, 106, 99) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 105) in
  let a12 = w(a11, 112, 109) in
  let a13 = w(a12, 113, 112) in
  let a14 = w(a13, 114, 108) in
  let a15 = w(a14, 115, 105) in
  let a16 = w(a15, 116, 101) in
  let a17 = w(a16, 117, 100) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 125) in
  a19;
fn load_c13(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 99) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 121) in
  let a7 = w(a6, 107, 34) in
  let a8 = w(a7, 108, 58) in
  let a9 = w(a8, 109, 116) in
  let a10 = w(a9, 110, 114) in
  let a11 = w(a10, 111, 117) in
  let a12 = w(a11, 112, 101) in
  let a13 = w(a12, 113, 44) in
  let a14 = w(a13, 114, 34) in
  let a15 = w(a14, 115, 101) in
  let a16 = w(a15, 116, 113) in
  let a17 = w(a16, 117, 101) in
  let a18 = w(a17, 118, 113) in
  let a19 = w(a18, 119, 101) in
  let a20 = w(a19, 120, 113) in
  let a21 = w(a20, 121, 34) in
  let a22 = w(a21, 122, 58) in
  let a23 = w(a22, 123, 116) in
  let a24 = w(a23, 124, 114) in
  let a25 = w(a24, 125, 117) in
  let a26 = w(a25, 126, 101) in
  let a27 = w(a26, 127, 125) in
  a27;
fn load_c14(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 52) in
  let a11 = w(a10, 111, 125) in
  a11;
fn load_c15(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 109) in
  let a3 = w(a2, 103, 97) in
  let a4 = w(a3, 104, 120) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 49) in
  let a11 = w(a10, 111, 50) in
  let a12 = w(a11, 112, 48) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c16(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 113) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 116) in
  let a6 = w(a5, 106, 109) in
  let a7 = w(a6, 107, 97) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 107) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 115) in
  let a14 = w(a13, 114, 105) in
  let a15 = w(a14, 115, 110) in
  let a16 = w(a15, 116, 103) in
  let a17 = w(a16, 117, 108) in
  let a18 = w(a17, 118, 101) in
  let a19 = w(a18, 119, 34) in
  let a20 = w(a19, 120, 125) in
  a20;
fn load_c17(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 113) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 116) in
  let a6 = w(a5, 106, 109) in
  let a7 = w(a6, 107, 97) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 107) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 100) in
  let a14 = w(a13, 114, 111) in
  let a15 = w(a14, 115, 117) in
  let a16 = w(a15, 116, 98) in
  let a17 = w(a16, 117, 108) in
  let a18 = w(a17, 118, 101) in
  let a19 = w(a18, 119, 34) in
  let a20 = w(a19, 120, 125) in
  a20;
fn load_c18(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 113) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 116) in
  let a6 = w(a5, 106, 109) in
  let a7 = w(a6, 107, 97) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 107) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 116) in
  let a13 = w(a12, 113, 114) in
  let a14 = w(a13, 114, 117) in
  let a15 = w(a14, 115, 101) in
  let a16 = w(a15, 116, 44) in
  let a17 = w(a16, 117, 34) in
  let a18 = w(a17, 118, 97) in
  let a19 = w(a18, 119, 115) in
  let a20 = w(a19, 120, 105) in
  let a21 = w(a20, 121, 34) in
  let a22 = w(a21, 122, 58) in
  let a23 = w(a22, 123, 102) in
  let a24 = w(a23, 124, 97) in
  let a25 = w(a24, 125, 108) in
  let a26 = w(a25, 126, 115) in
  let a27 = w(a26, 127, 101) in
  let a28 = w(a27, 128, 125) in
  a28;
fn load_c19(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 103) in
  let a3 = w(a2, 103, 108) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 98) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 108) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 123) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 106) in
  let a14 = w(a13, 114, 81) in
  let a15 = w(a14, 115, 117) in
  let a16 = w(a15, 116, 101) in
  let a17 = w(a16, 117, 114) in
  let a18 = w(a17, 118, 121) in
  let a19 = w(a18, 119, 34) in
  let a20 = w(a19, 120, 58) in
  let a21 = w(a20, 121, 102) in
  let a22 = w(a21, 122, 97) in
  let a23 = w(a22, 123, 108) in
  let a24 = w(a23, 124, 115) in
  let a25 = w(a24, 125, 101) in
  let a26 = w(a25, 126, 44) in
  let a27 = w(a26, 127, 34) in
  let a28 = w(a27, 128, 97) in
  let a29 = w(a28, 129, 112) in
  let a30 = w(a29, 130, 112) in
  let a31 = w(a30, 131, 34) in
  let a32 = w(a31, 132, 58) in
  let a33 = w(a32, 133, 116) in
  let a34 = w(a33, 134, 114) in
  let a35 = w(a34, 135, 117) in
  let a36 = w(a35, 136, 101) in
  let a37 = w(a36, 137, 125) in
  let a38 = w(a37, 138, 125) in
  a38;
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
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 116) in
  let a9 = w(a8, 109, 114) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 101) in
  let a12 = w(a11, 112, 44) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 110) in
  let a15 = w(a14, 115, 111) in
  let a16 = w(a15, 116, 100) in
  let a17 = w(a16, 117, 101) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 58) in
  let a20 = w(a19, 120, 102) in
  let a21 = w(a20, 121, 97) in
  let a22 = w(a21, 122, 108) in
  let a23 = w(a22, 123, 115) in
  let a24 = w(a23, 124, 101) in
  let a25 = w(a24, 125, 125) in
  a25;
fn load_c25(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 54) in
  let a14 = w(a13, 114, 44) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 101) in
  let a17 = w(a16, 117, 115) in
  let a18 = w(a17, 118, 118) in
  let a19 = w(a18, 119, 101) in
  let a20 = w(a19, 120, 114) in
  let a21 = w(a20, 121, 115) in
  let a22 = w(a21, 122, 105) in
  let a23 = w(a22, 123, 111) in
  let a24 = w(a23, 124, 110) in
  let a25 = w(a24, 125, 34) in
  let a26 = w(a25, 126, 58) in
  let a27 = w(a26, 127, 56) in
  let a28 = w(a27, 128, 125) in
  a28;
fn load_c26(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 52) in
  let a14 = w(a13, 114, 125) in
  a14;
fn load_c27(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 57) in
  let a14 = w(a13, 114, 57) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c28(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 118) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 114) in
  let a7 = w(a6, 107, 115) in
  let a8 = w(a7, 108, 105) in
  let a9 = w(a8, 109, 111) in
  let a10 = w(a9, 110, 110) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 58) in
  let a13 = w(a12, 113, 34) in
  let a14 = w(a13, 114, 54) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c29(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 49) in
  let a9 = w(a8, 109, 125) in
  a9;
fn load_c30(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 98) in
  let a3 = w(a2, 103, 114) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 119) in
  let a6 = w(a5, 106, 115) in
  let a7 = w(a6, 107, 101) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 34) in
  let a12 = w(a11, 112, 121) in
  let a13 = w(a12, 113, 101) in
  let a14 = w(a13, 114, 115) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c31(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 102) in
  let a7 = w(a6, 107, 34) in
  let a8 = w(a7, 108, 58) in
  let a9 = w(a8, 109, 110) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 108) in
  let a12 = w(a11, 112, 108) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c32(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 117) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 117) in
  let a5 = w(a4, 105, 115) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 100) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 97) in
  let a12 = w(a11, 112, 108) in
  let a13 = w(a12, 113, 108) in
  let a14 = w(a13, 114, 34) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c33(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 115) in
  let a3 = w(a2, 103, 116) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 105) in
  let a6 = w(a5, 106, 99) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 97) in
  let a12 = w(a11, 112, 117) in
  let a13 = w(a12, 113, 116) in
  let a14 = w(a13, 114, 111) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c34(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 99) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 121) in
  let a7 = w(a6, 107, 34) in
  let a8 = w(a7, 108, 58) in
  let a9 = w(a8, 109, 48) in
  let a10 = w(a9, 110, 125) in
  a10;
fn load_c35(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 101) in
  let a3 = w(a2, 103, 113) in
  let a4 = w(a3, 104, 101) in
  let a5 = w(a4, 105, 113) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 113) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  let a15 = w(a14, 115, 34) in
  let a16 = w(a15, 116, 125) in
  a16;
fn load_c36(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 48) in
  let a11 = w(a10, 111, 125) in
  a11;
fn load_c37(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 105) in
  let a3 = w(a2, 103, 110) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 110) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 49) in
  let a11 = w(a10, 111, 55) in
  let a12 = w(a11, 112, 125) in
  a12;
fn load_c38(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 109) in
  let a3 = w(a2, 103, 97) in
  let a4 = w(a3, 104, 120) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 48) in
  let a11 = w(a10, 111, 125) in
  a11;
fn load_c39(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 109) in
  let a3 = w(a2, 103, 97) in
  let a4 = w(a3, 104, 120) in
  let a5 = w(a4, 105, 108) in
  let a6 = w(a5, 106, 101) in
  let a7 = w(a6, 107, 110) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 53) in
  let a11 = w(a10, 111, 48) in
  let a12 = w(a11, 112, 49) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c40(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 113) in
  let a3 = w(a2, 103, 117) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 116) in
  let a6 = w(a5, 106, 109) in
  let a7 = w(a6, 107, 97) in
  let a8 = w(a7, 108, 114) in
  let a9 = w(a8, 109, 107) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 58) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 98) in
  let a14 = w(a13, 114, 97) in
  let a15 = w(a14, 115, 99) in
  let a16 = w(a15, 116, 107) in
  let a17 = w(a16, 117, 116) in
  let a18 = w(a17, 118, 105) in
  let a19 = w(a18, 119, 99) in
  let a20 = w(a19, 120, 107) in
  let a21 = w(a20, 121, 34) in
  let a22 = w(a21, 122, 125) in
  a22;
fn load_c41(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 97) in
  let a3 = w(a2, 103, 115) in
  let a4 = w(a3, 104, 105) in
  let a5 = w(a4, 105, 34) in
  let a6 = w(a5, 106, 58) in
  let a7 = w(a6, 107, 49) in
  let a8 = w(a7, 108, 125) in
  a8;
fn load_c42(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 103) in
  let a3 = w(a2, 103, 108) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 98) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 108) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 116) in
  let a12 = w(a11, 112, 114) in
  let a13 = w(a12, 113, 117) in
  let a14 = w(a13, 114, 101) in
  let a15 = w(a14, 115, 125) in
  a15;
fn load_c43(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 103) in
  let a3 = w(a2, 103, 108) in
  let a4 = w(a3, 104, 111) in
  let a5 = w(a4, 105, 98) in
  let a6 = w(a5, 106, 97) in
  let a7 = w(a6, 107, 108) in
  let a8 = w(a7, 108, 115) in
  let a9 = w(a8, 109, 34) in
  let a10 = w(a9, 110, 58) in
  let a11 = w(a10, 111, 123) in
  let a12 = w(a11, 112, 34) in
  let a13 = w(a12, 113, 102) in
  let a14 = w(a13, 114, 111) in
  let a15 = w(a14, 115, 111) in
  let a16 = w(a15, 116, 34) in
  let a17 = w(a16, 117, 58) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 98) in
  let a20 = w(a19, 120, 97) in
  let a21 = w(a20, 121, 114) in
  let a22 = w(a21, 122, 34) in
  let a23 = w(a22, 123, 125) in
  let a24 = w(a23, 124, 125) in
  a24;
fn load_c44(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 116) in
  let a9 = w(a8, 109, 114) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 101) in
  let a12 = w(a11, 112, 44) in
  let a13 = w(a12, 113, 125) in
  a13;
fn load_c45(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 116) in
  let a9 = w(a8, 109, 114) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 101) in
  a11;
fn load_c46(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 110) in
  let a3 = w(a2, 103, 111) in
  let a4 = w(a3, 104, 100) in
  let a5 = w(a4, 105, 101) in
  let a6 = w(a5, 106, 34) in
  let a7 = w(a6, 107, 58) in
  let a8 = w(a7, 108, 116) in
  let a9 = w(a8, 109, 114) in
  let a10 = w(a9, 110, 117) in
  let a11 = w(a10, 111, 101) in
  let a12 = w(a11, 112, 125) in
  let a13 = w(a12, 113, 32) in
  let a14 = w(a13, 114, 120) in
  a14;
fn load_c47(s:ints) -> ints =
  let a0 = w(s, 100, 123) in
  let a1 = w(a0, 101, 34) in
  let a2 = w(a1, 102, 115) in
  let a3 = w(a2, 103, 116) in
  let a4 = w(a3, 104, 114) in
  let a5 = w(a4, 105, 105) in
  let a6 = w(a5, 106, 99) in
  let a7 = w(a6, 107, 116) in
  let a8 = w(a7, 108, 34) in
  let a9 = w(a8, 109, 58) in
  let a10 = w(a9, 110, 34) in
  let a11 = w(a10, 111, 98) in
  let a12 = w(a11, 112, 97) in
  let a13 = w(a12, 113, 100) in
  let a14 = w(a13, 114, 1) in
  let a15 = w(a14, 115, 118) in
  let a16 = w(a15, 116, 97) in
  let a17 = w(a16, 117, 108) in
  let a18 = w(a17, 118, 34) in
  let a19 = w(a18, 119, 125) in
  a19;

fn sum_step(s:ints, i:int) -> ints = w(s, 60, r(s, 60) + r(s, i));

fn main(s0:ints) -> ints =
  let l0 = load_c0(s0) in
  let r0 = run_case(l0, 0, 15, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 15, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 15, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 16, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 18, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 13, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 17, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 14, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 15, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 17, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 19, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 19, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 20, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 28, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 12, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 14, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 21, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 21, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 29, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 39, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 2, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 4, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 16, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 26, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 29, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 15, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 17, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 10, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 17, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 14, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 16, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 17, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 11, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 17, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 12, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 13, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 12, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 14, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 23, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 9, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 16, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 25, 0) in
  let l44 = load_c44(r43) in
  let r44 = run_case(l44, 44, 14, 0) in
  let l45 = load_c45(r44) in
  let r45 = run_case(l45, 45, 12, 0) in
  let l46 = load_c46(r45) in
  let r46 = run_case(l46, 46, 15, 0) in
  let l47 = load_c47(r46) in
  let r47 = run_case(l47, 47, 20, 0) in
  let sc0 = w(r47, 60, 0) in
  let sc1 = iterate(sum_step, 48, sc0) in
  w(sc1, 61, 48);
