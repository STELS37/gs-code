// Pure-GS zero-libc validator for .prettierrc.json configuration files.
// Enforces: root JSON object with >=1 key, no unknown/duplicate keys,
// printWidth (20..240), tabWidth (1..16), boolean flags (useTabs, semi,
// singleQuote, bracketSpacing), trailingComma in {"none","es5","all"},
// arrowParens in {"always","avoid"}, endOfLine in {"lf","crlf","cr","auto"},
// proseWrap in {"always","never","preserve"}, and control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=lit_val, 81=lit_bad, 82=seen_mask
// Input: 100..299, str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn key_bit(tk:int) -> int =
  (tk == 1) ? 1 : (tk == 2) ? 2 : (tk == 3) ? 4 : (tk == 4) ? 8 :
  (tk == 5) ? 16 : (tk == 6) ? 32 : (tk == 7) ? 64 : (tk == 8) ? 128 :
  (tk == 9) ? 256 : (tk == 10) ? 512 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  let nv = (cur == 0) ? code : cur in
  w(s, 71, nv);

fn key_kind(s:ints, n:int) -> int =
  (n == 10 && r(s, 340) == 112 && r(s, 341) == 114 && r(s, 342) == 105 && r(s, 343) == 110 && r(s, 344) == 116 && r(s, 345) == 87 && r(s, 346) == 105 && r(s, 347) == 100 && r(s, 348) == 116 && r(s, 349) == 104) ? 1 :
  (n == 8 && r(s, 340) == 116 && r(s, 341) == 97 && r(s, 342) == 98 && r(s, 343) == 87 && r(s, 344) == 105 && r(s, 345) == 100 && r(s, 346) == 116 && r(s, 347) == 104) ? 2 :
  (n == 7 && r(s, 340) == 117 && r(s, 341) == 115 && r(s, 342) == 101 && r(s, 343) == 84 && r(s, 344) == 97 && r(s, 345) == 98 && r(s, 346) == 115) ? 3 :
  (n == 4 && r(s, 340) == 115 && r(s, 341) == 101 && r(s, 342) == 109 && r(s, 343) == 105) ? 4 :
  (n == 11 && r(s, 340) == 115 && r(s, 341) == 105 && r(s, 342) == 110 && r(s, 343) == 103 && r(s, 344) == 108 && r(s, 345) == 101 && r(s, 346) == 81 && r(s, 347) == 117 && r(s, 348) == 111 && r(s, 349) == 116 && r(s, 350) == 101) ? 5 :
  (n == 14 && r(s, 340) == 98 && r(s, 341) == 114 && r(s, 342) == 97 && r(s, 343) == 99 && r(s, 344) == 107 && r(s, 345) == 101 && r(s, 346) == 116 && r(s, 347) == 83 && r(s, 348) == 112 && r(s, 349) == 97 && r(s, 350) == 99 && r(s, 351) == 105 && r(s, 352) == 110 && r(s, 353) == 103) ? 6 :
  (n == 13 && r(s, 340) == 116 && r(s, 341) == 114 && r(s, 342) == 97 && r(s, 343) == 105 && r(s, 344) == 108 && r(s, 345) == 105 && r(s, 346) == 110 && r(s, 347) == 103 && r(s, 348) == 67 && r(s, 349) == 111 && r(s, 350) == 109 && r(s, 351) == 109 && r(s, 352) == 97) ? 7 :
  (n == 11 && r(s, 340) == 97 && r(s, 341) == 114 && r(s, 342) == 114 && r(s, 343) == 111 && r(s, 344) == 119 && r(s, 345) == 80 && r(s, 346) == 97 && r(s, 347) == 114 && r(s, 348) == 101 && r(s, 349) == 110 && r(s, 350) == 115) ? 8 :
  (n == 9 && r(s, 340) == 101 && r(s, 341) == 110 && r(s, 342) == 100 && r(s, 343) == 79 && r(s, 344) == 102 && r(s, 345) == 76 && r(s, 346) == 105 && r(s, 347) == 110 && r(s, 348) == 101) ? 9 :
  (n == 9 && r(s, 340) == 112 && r(s, 341) == 114 && r(s, 342) == 111 && r(s, 343) == 115 && r(s, 344) == 101 && r(s, 345) == 87 && r(s, 346) == 114 && r(s, 347) == 97 && r(s, 348) == 112) ? 10 : 0;

fn tc_ok(s:ints, n:int) -> int =
  ((n == 4 && r(s, 340) == 110 && r(s, 341) == 111 && r(s, 342) == 110 && r(s, 343) == 101) || (n == 3 && r(s, 340) == 101 && r(s, 341) == 115 && r(s, 342) == 53) || (n == 3 && r(s, 340) == 97 && r(s, 341) == 108 && r(s, 342) == 108)) ? 1 : 0;

fn ap_ok(s:ints, n:int) -> int =
  ((n == 6 && r(s, 340) == 97 && r(s, 341) == 108 && r(s, 342) == 119 && r(s, 343) == 97 && r(s, 344) == 121 && r(s, 345) == 115) || (n == 5 && r(s, 340) == 97 && r(s, 341) == 118 && r(s, 342) == 111 && r(s, 343) == 105 && r(s, 344) == 100)) ? 1 : 0;

fn eol_ok(s:ints, n:int) -> int =
  ((n == 2 && r(s, 340) == 108 && r(s, 341) == 102) || (n == 4 && r(s, 340) == 99 && r(s, 341) == 114 && r(s, 342) == 108 && r(s, 343) == 102) || (n == 2 && r(s, 340) == 99 && r(s, 341) == 114) || (n == 4 && r(s, 340) == 97 && r(s, 341) == 117 && r(s, 342) == 116 && r(s, 343) == 111)) ? 1 : 0;

fn prose_ok(s:ints, n:int) -> int =
  ((n == 6 && r(s, 340) == 97 && r(s, 341) == 108 && r(s, 342) == 119 && r(s, 343) == 97 && r(s, 344) == 121 && r(s, 345) == 115) || (n == 5 && r(s, 340) == 110 && r(s, 341) == 101 && r(s, 342) == 118 && r(s, 343) == 101 && r(s, 344) == 114) || (n == 8 && r(s, 340) == 112 && r(s, 341) == 114 && r(s, 342) == 101 && r(s, 343) == 115 && r(s, 344) == 101 && r(s, 345) == 114 && r(s, 346) == 118 && r(s, 347) == 101)) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s, 390) == 116 && r(s, 391) == 114 && r(s, 392) == 117 && r(s, 393) == 101) || (n == 5 && r(s, 390) == 102 && r(s, 391) == 97 && r(s, 392) == 108 && r(s, 393) == 115 && r(s, 394) == 101)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 5) ? s :
  let n = r(s, 79) in
  let tk = r(s, 73) in
  let lv = r(s, 80) in
  let lbad = r(s, 81) in
  let is_b = lit_is_bool(s, n) in
  let e1 = (tk == 1 && (lbad == 1 || n == 0 || lv < 20 || lv > 240)) ? 3 : 0 in
  let e2 = (tk == 2 && (lbad == 1 || n == 0 || lv < 1 || lv > 16)) ? 3 : 0 in
  let e3 = ((tk >= 3 && tk <= 6) && is_b == 0) ? 4 : 0 in
  let e4 = (tk >= 7 && tk <= 10) ? 4 : 0 in
  let ec = (e1 != 0) ? e1 : (e2 != 0) ? e2 : (e3 != 0) ? e3 : e4 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 79, 0) in
  let s3 = w(s2, 80, 0) in
  let s4 = w(s3, 81, 0) in
  w(s4, 78, 4);

fn finish_key(s:ints) -> ints =
  let n = r(s, 77) in
  let tk = key_kind(s, n) in
  let bit = key_bit(tk) in
  let mask = r(s, 82) in
  let dup = (bit != 0 && ((mask / bit) % 2) == 1) ? 1 : 0 in
  let ec = (tk == 0) ? 2 : (dup == 1) ? 5 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nmask = (bit != 0 && dup == 0) ? (mask + bit) : mask in
  let kc = r(s, 74) in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 82, nmask) in
  let s3 = w(s2, 74, kc + 1) in
  let s4 = w(s3, 73, tk) in
  let s5 = w(s4, 75, 0) in
  w(s5, 78, 2);

fn finish_str_val(s:ints) -> ints =
  let n = r(s, 77) in
  let tk = r(s, 73) in
  let ec = (tk >= 1 && tk <= 6) ? 4 :
           (tk == 7 && tc_ok(s, n) == 0) ? 4 :
           (tk == 8 && ap_ok(s, n) == 0) ? 4 :
           (tk == 9 && eol_ok(s, n) == 0) ? 4 :
           (tk == 10 && prose_ok(s, n) == 0) ? 4 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 75, 0) in
  w(s2, 78, 4);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = r(s, 76) in
  let st = r(s, 78) in
  let sl = r(s, 77) in
  (c < 32) ? set_err(s, 6)
  : (esc == 1) ? w(s, 76, 0)
  : (c == 92) ? w(s, 76, 1)
  : (c == 34) ? ((st == 1) ? finish_key(s) : finish_str_val(s))
  : (
    let idx = (sl < 40) ? (340 + sl) : 379 in
    let s1 = w(s, idx, c) in
    w(s1, 77, sl + 1)
  );

fn step_lit_char(s:ints, c:int) -> ints =
  let ll = r(s, 79) in
  let lv = r(s, 80) in
  let lb = r(s, 81) in
  let idx = (ll < 20) ? (390 + ll) : 409 in
  let s1 = w(s, idx, c) in
  let s2 = w(s1, 79, ll + 1) in
  let is_d = is_dig(c) in
  let nlv = (is_d == 1) ? ((lv > 1000) ? 1000 : (lv * 10 + (c - 48))) : lv in
  let nlb = (is_d == 1) ? lb : 1 in
  let s3 = w(s2, 80, nlv) in
  w(s3, 81, nlb);

fn step_normal(s:ints, c:int) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  (is_ws(c) == 1) ? finish_lit(s)
  : (c == 123) ? (
    (st == 0 && d == 0) ? (
      let s1 = w(s, 72, 1) in
      w(s1, 78, 1)
    ) : set_err(s, 1)
  ) : (c == 125) ? (
    let s1 = finish_lit(s) in
    let st1 = r(s1, 78) in
    (d == 1 && st1 == 4) ? (
      let s2 = w(s1, 72, 0) in
      w(s2, 78, 6)
    ) : set_err(s1, 1)
  ) : (c == 34) ? (
    (st == 1 || st == 3) ? (
      let s1 = w(s, 75, 1) in
      let s2 = w(s1, 76, 0) in
      w(s2, 77, 0)
    ) : set_err(s, 1)
  ) : (c == 58) ? ((st == 2) ? w(s, 78, 3) : set_err(s, 1))
  : (c == 44) ? (
    let s1 = finish_lit(s) in
    let st1 = r(s1, 78) in
    (st1 == 4 && d == 1) ? w(s1, 78, 1) : set_err(s1, 1)
  ) : (c >= 33 && c <= 126) ? (
    (st == 3) ? (
      let s1 = w(s, 78, 5) in
      let s2 = w(s1, 79, 0) in
      let s3 = w(s2, 80, 0) in
      let s4 = w(s3, 81, 0) in
      step_lit_char(s4, c)
    ) : (st == 5) ? step_lit_char(s, c)
    : set_err(s, 1)
  ) : set_err(s, 6);

fn step_byte(s:ints, i:int) -> ints =
  let n = r(s, 70) in
  let err = r(s, 71) in
  let c = r(s, 100 + i) in
  let in_s = r(s, 75) in
  (i >= n || err != 0) ? s
  : (in_s == 1) ? step_in_str(s, c)
  : step_normal(s, c);

fn init_parser(s:ints, n:int) -> ints =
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
  w(s12, 82, 0);

fn validate(s:ints, n:int) -> ints =
  let s0 = init_parser(s, n) in
  let s1 = iterate(step_byte, 200, s0) in
  let cur = r(s1, 71) in
  let bad = (r(s1, 75) != 0 || r(s1, 78) != 6 || r(s1, 72) != 0 || r(s1, 74) == 0) ? 1 : 0 in
  let ne = (cur == 0 && bad == 1) ? 1 : cur in
  w(s1, 71, ne);

fn run_case(s:ints, idx:int, n:int, exp_ok:int) -> ints =
  let s1 = validate(s, n) in
  let err = r(s1, 71) in
  let ok = (err == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  w(s1, idx, pass);

fn sum_step(s:ints, i:int) -> ints =
  let v = r(s, i) in
  let cur = r(s, 60) in
  w(s, 60, cur + v);

fn load_c0(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 56) in
  let t15 = w(t14, 115, 48) in
  w(t15, 116, 125);

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 50) in
  let t15 = w(t14, 115, 48) in
  w(t15, 116, 125);

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 50) in
  let t15 = w(t14, 115, 52) in
  let t16 = w(t15, 116, 48) in
  w(t16, 117, 125);

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 87) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 49) in
  w(t12, 113, 125);

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 87) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 54) in
  w(t13, 114, 125);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 117) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 101) in
  let t5 = w(t4, 105, 84) in
  let t6 = w(t5, 106, 97) in
  let t7 = w(t6, 107, 98) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 117) in
  let t14 = w(t13, 114, 101) in
  w(t14, 115, 125);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 102) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 108) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  w(t12, 113, 125);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 105) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 81) in
  let t9 = w(t8, 109, 117) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 116) in
  let t16 = w(t15, 116, 114) in
  let t17 = w(t16, 117, 117) in
  let t18 = w(t17, 118, 101) in
  w(t18, 119, 125);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 98) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 107) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 83) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 97) in
  let t12 = w(t11, 112, 99) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 103) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 102) in
  let t19 = w(t18, 119, 97) in
  let t20 = w(t19, 120, 108) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 101) in
  w(t22, 123, 125);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 103) in
  let t10 = w(t9, 110, 67) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 109) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 111) in
  let t20 = w(t19, 120, 110) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 34) in
  w(t22, 123, 125);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 103) in
  let t10 = w(t9, 110, 67) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 109) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 53) in
  let t21 = w(t20, 121, 34) in
  w(t21, 122, 125);

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 103) in
  let t10 = w(t9, 110, 67) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 109) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 108) in
  let t21 = w(t20, 121, 34) in
  w(t21, 122, 125);

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 119) in
  let t7 = w(t6, 107, 80) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 110) in
  let t12 = w(t11, 112, 115) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 97) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 119) in
  let t19 = w(t18, 119, 97) in
  let t20 = w(t19, 120, 121) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 34) in
  w(t22, 123, 125);

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 119) in
  let t7 = w(t6, 107, 80) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 110) in
  let t12 = w(t11, 112, 115) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 97) in
  let t17 = w(t16, 117, 118) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 105) in
  let t20 = w(t19, 120, 100) in
  let t21 = w(t20, 121, 34) in
  w(t21, 122, 125);

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 102) in
  let t16 = w(t15, 116, 34) in
  w(t16, 117, 125);

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 108) in
  let t17 = w(t16, 117, 102) in
  let t18 = w(t17, 118, 34) in
  w(t18, 119, 125);

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 34) in
  w(t16, 117, 125);

fn load_c17(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 34) in
  w(t18, 119, 125);

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 112) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 101) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 118) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 44) in
  let t24 = w(t23, 124, 34) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 109) in
  let t28 = w(t27, 128, 105) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 58) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 114) in
  let t33 = w(t32, 133, 117) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 44) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 97) in
  let t39 = w(t38, 139, 98) in
  let t40 = w(t39, 140, 87) in
  let t41 = w(t40, 141, 105) in
  let t42 = w(t41, 142, 100) in
  let t43 = w(t42, 143, 116) in
  let t44 = w(t43, 144, 104) in
  let t45 = w(t44, 145, 34) in
  let t46 = w(t45, 146, 58) in
  let t47 = w(t46, 147, 50) in
  w(t47, 148, 125);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 13) in
  let t2 = w(t1, 102, 10) in
  let t3 = w(t2, 103, 32) in
  let t4 = w(t3, 104, 32) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 112) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 87) in
  let t12 = w(t11, 112, 105) in
  let t13 = w(t12, 113, 100) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 104) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 32) in
  let t19 = w(t18, 119, 49) in
  let t20 = w(t19, 120, 48) in
  let t21 = w(t20, 121, 48) in
  let t22 = w(t21, 122, 44) in
  let t23 = w(t22, 123, 10) in
  let t24 = w(t23, 124, 32) in
  let t25 = w(t24, 125, 32) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 115) in
  let t28 = w(t27, 128, 105) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 103) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 81) in
  let t34 = w(t33, 134, 117) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 116) in
  let t37 = w(t36, 137, 101) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 58) in
  let t40 = w(t39, 140, 32) in
  let t41 = w(t40, 141, 116) in
  let t42 = w(t41, 142, 114) in
  let t43 = w(t42, 143, 117) in
  let t44 = w(t43, 144, 101) in
  let t45 = w(t44, 145, 44) in
  let t46 = w(t45, 146, 10) in
  let t47 = w(t46, 147, 32) in
  let t48 = w(t47, 148, 32) in
  let t49 = w(t48, 149, 34) in
  let t50 = w(t49, 150, 116) in
  let t51 = w(t50, 151, 114) in
  let t52 = w(t51, 152, 97) in
  let t53 = w(t52, 153, 105) in
  let t54 = w(t53, 154, 108) in
  let t55 = w(t54, 155, 105) in
  let t56 = w(t55, 156, 110) in
  let t57 = w(t56, 157, 103) in
  let t58 = w(t57, 158, 67) in
  let t59 = w(t58, 159, 111) in
  let t60 = w(t59, 160, 109) in
  let t61 = w(t60, 161, 109) in
  let t62 = w(t61, 162, 97) in
  let t63 = w(t62, 163, 34) in
  let t64 = w(t63, 164, 58) in
  let t65 = w(t64, 165, 32) in
  let t66 = w(t65, 166, 34) in
  let t67 = w(t66, 167, 97) in
  let t68 = w(t67, 168, 108) in
  let t69 = w(t68, 169, 108) in
  let t70 = w(t69, 170, 34) in
  let t71 = w(t70, 171, 10) in
  let t72 = w(t71, 172, 125) in
  w(t72, 173, 10);

fn load_c20(s:ints) -> ints =
  s;

fn load_c21(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  w(t0, 101, 125);

fn load_c22(s:ints) -> ints =
  let t0 = w(s, 100, 91) in
  w(t0, 101, 93);

fn load_c23(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 117) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 107) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 111) in
  let t7 = w(t6, 107, 119) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 79) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 117) in
  let t17 = w(t16, 117, 101) in
  w(t17, 118, 125);

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 117) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 44) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 109) in
  let t17 = w(t16, 117, 105) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 102) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 108) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 101) in
  w(t24, 125, 125);

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 56) in
  let t15 = w(t14, 115, 48) in
  let t16 = w(t15, 116, 44) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 112) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 110) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 87) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 100) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 104) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 49) in
  let t31 = w(t30, 131, 48) in
  let t32 = w(t31, 132, 48) in
  w(t32, 133, 125);

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 49) in
  let t15 = w(t14, 115, 57) in
  w(t15, 116, 125);

fn load_c27(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 50) in
  let t15 = w(t14, 115, 52) in
  let t16 = w(t15, 116, 49) in
  w(t16, 117, 125);

fn load_c28(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 56) in
  let t16 = w(t15, 116, 48) in
  let t17 = w(t16, 117, 34) in
  w(t17, 118, 125);

fn load_c29(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 45) in
  let t15 = w(t14, 115, 56) in
  let t16 = w(t15, 116, 48) in
  w(t16, 117, 125);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 105) in
  let t5 = w(t4, 105, 110) in
  let t6 = w(t5, 106, 116) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 100) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 104) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 58) in
  let t14 = w(t13, 114, 56) in
  let t15 = w(t14, 115, 48) in
  let t16 = w(t15, 116, 46) in
  let t17 = w(t16, 117, 53) in
  w(t17, 118, 125);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 87) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 48) in
  w(t12, 113, 125);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 87) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 49) in
  let t13 = w(t12, 113, 55) in
  w(t13, 114, 125);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 98) in
  let t5 = w(t4, 105, 87) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 104) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 117) in
  let t15 = w(t14, 115, 101) in
  w(t15, 116, 125);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 117) in
  let t3 = w(t2, 103, 115) in
  let t4 = w(t3, 104, 101) in
  let t5 = w(t4, 105, 84) in
  let t6 = w(t5, 106, 97) in
  let t7 = w(t6, 107, 98) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 117) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 34) in
  w(t16, 117, 125);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 49) in
  w(t8, 109, 125);

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 105) in
  let t4 = w(t3, 104, 110) in
  let t5 = w(t4, 105, 103) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 81) in
  let t9 = w(t8, 109, 117) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 117) in
  let t17 = w(t16, 117, 108) in
  let t18 = w(t17, 118, 108) in
  w(t18, 119, 125);

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 98) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 99) in
  let t6 = w(t5, 106, 107) in
  let t7 = w(t6, 107, 101) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 83) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 97) in
  let t12 = w(t11, 112, 99) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 110) in
  let t15 = w(t14, 115, 103) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 123) in
  let t19 = w(t18, 119, 125) in
  w(t19, 120, 125);

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 116) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 97) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 108) in
  let t7 = w(t6, 107, 105) in
  let t8 = w(t7, 108, 110) in
  let t9 = w(t8, 109, 103) in
  let t10 = w(t9, 110, 67) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 109) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 97) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 119) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 121) in
  let t23 = w(t22, 123, 115) in
  let t24 = w(t23, 124, 34) in
  w(t24, 125, 125);

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 97) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 111) in
  let t6 = w(t5, 106, 119) in
  let t7 = w(t6, 107, 80) in
  let t8 = w(t7, 108, 97) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 110) in
  let t12 = w(t11, 112, 115) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 58) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 118) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 114) in
  let t21 = w(t20, 121, 34) in
  w(t21, 122, 125);

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 119) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 34) in
  w(t17, 118, 125);

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 114) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 87) in
  let t8 = w(t7, 108, 114) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 112) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 34) in
  w(t18, 119, 125);

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 115) in
  let t3 = w(t2, 103, 101) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 105) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 117) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 44) in
  w(t12, 113, 125);

fn load_c43(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 100) in
  let t5 = w(t4, 105, 79) in
  let t6 = w(t5, 106, 102) in
  let t7 = w(t6, 107, 76) in
  let t8 = w(t7, 108, 105) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 101) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 58) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 7) in
  let t16 = w(t15, 116, 102) in
  let t17 = w(t16, 117, 34) in
  w(t17, 118, 125);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 17, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 17, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 18, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 14, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 15, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 16, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 14, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 20, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 24, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 24, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 23, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 23, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 24, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 23, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 18, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 20, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 18, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 20, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 49, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 74, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 19, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 26, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 34, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 17, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 18, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 19, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 18, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 19, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 14, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 15, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 17, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 18, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 10, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 20, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 21, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 26, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 23, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 19, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 20, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 14, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 19, 0) in
  let sc0 = w(r43, 60, 0) in
  let sc1 = iterate(sum_step, 44, sc0) in
  w(sc1, 61, 44);
