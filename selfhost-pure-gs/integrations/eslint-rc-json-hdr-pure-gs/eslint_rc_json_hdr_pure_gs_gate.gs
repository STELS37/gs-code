// Pure-GS zero-libc validator for .eslintrc.json configuration files.
// Enforces: root JSON object with >=1 key, balanced {}/[] (depth <= 16),
// allowlisted top-level keys (root, env, extends, parserOptions, rules),
// duplicate top-level key bitmask, env bool values, parserOptions
// (ecmaVersion 2015..2025 or "latest", sourceType in {"module","script"}),
// rules severities 0|1|2|"off"|"warn"|"error" or non-empty arrays starting
// with a valid severity, and unescaped control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=key_cnt, 75=in_str, 76=esc,
//   77=str_len, 78=pstate, 79=lit_len, 80=lit_val, 81=lit_bad, 82=seen_mask,
//   83=po_k, 84=sec, 85=str_role, 86=rule_arr_pos, 87=rule_arr_seen
// Input: 100..299, stack: 310..326, str_buf: 340..379, lit_buf: 390..409.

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
  (n == 4 && r(s, 340) == 114 && r(s, 341) == 111 && r(s, 342) == 111 && r(s, 343) == 116) ? 1 :
  (n == 3 && r(s, 340) == 101 && r(s, 341) == 110 && r(s, 342) == 118) ? 2 :
  (n == 7 && r(s, 340) == 101 && r(s, 341) == 120 && r(s, 342) == 116 && r(s, 343) == 101 && r(s, 344) == 110 && r(s, 345) == 100 && r(s, 346) == 115) ? 3 :
  (n == 13 && r(s, 340) == 112 && r(s, 341) == 97 && r(s, 342) == 114 && r(s, 343) == 115 && r(s, 344) == 101 && r(s, 345) == 114 && r(s, 346) == 79 && r(s, 347) == 112 && r(s, 348) == 116 && r(s, 349) == 105 && r(s, 350) == 111 && r(s, 351) == 110 && r(s, 352) == 115) ? 4 :
  (n == 5 && r(s, 340) == 114 && r(s, 341) == 117 && r(s, 342) == 108 && r(s, 343) == 101 && r(s, 344) == 115) ? 5 : 0;

fn po_key_kind(s:ints, n:int) -> int =
  (n == 11 && r(s, 340) == 101 && r(s, 341) == 99 && r(s, 342) == 109 && r(s, 343) == 97 && r(s, 344) == 86 && r(s, 345) == 101 && r(s, 346) == 114 && r(s, 347) == 115 && r(s, 348) == 105 && r(s, 349) == 111 && r(s, 350) == 110) ? 1 :
  (n == 10 && r(s, 340) == 115 && r(s, 341) == 111 && r(s, 342) == 117 && r(s, 343) == 114 && r(s, 344) == 99 && r(s, 345) == 101 && r(s, 346) == 84 && r(s, 347) == 121 && r(s, 348) == 112 && r(s, 349) == 101) ? 2 : 0;

fn sev_str_ok(s:ints, n:int) -> int =
  ((n == 3 && r(s, 340) == 111 && r(s, 341) == 102 && r(s, 342) == 102) || (n == 4 && r(s, 340) == 119 && r(s, 341) == 97 && r(s, 342) == 114 && r(s, 343) == 110) || (n == 5 && r(s, 340) == 101 && r(s, 341) == 114 && r(s, 342) == 114 && r(s, 343) == 111 && r(s, 344) == 114)) ? 1 : 0;

fn src_type_ok(s:ints, n:int) -> int =
  ((n == 6 && r(s, 340) == 109 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 117 && r(s, 344) == 108 && r(s, 345) == 101) || (n == 6 && r(s, 340) == 115 && r(s, 341) == 99 && r(s, 342) == 114 && r(s, 343) == 105 && r(s, 344) == 112 && r(s, 345) == 116)) ? 1 : 0;

fn latest_ok(s:ints, n:int) -> int =
  (n == 6 && r(s, 340) == 108 && r(s, 341) == 97 && r(s, 342) == 116 && r(s, 343) == 101 && r(s, 344) == 115 && r(s, 345) == 116) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s, 390) == 116 && r(s, 391) == 114 && r(s, 392) == 117 && r(s, 393) == 101) || (n == 5 && r(s, 390) == 102 && r(s, 391) == 97 && r(s, 392) == 108 && r(s, 393) == 115 && r(s, 394) == 101)) ? 1 : 0;

fn lit_is_valid(s:ints, n:int) -> int =
  ((n == 4 && r(s, 390) == 116 && r(s, 391) == 114 && r(s, 392) == 117 && r(s, 393) == 101) || (n == 5 && r(s, 390) == 102 && r(s, 391) == 97 && r(s, 392) == 108 && r(s, 393) == 115 && r(s, 394) == 101) || (n == 4 && r(s, 390) == 110 && r(s, 391) == 117 && r(s, 392) == 108 && r(s, 393) == 108)) ? 1 :
  let c0 = r(s, 390) in
  (n > 0 && (is_dig(c0) == 1 || c0 == 45)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 78) in
  (st != 8) ? s :
  let n = r(s, 79) in
  let lv = r(s, 80) in
  let lbad = r(s, 81) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 84) in
  let pok = r(s, 83) in
  let rpos = r(s, 86) in
  let is_b = lit_is_bool(s, n) in
  let is_v = lit_is_valid(s, n) in
  let is_sev_num = (lbad == 0 && n == 1 && lv >= 0 && lv <= 2) ? 1 : 0 in
  let is_ecma_num = (lbad == 0 && n > 0 && lv >= 2015 && lv <= 2025) ? 1 : 0 in
  let ec = (is_v == 0) ? 1 :
           (d == 1 && tk == 1 && is_b == 0) ? 2 :
           (d == 1 && tk >= 2 && tk <= 5) ? 2 :
           (d == 2 && sec == 2 && is_b == 0) ? 3 :
           (d == 2 && sec == 3) ? 3 :
           (d == 2 && sec == 4 && pok == 1 && is_ecma_num == 0) ? 4 :
           (d == 2 && sec == 4 && pok == 2) ? 4 :
           (d == 2 && sec == 5 && is_sev_num == 0) ? 5 :
           (d == 3 && sec == 5 && rpos == 0 && is_sev_num == 0) ? 5 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nrpos = (d == 3 && sec == 5) ? (rpos + 1) : rpos in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 79, 0) in
  let s3 = w(s2, 80, 0) in
  let s4 = w(s3, 81, 0) in
  let s5 = w(s4, 86, nrpos) in
  w(s5, 78, 5);

fn finish_key(s:ints) -> ints =
  let n = r(s, 77) in
  let d = r(s, 72) in
  let sec = r(s, 84) in
  let tk_raw = (d == 1) ? top_key_kind(s, n) : r(s, 73) in
  let bit = (d == 1) ? key_bit(tk_raw) : 0 in
  let mask = r(s, 82) in
  let dup = (d == 1 && bit != 0 && ((mask / bit) % 2) == 1) ? 1 : 0 in
  let ec = (d == 1 && tk_raw == 0) ? 6 : (dup == 1) ? 7 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nmask = (d == 1 && bit != 0 && dup == 0) ? (mask + bit) : mask in
  let kc = r(s, 74) in
  let nkc = (d == 1) ? (kc + 1) : kc in
  let npok = (d == 2 && sec == 4) ? po_key_kind(s, n) : r(s, 83) in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 82, nmask) in
  let s3 = w(s2, 74, nkc) in
  let s4 = w(s3, 73, tk_raw) in
  let s5 = w(s4, 83, npok) in
  let s6 = w(s5, 75, 0) in
  w(s6, 78, 3);

fn finish_str_val(s:ints) -> ints =
  let n = r(s, 77) in
  let role = r(s, 85) in
  let d = r(s, 72) in
  let sec = r(s, 84) in
  let rpos = r(s, 86) in
  let ec = (role == 2 && latest_ok(s, n) == 0) ? 4 :
           (role == 3 && src_type_ok(s, n) == 0) ? 4 :
           (role == 4 && sev_str_ok(s, n) == 0) ? 5 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nrpos = (d == 3 && sec == 5) ? (rpos + 1) : rpos in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 75, 0) in
  let s3 = w(s2, 85, 0) in
  let s4 = w(s3, 86, nrpos) in
  w(s4, 78, 5);

fn open_str(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 84) in
  let pok = r(s, 83) in
  let rpos = r(s, 86) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let bad_pos = (is_key == 0 && is_val == 0) ? 1 :
                (is_val == 1 && d == 1 && (tk == 1 || tk == 2 || tk == 4 || tk == 5)) ? 2 :
                (is_val == 1 && d == 2 && sec == 2) ? 3 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? bad_pos : cur in
  let role = (is_key == 1) ? 1 :
             (is_val == 1 && d == 2 && sec == 4 && pok == 1) ? 2 :
             (is_val == 1 && d == 2 && sec == 4 && pok == 2) ? 3 :
             (is_val == 1 && d == 2 && sec == 5) ? 4 :
             (is_val == 1 && d == 3 && sec == 5 && rpos == 0) ? 4 : 0 in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 75, 1) in
  let s3 = w(s2, 76, 0) in
  let s4 = w(s3, 77, 0) in
  w(s4, 85, role);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = r(s, 76) in
  let role = r(s, 85) in
  let sl = r(s, 77) in
  (c < 32) ? set_err(s, 8)
  : (esc == 1) ? w(s, 76, 0)
  : (c == 92) ? w(s, 76, 1)
  : (c == 34) ? ((role == 1) ? finish_key(s) : finish_str_val(s))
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
  let nlv = (is_d == 1) ? ((lv > 10000) ? 10000 : (lv * 10 + (c - 48))) : lv in
  let nlb = (is_d == 1) ? lb : 1 in
  let s3 = w(s2, 80, nlv) in
  w(s3, 81, nlb);

fn open_obj(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 84) in
  let pok = r(s, 83) in
  let rpos = r(s, 86) in
  let ok = (st == 0 || st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let nd = d + 1 in
  let ec = (ok == 0 || nd > 16) ? 1 :
           (d == 1 && (tk == 1 || tk == 3)) ? 2 :
           (d == 2 && sec == 2) ? 3 :
           (d == 2 && sec == 4 && (pok == 1 || pok == 2)) ? 4 :
           (d == 2 && sec == 5) ? 5 :
           (d == 3 && sec == 5 && rpos == 0) ? 5 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nsec = (d == 1 && (tk == 2 || tk == 4 || tk == 5)) ? tk : sec in
  let nrpos = (d == 3 && sec == 5) ? (rpos + 1) : rpos in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 310 + nd, 1) in
  let s4 = w(s3, 84, nsec) in
  let s5 = w(s4, 86, nrpos) in
  w(s5, 78, 1);

fn open_arr(s:ints) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let sec = r(s, 84) in
  let pok = r(s, 83) in
  let rpos = r(s, 86) in
  let ok = (st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let nd = d + 1 in
  let ec = (ok == 0 || nd > 16) ? 1 :
           (d == 1 && (tk == 1 || tk == 2 || tk == 4 || tk == 5)) ? 2 :
           (d == 2 && sec == 2) ? 3 :
           (d == 2 && sec == 4 && (pok == 1 || pok == 2)) ? 4 :
           (d == 3 && sec == 5 && rpos == 0) ? 5 : 0 in
  let cur = r(s, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nsec = (d == 1 && tk == 3) ? 3 : sec in
  let nrpos = (d == 2 && sec == 5) ? 0 : ((d == 3 && sec == 5) ? (rpos + 1) : rpos) in
  let s1 = w(s, 71, ne) in
  let s2 = w(s1, 72, nd) in
  let s3 = w(s2, 310 + nd, 2) in
  let s4 = w(s3, 84, nsec) in
  let s5 = w(s4, 86, nrpos) in
  w(s5, 78, 6);

fn close_obj(s:ints) -> ints =
  let s1 = finish_lit(s) in
  let st = r(s1, 78) in
  let d = r(s1, 72) in
  let ck = r(s1, 310 + d) in
  let ok = ((st == 1 || st == 5) && d > 0 && ck == 1) ? 1 : 0 in
  let ec = (ok == 0) ? 1 : 0 in
  let cur = r(s1, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nsec = (d == 2) ? 0 : r(s1, 84) in
  let nd = (d > 0) ? (d - 1) : 0 in
  let nst = (nd == 0) ? 9 : 5 in
  let s2 = w(s1, 71, ne) in
  let s3 = w(s2, 84, nsec) in
  let s4 = w(s3, 72, nd) in
  w(s4, 78, nst);

fn close_arr(s:ints) -> ints =
  let s1 = finish_lit(s) in
  let st = r(s1, 78) in
  let d = r(s1, 72) in
  let sec = r(s1, 84) in
  let rpos = r(s1, 86) in
  let ck = r(s1, 310 + d) in
  let ok = ((st == 6 || st == 5) && d > 0 && ck == 2) ? 1 : 0 in
  let empty_rule = (d == 3 && sec == 5 && rpos == 0) ? 1 : 0 in
  let ec = (ok == 0) ? 1 : (empty_rule == 1) ? 5 : 0 in
  let cur = r(s1, 71) in
  let ne = (cur == 0) ? ec : cur in
  let nsec = (d == 2 && sec == 3) ? 0 : sec in
  let nd = (d > 0) ? (d - 1) : 0 in
  let s2 = w(s1, 71, ne) in
  let s3 = w(s2, 84, nsec) in
  let s4 = w(s3, 72, nd) in
  w(s4, 78, 5);

fn step_normal(s:ints, c:int) -> ints =
  let st = r(s, 78) in
  let d = r(s, 72) in
  (is_ws(c) == 1) ? finish_lit(s)
  : (c == 34) ? open_str(s)
  : (c == 123) ? open_obj(s)
  : (c == 125) ? close_obj(s)
  : (c == 91) ? open_arr(s)
  : (c == 93) ? close_arr(s)
  : (c == 58) ? ((st == 3) ? w(s, 78, 4) : set_err(s, 1))
  : (c == 44) ? (
    let s1 = finish_lit(s) in
    let st1 = r(s1, 78) in
    let ck = r(s1, 310 + d) in
    let nst = (ck == 1) ? 2 : 7 in
    (st1 != 5 || d == 0) ? set_err(s1, 1) : w(s1, 78, nst)
  ) : (c >= 33 && c <= 126) ? (
    (st == 4 || st == 6 || st == 7) ? (
      let a1 = w(s, 78, 8) in
      let a2 = w(a1, 79, 0) in
      let a3 = w(a2, 80, 0) in
      let a4 = w(a3, 81, 0) in
      step_lit_char(a4, c)
    ) : (st == 8) ? step_lit_char(s, c)
    : set_err(s, 1)
  ) : set_err(s, 8);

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
  let s13 = w(s12, 82, 0) in
  let s14 = w(s13, 83, 0) in
  let s15 = w(s14, 84, 0) in
  let s16 = w(s15, 85, 0) in
  w(s16, 86, 0);

fn validate(s:ints, n:int) -> ints =
  let s0 = init_parser(s, n) in
  let s1 = iterate(step_byte, 200, s0) in
  let cur = r(s1, 71) in
  let bad = (r(s1, 75) != 0 || r(s1, 78) != 9 || r(s1, 72) != 0 || r(s1, 74) == 0) ? 1 : 0 in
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
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 117) in
  let t11 = w(t10, 111, 101) in
  w(t11, 112, 125);

fn load_c1(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 102) in
  let t9 = w(t8, 109, 97) in
  let t10 = w(t9, 110, 108) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  w(t12, 113, 125);

fn load_c2(s:ints) -> ints =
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
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 44) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 101) in
  let t37 = w(t36, 137, 115) in
  let t38 = w(t37, 138, 50) in
  let t39 = w(t38, 139, 48) in
  let t40 = w(t39, 140, 50) in
  let t41 = w(t40, 141, 50) in
  let t42 = w(t41, 142, 34) in
  let t43 = w(t42, 143, 58) in
  let t44 = w(t43, 144, 102) in
  let t45 = w(t44, 145, 97) in
  let t46 = w(t45, 146, 108) in
  let t47 = w(t46, 147, 115) in
  let t48 = w(t47, 148, 101) in
  let t49 = w(t48, 149, 125) in
  w(t49, 150, 125);

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 115) in
  let t14 = w(t13, 114, 108) in
  let t15 = w(t14, 115, 105) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 114) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 99) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 109) in
  let t24 = w(t23, 124, 109) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 110) in
  let t27 = w(t26, 127, 100) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 100) in
  let t30 = w(t29, 130, 34) in
  w(t30, 131, 125);

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 101) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 108) in
  let t16 = w(t15, 116, 105) in
  let t17 = w(t16, 117, 110) in
  let t18 = w(t17, 118, 116) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 114) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 99) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 109) in
  let t25 = w(t24, 125, 109) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 110) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 100) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 44) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 112) in
  let t35 = w(t34, 135, 114) in
  let t36 = w(t35, 136, 101) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 116) in
  let t39 = w(t38, 139, 105) in
  let t40 = w(t39, 140, 101) in
  let t41 = w(t40, 141, 114) in
  let t42 = w(t41, 142, 34) in
  let t43 = w(t42, 143, 93) in
  w(t43, 144, 125);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 50) in
  let t36 = w(t35, 136, 125) in
  w(t36, 137, 125);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 49) in
  let t35 = w(t34, 135, 53) in
  let t36 = w(t35, 136, 125) in
  w(t36, 137, 125);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 53) in
  let t36 = w(t35, 136, 125) in
  w(t36, 137, 125);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 108) in
  let t34 = w(t33, 134, 97) in
  let t35 = w(t34, 135, 116) in
  let t36 = w(t35, 136, 101) in
  let t37 = w(t36, 137, 115) in
  let t38 = w(t37, 138, 116) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 125) in
  w(t40, 141, 125);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 117) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 84) in
  let t26 = w(t25, 126, 121) in
  let t27 = w(t26, 127, 112) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 58) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 109) in
  let t33 = w(t32, 133, 111) in
  let t34 = w(t33, 134, 100) in
  let t35 = w(t34, 135, 117) in
  let t36 = w(t35, 136, 108) in
  let t37 = w(t36, 137, 101) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 125) in
  w(t39, 140, 125);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 117) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 84) in
  let t26 = w(t25, 126, 121) in
  let t27 = w(t26, 127, 112) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 58) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 115) in
  let t33 = w(t32, 133, 99) in
  let t34 = w(t33, 134, 114) in
  let t35 = w(t34, 135, 105) in
  let t36 = w(t35, 136, 112) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 125) in
  w(t39, 140, 125);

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
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 48) in
  let t18 = w(t17, 118, 125) in
  w(t18, 119, 125);

fn load_c12(s:ints) -> ints =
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
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 58) in
  let t23 = w(t22, 123, 49) in
  let t24 = w(t23, 124, 125) in
  w(t24, 125, 125);

fn load_c13(s:ints) -> ints =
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
  let t19 = w(t18, 119, 50) in
  let t20 = w(t19, 120, 125) in
  w(t20, 121, 125);

fn load_c14(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 102) in
  let t20 = w(t19, 120, 102) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 125) in
  w(t22, 123, 125);

fn load_c15(s:ints) -> ints =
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
  let t14 = w(t13, 114, 99) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 110) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 108) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 58) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 119) in
  let t25 = w(t24, 125, 97) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 110) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 125) in
  w(t29, 130, 125);

fn load_c16(s:ints) -> ints =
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
  let t19 = w(t18, 119, 34) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 114) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 111) in
  let t24 = w(t23, 124, 114) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 125) in
  w(t26, 127, 125);

fn load_c17(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 91) in
  let t18 = w(t17, 118, 50) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 108) in
  let t23 = w(t22, 123, 119) in
  let t24 = w(t23, 124, 97) in
  let t25 = w(t24, 125, 121) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 93) in
  let t29 = w(t28, 129, 125) in
  w(t29, 130, 125);

fn load_c18(s:ints) -> ints =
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
  let t11 = w(t10, 111, 113) in
  let t12 = w(t11, 112, 117) in
  let t13 = w(t12, 113, 111) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 101) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 91) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 111) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 44) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 105) in
  let t31 = w(t30, 131, 110) in
  let t32 = w(t31, 132, 103) in
  let t33 = w(t32, 133, 108) in
  let t34 = w(t33, 134, 101) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 44) in
  let t37 = w(t36, 137, 123) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 97) in
  let t40 = w(t39, 140, 118) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 105) in
  let t43 = w(t42, 143, 100) in
  let t44 = w(t43, 144, 69) in
  let t45 = w(t44, 145, 115) in
  let t46 = w(t45, 146, 99) in
  let t47 = w(t46, 147, 97) in
  let t48 = w(t47, 148, 112) in
  let t49 = w(t48, 149, 101) in
  let t50 = w(t49, 150, 34) in
  let t51 = w(t50, 151, 58) in
  let t52 = w(t51, 152, 116) in
  let t53 = w(t52, 153, 114) in
  let t54 = w(t53, 154, 117) in
  let t55 = w(t54, 155, 101) in
  let t56 = w(t55, 156, 125) in
  let t57 = w(t56, 157, 93) in
  let t58 = w(t57, 158, 125) in
  w(t58, 159, 125);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 13) in
  let t2 = w(t1, 102, 10) in
  let t3 = w(t2, 103, 32) in
  let t4 = w(t3, 104, 32) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 114) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 111) in
  let t9 = w(t8, 109, 116) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 58) in
  let t12 = w(t11, 112, 32) in
  let t13 = w(t12, 113, 116) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 117) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 44) in
  let t18 = w(t17, 118, 10) in
  let t19 = w(t18, 119, 32) in
  let t20 = w(t19, 120, 32) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 110) in
  let t24 = w(t23, 124, 118) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 58) in
  let t27 = w(t26, 127, 32) in
  let t28 = w(t27, 128, 123) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 110) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 100) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 58) in
  let t36 = w(t35, 136, 32) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 114) in
  let t39 = w(t38, 139, 117) in
  let t40 = w(t39, 140, 101) in
  let t41 = w(t40, 141, 125) in
  let t42 = w(t41, 142, 44) in
  let t43 = w(t42, 143, 10) in
  let t44 = w(t43, 144, 32) in
  let t45 = w(t44, 145, 32) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 114) in
  let t48 = w(t47, 148, 117) in
  let t49 = w(t48, 149, 108) in
  let t50 = w(t49, 150, 101) in
  let t51 = w(t50, 151, 115) in
  let t52 = w(t51, 152, 34) in
  let t53 = w(t52, 153, 58) in
  let t54 = w(t53, 154, 32) in
  let t55 = w(t54, 155, 123) in
  let t56 = w(t55, 156, 34) in
  let t57 = w(t56, 157, 115) in
  let t58 = w(t57, 158, 101) in
  let t59 = w(t58, 159, 109) in
  let t60 = w(t59, 160, 105) in
  let t61 = w(t60, 161, 34) in
  let t62 = w(t61, 162, 58) in
  let t63 = w(t62, 163, 32) in
  let t64 = w(t63, 164, 34) in
  let t65 = w(t64, 165, 101) in
  let t66 = w(t65, 166, 114) in
  let t67 = w(t66, 167, 114) in
  let t68 = w(t67, 168, 111) in
  let t69 = w(t68, 169, 114) in
  let t70 = w(t69, 170, 34) in
  let t71 = w(t70, 171, 125) in
  let t72 = w(t71, 172, 10) in
  let t73 = w(t72, 173, 125) in
  w(t73, 174, 10);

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
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 117) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 44) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 103) in
  let t17 = w(t16, 117, 117) in
  let t18 = w(t17, 118, 115) in
  let t19 = w(t18, 119, 34) in
  let t20 = w(t19, 120, 58) in
  let t21 = w(t20, 121, 49) in
  w(t21, 122, 125);

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 116) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 117) in
  let t11 = w(t10, 111, 101) in
  let t12 = w(t11, 112, 44) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 114) in
  let t15 = w(t14, 115, 111) in
  let t16 = w(t15, 116, 111) in
  let t17 = w(t16, 117, 116) in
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
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 117) in
  let t4 = w(t3, 104, 108) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 115) in
  let t7 = w(t6, 107, 34) in
  let t8 = w(t7, 108, 58) in
  let t9 = w(t8, 109, 123) in
  let t10 = w(t9, 110, 125) in
  let t11 = w(t10, 111, 44) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 117) in
  let t15 = w(t14, 115, 108) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 115) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 58) in
  let t20 = w(t19, 120, 123) in
  let t21 = w(t20, 121, 125) in
  w(t21, 122, 125);

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
  let t6 = w(t5, 106, 34) in
  let t7 = w(t6, 107, 58) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 116) in
  let t10 = w(t9, 110, 114) in
  let t11 = w(t10, 111, 117) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  w(t13, 114, 125);

fn load_c27(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 110) in
  let t4 = w(t3, 104, 118) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 58) in
  let t7 = w(t6, 107, 91) in
  let t8 = w(t7, 108, 34) in
  let t9 = w(t8, 109, 110) in
  let t10 = w(t9, 110, 111) in
  let t11 = w(t10, 111, 100) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 93) in
  w(t14, 115, 125);

fn load_c28(s:ints) -> ints =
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
  w(t16, 117, 125);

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
  let t9 = w(t8, 109, 98) in
  let t10 = w(t9, 110, 114) in
  let t11 = w(t10, 111, 111) in
  let t12 = w(t11, 112, 119) in
  let t13 = w(t12, 113, 115) in
  let t14 = w(t13, 114, 101) in
  let t15 = w(t14, 115, 114) in
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 58) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 121) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 125) in
  w(t23, 124, 125);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 49) in
  let t12 = w(t11, 112, 50) in
  let t13 = w(t12, 113, 51) in
  w(t13, 114, 125);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 101) in
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 91) in
  let t12 = w(t11, 112, 34) in
  let t13 = w(t12, 113, 97) in
  let t14 = w(t13, 114, 34) in
  let t15 = w(t14, 115, 44) in
  let t16 = w(t15, 116, 49) in
  let t17 = w(t16, 117, 93) in
  w(t17, 118, 125);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 49) in
  let t35 = w(t34, 135, 52) in
  let t36 = w(t35, 136, 125) in
  w(t36, 137, 125);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 54) in
  let t36 = w(t35, 136, 125) in
  w(t36, 137, 125);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 99) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 86) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 114) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 111) in
  let t29 = w(t28, 129, 110) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 50) in
  let t36 = w(t35, 136, 48) in
  let t37 = w(t36, 137, 50) in
  let t38 = w(t37, 138, 50) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 125) in
  w(t40, 141, 125);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 112) in
  let t3 = w(t2, 103, 97) in
  let t4 = w(t3, 104, 114) in
  let t5 = w(t4, 105, 115) in
  let t6 = w(t5, 106, 101) in
  let t7 = w(t6, 107, 114) in
  let t8 = w(t7, 108, 79) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 116) in
  let t11 = w(t10, 111, 105) in
  let t12 = w(t11, 112, 111) in
  let t13 = w(t12, 113, 110) in
  let t14 = w(t13, 114, 115) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 123) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 117) in
  let t22 = w(t21, 122, 114) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 101) in
  let t25 = w(t24, 125, 84) in
  let t26 = w(t25, 126, 121) in
  let t27 = w(t26, 127, 112) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 58) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 99) in
  let t33 = w(t32, 133, 111) in
  let t34 = w(t33, 134, 109) in
  let t35 = w(t34, 135, 109) in
  let t36 = w(t35, 136, 111) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 106) in
  let t39 = w(t38, 139, 115) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 125) in
  w(t41, 142, 125);

fn load_c36(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 51) in
  let t18 = w(t17, 118, 125) in
  w(t18, 119, 125);

fn load_c37(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 102) in
  let t19 = w(t18, 119, 97) in
  let t20 = w(t19, 120, 116) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 108) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 125) in
  w(t24, 125, 125);

fn load_c38(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 116) in
  let t18 = w(t17, 118, 114) in
  let t19 = w(t18, 119, 117) in
  let t20 = w(t19, 120, 101) in
  let t21 = w(t20, 121, 125) in
  w(t21, 122, 125);

fn load_c39(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 91) in
  let t18 = w(t17, 118, 93) in
  let t19 = w(t18, 119, 125) in
  w(t19, 120, 125);

fn load_c40(s:ints) -> ints =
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
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 91) in
  let t18 = w(t17, 118, 57) in
  let t19 = w(t18, 119, 44) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 97) in
  let t22 = w(t21, 122, 108) in
  let t23 = w(t22, 123, 119) in
  let t24 = w(t23, 124, 97) in
  let t25 = w(t24, 125, 121) in
  let t26 = w(t25, 126, 115) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 93) in
  let t29 = w(t28, 129, 125) in
  w(t29, 130, 125);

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
  let t9 = w(t8, 109, 123) in
  let t10 = w(t9, 110, 34) in
  let t11 = w(t10, 111, 115) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 109) in
  let t14 = w(t13, 114, 105) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 58) in
  let t17 = w(t16, 117, 91) in
  let t18 = w(t17, 118, 34) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 112) in
  let t22 = w(t21, 122, 101) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 44) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 97) in
  let t27 = w(t26, 127, 108) in
  let t28 = w(t27, 128, 119) in
  let t29 = w(t28, 129, 97) in
  let t30 = w(t29, 130, 121) in
  let t31 = w(t30, 131, 115) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 93) in
  let t34 = w(t33, 134, 125) in
  w(t34, 135, 125);

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 114) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 111) in
  let t5 = w(t4, 105, 116) in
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
  let t3 = w(t2, 103, 120) in
  let t4 = w(t3, 104, 116) in
  let t5 = w(t4, 105, 101) in
  let t6 = w(t5, 106, 110) in
  let t7 = w(t6, 107, 100) in
  let t8 = w(t7, 108, 115) in
  let t9 = w(t8, 109, 34) in
  let t10 = w(t9, 110, 58) in
  let t11 = w(t10, 111, 34) in
  let t12 = w(t11, 112, 97) in
  let t13 = w(t12, 113, 7) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 34) in
  w(t15, 116, 125);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 13, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 14, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 51, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 32, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 45, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 38, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 38, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 38, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 42, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 41, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 41, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 20, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 26, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 22, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 24, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 31, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 28, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 31, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 60, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 75, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 23, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 26, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 23, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 15, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 16, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 18, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 25, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 15, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 19, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 38, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 38, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 42, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 43, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 20, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 26, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 23, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 21, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 31, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 36, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 14, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 17, 0) in
  let sc0 = w(r43, 60, 0) in
  let sc1 = iterate(sum_step, 44, sc0) in
  w(sc1, 61, 44);
