// Pure-GS zero-libc validator for TypeScript tsconfig.json files.
// Enforces: root JSON object, balanced {}/[] (depth <= 16), valid escapes,
// allowlisted top-level keys (compilerOptions, include, exclude, files, extends),
// required compilerOptions object or extends string, compilerOptions enums
// (target, module, moduleResolution), boolean flags (strict, noEmit, skipLibCheck,
// esModuleInterop, declaration), string outDir/rootDir, string-array
// include/exclude/files, duplicate top-level key & control-byte rejection.
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots:
//   70=len, 71=err, 72=depth, 73=top_k, 74=seen_co, 75=seen_ext, 76=in_str,
//   77=esc, 78=str_len, 79=str_role, 80=pstate, 81=lit_len, 82=co_k,
//   83=in_co, 84=in_str_arr, 85=seen_inc, 86=seen_exc, 87=seen_files
// Input: 100..299, stack: 310..326, str_buf: 340..379, lit_buf: 390..409.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 71) in
  (cur == 0) ? w(s, 71, code) : s;

fn top_key_kind(s:ints, n:int) -> int =
  (n == 15 && r(s, 340) == 99 && r(s, 341) == 111 && r(s, 342) == 109 && r(s, 343) == 112 && r(s, 344) == 105 && r(s, 345) == 108 && r(s, 346) == 101 && r(s, 347) == 114 && r(s, 348) == 79 && r(s, 349) == 112 && r(s, 350) == 116 && r(s, 351) == 105 && r(s, 352) == 111 && r(s, 353) == 110 && r(s, 354) == 115) ? 1 :
  (n == 7 && r(s, 340) == 105 && r(s, 341) == 110 && r(s, 342) == 99 && r(s, 343) == 108 && r(s, 344) == 117 && r(s, 345) == 100 && r(s, 346) == 101) ? 2 :
  (n == 7 && r(s, 340) == 101 && r(s, 341) == 120 && r(s, 342) == 99 && r(s, 343) == 108 && r(s, 344) == 117 && r(s, 345) == 100 && r(s, 346) == 101) ? 3 :
  (n == 5 && r(s, 340) == 102 && r(s, 341) == 105 && r(s, 342) == 108 && r(s, 343) == 101 && r(s, 344) == 115) ? 4 :
  (n == 7 && r(s, 340) == 101 && r(s, 341) == 120 && r(s, 342) == 116 && r(s, 343) == 101 && r(s, 344) == 110 && r(s, 345) == 100 && r(s, 346) == 115) ? 5 : 0;

fn co_key_kind(s:ints, n:int) -> int =
  (n == 6 && r(s, 340) == 116 && r(s, 341) == 97 && r(s, 342) == 114 && r(s, 343) == 103 && r(s, 344) == 101 && r(s, 345) == 116) ? 1 :
  (n == 6 && r(s, 340) == 109 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 117 && r(s, 344) == 108 && r(s, 345) == 101) ? 2 :
  (n == 16 && r(s, 340) == 109 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 117 && r(s, 344) == 108 && r(s, 345) == 101 && r(s, 346) == 82 && r(s, 347) == 101 && r(s, 348) == 115 && r(s, 349) == 111 && r(s, 350) == 108 && r(s, 351) == 117 && r(s, 352) == 116 && r(s, 353) == 105 && r(s, 354) == 111 && r(s, 355) == 110) ? 3 :
  ((n == 6 && r(s, 340) == 115 && r(s, 341) == 116 && r(s, 342) == 114 && r(s, 343) == 105 && r(s, 344) == 99 && r(s, 345) == 116) || (n == 6 && r(s, 340) == 110 && r(s, 341) == 111 && r(s, 342) == 69 && r(s, 343) == 109 && r(s, 344) == 105 && r(s, 345) == 116) || (n == 12 && r(s, 340) == 115 && r(s, 341) == 107 && r(s, 342) == 105 && r(s, 343) == 112 && r(s, 344) == 76 && r(s, 345) == 105 && r(s, 346) == 98 && r(s, 347) == 67 && r(s, 348) == 104 && r(s, 349) == 101 && r(s, 350) == 99 && r(s, 351) == 107) || (n == 15 && r(s, 340) == 101 && r(s, 341) == 115 && r(s, 342) == 77 && r(s, 343) == 111 && r(s, 344) == 100 && r(s, 345) == 117 && r(s, 346) == 108 && r(s, 347) == 101 && r(s, 348) == 73 && r(s, 349) == 110 && r(s, 350) == 116 && r(s, 351) == 101 && r(s, 352) == 114 && r(s, 353) == 111 && r(s, 354) == 112) || (n == 11 && r(s, 340) == 100 && r(s, 341) == 101 && r(s, 342) == 99 && r(s, 343) == 108 && r(s, 344) == 97 && r(s, 345) == 114 && r(s, 346) == 97 && r(s, 347) == 116 && r(s, 348) == 105 && r(s, 349) == 111 && r(s, 350) == 110)) ? 4 :
  ((n == 6 && r(s, 340) == 111 && r(s, 341) == 117 && r(s, 342) == 116 && r(s, 343) == 68 && r(s, 344) == 105 && r(s, 345) == 114) || (n == 7 && r(s, 340) == 114 && r(s, 341) == 111 && r(s, 342) == 111 && r(s, 343) == 116 && r(s, 344) == 68 && r(s, 345) == 105 && r(s, 346) == 114)) ? 5 : 0;

fn target_ok(s:ints, n:int) -> int =
  ((n == 6 && r(s, 340) == 69 && r(s, 341) == 83 && r(s, 342) == 50 && r(s, 343) == 48 && r(s, 344) == 50 && r(s, 345) == 48) || (n == 6 && r(s, 340) == 69 && r(s, 341) == 83 && r(s, 342) == 50 && r(s, 343) == 48 && r(s, 344) == 50 && r(s, 345) == 49) || (n == 6 && r(s, 340) == 69 && r(s, 341) == 83 && r(s, 342) == 50 && r(s, 343) == 48 && r(s, 344) == 50 && r(s, 345) == 50) || (n == 6 && r(s, 340) == 69 && r(s, 341) == 83 && r(s, 342) == 78 && r(s, 343) == 101 && r(s, 344) == 120 && r(s, 345) == 116)) ? 1 : 0;

fn module_ok(s:ints, n:int) -> int =
  ((n == 8 && r(s, 340) == 67 && r(s, 341) == 111 && r(s, 342) == 109 && r(s, 343) == 109 && r(s, 344) == 111 && r(s, 345) == 110 && r(s, 346) == 74 && r(s, 347) == 83) || (n == 6 && r(s, 340) == 69 && r(s, 341) == 83 && r(s, 342) == 78 && r(s, 343) == 101 && r(s, 344) == 120 && r(s, 345) == 116) || (n == 8 && r(s, 340) == 78 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 101 && r(s, 344) == 78 && r(s, 345) == 101 && r(s, 346) == 120 && r(s, 347) == 116)) ? 1 : 0;

fn mr_ok(s:ints, n:int) -> int =
  ((n == 4 && r(s, 340) == 110 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 101) || (n == 7 && r(s, 340) == 98 && r(s, 341) == 117 && r(s, 342) == 110 && r(s, 343) == 100 && r(s, 344) == 108 && r(s, 345) == 101 && r(s, 346) == 114) || (n == 8 && r(s, 340) == 110 && r(s, 341) == 111 && r(s, 342) == 100 && r(s, 343) == 101 && r(s, 344) == 110 && r(s, 345) == 101 && r(s, 346) == 120 && r(s, 347) == 116)) ? 1 : 0;

fn lit_is_bool(s:ints, n:int) -> int =
  ((n == 4 && r(s, 390) == 116 && r(s, 391) == 114 && r(s, 392) == 117 && r(s, 393) == 101) || (n == 5 && r(s, 390) == 102 && r(s, 391) == 97 && r(s, 392) == 108 && r(s, 393) == 115 && r(s, 394) == 101)) ? 1 : 0;

fn lit_is_valid(s:ints, n:int) -> int =
  ((n == 4 && r(s, 390) == 116 && r(s, 391) == 114 && r(s, 392) == 117 && r(s, 393) == 101) || (n == 5 && r(s, 390) == 102 && r(s, 391) == 97 && r(s, 392) == 108 && r(s, 393) == 115 && r(s, 394) == 101) || (n == 4 && r(s, 390) == 110 && r(s, 391) == 117 && r(s, 392) == 108 && r(s, 393) == 108)) ? 1 :
  let c0 = r(s, 390) in
  (n > 0 && (is_dig(c0) == 1 || c0 == 45)) ? 1 : 0;

fn finish_lit(s:ints) -> ints =
  let st = r(s, 80) in
  (st != 8) ? s :
  let n = r(s, 81) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let cok = r(s, 82) in
  let inco = r(s, 83) in
  let insa = r(s, 84) in
  let ok = lit_is_valid(s, n) in
  let is_b = lit_is_bool(s, n) in
  let s1 = (ok == 0) ? set_err(s, 1) : s in
  let s2 = (d == 1 && (tk >= 1 && tk <= 5)) ? set_err(s1, 2) : s1 in
  let s3 = (d == 2 && inco == 1 && (cok == 1 || cok == 2 || cok == 3 || cok == 5)) ? set_err(s2, 3) : s2 in
  let s4 = (d == 2 && inco == 1 && cok == 4 && is_b == 0) ? set_err(s3, 4) : s3 in
  let s5 = (d == 2 && insa == 1) ? set_err(s4, 5) : s4 in
  let s6 = w(s5, 81, 0) in
  w(s6, 80, 5);

fn mark_top_seen(s:ints, tk:int) -> ints =
  (tk == 1) ? w(s, 74, 1) :
  (tk == 2) ? w(s, 85, 1) :
  (tk == 3) ? w(s, 86, 1) :
  (tk == 4) ? w(s, 87, 1) :
  (tk == 5) ? w(s, 75, 1) : s;

fn is_top_seen(s:ints, tk:int) -> int =
  (tk == 1) ? r(s, 74) :
  (tk == 2) ? r(s, 85) :
  (tk == 3) ? r(s, 86) :
  (tk == 4) ? r(s, 87) :
  (tk == 5) ? r(s, 75) : 0;

fn finish_str_key(s:ints) -> ints =
  let n = r(s, 78) in
  let d = r(s, 72) in
  let inco = r(s, 83) in
  (d == 1) ? (
    let tk = top_key_kind(s, n) in
    let s1 = (tk == 0) ? set_err(s, 6) : s in
    let dup = is_top_seen(s1, tk) in
    let s2 = (tk != 0 && dup == 1) ? set_err(s1, 7) : s1 in
    let s3 = mark_top_seen(s2, tk) in
    let s4 = w(s3, 73, tk) in
    let s5 = w(s4, 76, 0) in
    w(s5, 80, 3)
  ) : (d == 2 && inco == 1) ? (
    let cok = co_key_kind(s, n) in
    let s1 = w(s, 82, cok) in
    let s2 = w(s1, 76, 0) in
    w(s2, 80, 3)
  ) : (
    let s1 = w(s, 76, 0) in
    w(s1, 80, 3)
  );

fn finish_str_val(s:ints) -> ints =
  let n = r(s, 78) in
  let role = r(s, 79) in
  let s1 = (role == 2 && target_ok(s, n) == 0) ? set_err(s, 3) : s in
  let s2 = (role == 3 && module_ok(s1, n) == 0) ? set_err(s1, 3) : s1 in
  let s3 = (role == 4 && mr_ok(s2, n) == 0) ? set_err(s2, 3) : s2 in
  let s4 = w(s3, 76, 0) in
  let s5 = w(s4, 79, 0) in
  w(s5, 80, 5);

fn open_str(s:ints) -> ints =
  let st = r(s, 80) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let cok = r(s, 82) in
  let inco = r(s, 83) in
  let is_key = (st == 1 || st == 2) ? 1 : 0 in
  let is_val = (st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let s1 = (is_key == 0 && is_val == 0) ? set_err(s, 1) : s in
  let s2 = (is_val == 1 && d == 1 && tk >= 1 && tk <= 4) ? set_err(s1, 2) : s1 in
  let s3 = (is_val == 1 && d == 2 && inco == 1 && cok == 4) ? set_err(s2, 4) : s2 in
  let role = (is_key == 1) ? 1 :
             (is_val == 1 && d == 2 && inco == 1 && cok == 1) ? 2 :
             (is_val == 1 && d == 2 && inco == 1 && cok == 2) ? 3 :
             (is_val == 1 && d == 2 && inco == 1 && cok == 3) ? 4 : 0 in
  let s4 = w(s3, 76, 1) in
  let s5 = w(s4, 77, 0) in
  let s6 = w(s5, 78, 0) in
  w(s6, 79, role);

fn step_in_str(s:ints, c:int) -> ints =
  let esc = r(s, 77) in
  let role = r(s, 79) in
  let sl = r(s, 78) in
  (c < 32) ? set_err(s, 8)
  : (esc == 1) ? w(s, 77, 0)
  : (c == 92) ? w(s, 77, 1)
  : (c == 34) ? ((role == 1) ? finish_str_key(s) : finish_str_val(s))
  : (
    let s1 = (sl < 40) ? w(s, 340 + sl, c) : s in
    w(s1, 78, sl + 1)
  );

fn open_obj(s:ints) -> ints =
  let st = r(s, 80) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let cok = r(s, 82) in
  let inco = r(s, 83) in
  let insa = r(s, 84) in
  let ok = (st == 0 || st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let s1 = (ok == 0) ? set_err(s, 1) : s in
  let s2 = (d == 1 && tk >= 2 && tk <= 5) ? set_err(s1, 2) : s1 in
  let s3 = (d == 2 && inco == 1 && cok >= 1 && cok <= 5) ? set_err(s2, 3) : s2 in
  let s4 = (d == 2 && insa == 1) ? set_err(s3, 5) : s3 in
  let nd = d + 1 in
  let s5 = (nd > 16) ? set_err(s4, 1) : s4 in
  let s6 = w(s5, 72, nd) in
  let s7 = w(s6, 310 + nd, 1) in
  let s8 = (d == 1 && tk == 1) ? w(s7, 83, 1) : s7 in
  w(s8, 80, 1);

fn open_arr(s:ints) -> ints =
  let st = r(s, 80) in
  let d = r(s, 72) in
  let tk = r(s, 73) in
  let cok = r(s, 82) in
  let inco = r(s, 83) in
  let insa = r(s, 84) in
  let ok = (st == 4 || st == 6 || st == 7) ? 1 : 0 in
  let s1 = (ok == 0) ? set_err(s, 1) : s in
  let s2 = (d == 1 && (tk == 1 || tk == 5)) ? set_err(s1, 2) : s1 in
  let s3 = (d == 2 && inco == 1 && cok >= 1 && cok <= 5) ? set_err(s2, 3) : s2 in
  let s4 = (d == 2 && insa == 1) ? set_err(s3, 5) : s3 in
  let nd = d + 1 in
  let s5 = (nd > 16) ? set_err(s4, 1) : s4 in
  let s6 = w(s5, 72, nd) in
  let s7 = w(s6, 310 + nd, 2) in
  let s8 = (d == 1 && tk >= 2 && tk <= 4) ? w(s7, 84, 1) : s7 in
  w(s8, 80, 6);

fn close_obj(s:ints) -> ints =
  let s1 = finish_lit(s) in
  let st = r(s1, 80) in
  let d = r(s1, 72) in
  let ck = r(s1, 310 + d) in
  let ok = ((st == 1 || st == 5) && d > 0 && ck == 1) ? 1 : 0 in
  let s2 = (ok == 0) ? set_err(s1, 1) : s1 in
  let s3 = (d == 2 && r(s2, 83) == 1) ? w(s2, 83, 0) : s2 in
  let nd = (d > 0) ? (d - 1) : 0 in
  let s4 = w(s3, 72, nd) in
  w(s4, 80, (nd == 0) ? 9 : 5);

fn close_arr(s:ints) -> ints =
  let s1 = finish_lit(s) in
  let st = r(s1, 80) in
  let d = r(s1, 72) in
  let ck = r(s1, 310 + d) in
  let ok = ((st == 6 || st == 5) && d > 0 && ck == 2) ? 1 : 0 in
  let s2 = (ok == 0) ? set_err(s1, 1) : s1 in
  let s3 = (d == 2 && r(s2, 84) == 1) ? w(s2, 84, 0) : s2 in
  let nd = (d > 0) ? (d - 1) : 0 in
  let s4 = w(s3, 72, nd) in
  w(s4, 80, 5);

fn step_normal(s:ints, c:int) -> ints =
  let st = r(s, 80) in
  let d = r(s, 72) in
  (is_ws(c) == 1) ? finish_lit(s)
  : (c == 34) ? open_str(s)
  : (c == 123) ? open_obj(s)
  : (c == 125) ? close_obj(s)
  : (c == 91) ? open_arr(s)
  : (c == 93) ? close_arr(s)
  : (c == 58) ? ((st == 3) ? w(s, 80, 4) : set_err(s, 1))
  : (c == 44) ? (
    let s1 = finish_lit(s) in
    let st1 = r(s1, 80) in
    let ck = r(s1, 310 + d) in
    (st1 != 5 || d == 0) ? set_err(s1, 1) : w(s1, 80, (ck == 1) ? 2 : 7)
  ) : (c >= 33 && c <= 126) ? (
    let s1 = (st == 4 || st == 6 || st == 7) ? (
      let a1 = w(s, 80, 8) in
      w(a1, 81, 0)
    ) : (st == 8) ? s : set_err(s, 1) in
    let ll = r(s1, 81) in
    let s2 = (ll < 20) ? w(s1, 390 + ll, c) : s1 in
    w(s2, 81, ll + 1)
  ) : set_err(s, 8);

fn step_byte(s:ints, i:int) -> ints =
  let n = r(s, 70) in
  let err = r(s, 71) in
  let c = r(s, 100 + i) in
  let in_s = r(s, 76) in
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
  let s17 = w(s16, 86, 0) in
  w(s17, 87, 0);

fn validate(s:ints, n:int) -> ints =
  let s0 = init_parser(s, n) in
  let s1 = iterate(step_byte, 200, s0) in
  let s2 = (r(s1, 76) != 0) ? set_err(s1, 1) : s1 in
  let s3 = (r(s2, 80) != 9 || r(s2, 72) != 0) ? set_err(s2, 1) : s2 in
  let co = r(s3, 74) in
  let ex = r(s3, 75) in
  (co == 0 && ex == 0) ? set_err(s3, 9) : s3;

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
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  w(t20, 121, 125);

fn load_c1(s:ints) -> ints =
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
  let t12 = w(t11, 112, 46) in
  let t13 = w(t12, 113, 47) in
  let t14 = w(t13, 114, 116) in
  let t15 = w(t14, 115, 115) in
  let t16 = w(t15, 116, 99) in
  let t17 = w(t16, 117, 111) in
  let t18 = w(t17, 118, 110) in
  let t19 = w(t18, 119, 102) in
  let t20 = w(t19, 120, 105) in
  let t21 = w(t20, 121, 103) in
  let t22 = w(t21, 122, 46) in
  let t23 = w(t22, 123, 98) in
  let t24 = w(t23, 124, 97) in
  let t25 = w(t24, 125, 115) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 46) in
  let t28 = w(t27, 128, 106) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 111) in
  let t31 = w(t30, 131, 110) in
  let t32 = w(t31, 132, 34) in
  w(t32, 133, 125);

fn load_c2(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 48) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c3(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 49) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c4(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 50) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c5(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 78) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 120) in
  let t35 = w(t34, 135, 116) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c6(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 67) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 109) in
  let t33 = w(t32, 133, 109) in
  let t34 = w(t33, 134, 111) in
  let t35 = w(t34, 135, 110) in
  let t36 = w(t35, 136, 74) in
  let t37 = w(t36, 137, 83) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 125) in
  w(t39, 140, 125);

fn load_c7(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 78) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 120) in
  let t35 = w(t34, 135, 116) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 125) in
  w(t37, 138, 125);

fn load_c8(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 78) in
  let t31 = w(t30, 131, 111) in
  let t32 = w(t31, 132, 100) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 78) in
  let t35 = w(t34, 135, 101) in
  let t36 = w(t35, 136, 120) in
  let t37 = w(t36, 137, 116) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 125) in
  w(t39, 140, 125);

fn load_c9(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 82) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 111) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 110) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 100) in
  let t43 = w(t42, 143, 101) in
  let t44 = w(t43, 144, 34) in
  let t45 = w(t44, 145, 125) in
  w(t45, 146, 125);

fn load_c10(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 82) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 111) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 98) in
  let t41 = w(t40, 141, 117) in
  let t42 = w(t41, 142, 110) in
  let t43 = w(t42, 143, 100) in
  let t44 = w(t43, 144, 108) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 114) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 125) in
  w(t48, 149, 125);

fn load_c11(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 82) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 111) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 110) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 100) in
  let t43 = w(t42, 143, 101) in
  let t44 = w(t43, 144, 110) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 120) in
  let t47 = w(t46, 147, 116) in
  let t48 = w(t47, 148, 34) in
  let t49 = w(t48, 149, 125) in
  w(t49, 150, 125);

fn load_c12(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 117) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 44) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 110) in
  let t36 = w(t35, 136, 111) in
  let t37 = w(t36, 137, 69) in
  let t38 = w(t37, 138, 109) in
  let t39 = w(t38, 139, 105) in
  let t40 = w(t39, 140, 116) in
  let t41 = w(t40, 141, 34) in
  let t42 = w(t41, 142, 58) in
  let t43 = w(t42, 143, 102) in
  let t44 = w(t43, 144, 97) in
  let t45 = w(t44, 145, 108) in
  let t46 = w(t45, 146, 115) in
  let t47 = w(t46, 147, 101) in
  let t48 = w(t47, 148, 44) in
  let t49 = w(t48, 149, 34) in
  let t50 = w(t49, 150, 115) in
  let t51 = w(t50, 151, 107) in
  let t52 = w(t51, 152, 105) in
  let t53 = w(t52, 153, 112) in
  let t54 = w(t53, 154, 76) in
  let t55 = w(t54, 155, 105) in
  let t56 = w(t55, 156, 98) in
  let t57 = w(t56, 157, 67) in
  let t58 = w(t57, 158, 104) in
  let t59 = w(t58, 159, 101) in
  let t60 = w(t59, 160, 99) in
  let t61 = w(t60, 161, 107) in
  let t62 = w(t61, 162, 34) in
  let t63 = w(t62, 163, 58) in
  let t64 = w(t63, 164, 116) in
  let t65 = w(t64, 165, 114) in
  let t66 = w(t65, 166, 117) in
  let t67 = w(t66, 167, 101) in
  let t68 = w(t67, 168, 125) in
  w(t68, 169, 125);

fn load_c13(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 101) in
  let t22 = w(t21, 122, 115) in
  let t23 = w(t22, 123, 77) in
  let t24 = w(t23, 124, 111) in
  let t25 = w(t24, 125, 100) in
  let t26 = w(t25, 126, 117) in
  let t27 = w(t26, 127, 108) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 73) in
  let t30 = w(t29, 130, 110) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 114) in
  let t34 = w(t33, 134, 111) in
  let t35 = w(t34, 135, 112) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 58) in
  let t38 = w(t37, 138, 116) in
  let t39 = w(t38, 139, 114) in
  let t40 = w(t39, 140, 117) in
  let t41 = w(t40, 141, 101) in
  let t42 = w(t41, 142, 44) in
  let t43 = w(t42, 143, 34) in
  let t44 = w(t43, 144, 100) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 99) in
  let t47 = w(t46, 147, 108) in
  let t48 = w(t47, 148, 97) in
  let t49 = w(t48, 149, 114) in
  let t50 = w(t49, 150, 97) in
  let t51 = w(t50, 151, 116) in
  let t52 = w(t51, 152, 105) in
  let t53 = w(t52, 153, 111) in
  let t54 = w(t53, 154, 110) in
  let t55 = w(t54, 155, 34) in
  let t56 = w(t55, 156, 58) in
  let t57 = w(t56, 157, 102) in
  let t58 = w(t57, 158, 97) in
  let t59 = w(t58, 159, 108) in
  let t60 = w(t59, 160, 115) in
  let t61 = w(t60, 161, 101) in
  let t62 = w(t61, 162, 125) in
  w(t62, 163, 125);

fn load_c14(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 111) in
  let t22 = w(t21, 122, 117) in
  let t23 = w(t22, 123, 116) in
  let t24 = w(t23, 124, 68) in
  let t25 = w(t24, 125, 105) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 46) in
  let t31 = w(t30, 131, 47) in
  let t32 = w(t31, 132, 100) in
  let t33 = w(t32, 133, 105) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 116) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 44) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 114) in
  let t40 = w(t39, 140, 111) in
  let t41 = w(t40, 141, 111) in
  let t42 = w(t41, 142, 116) in
  let t43 = w(t42, 143, 68) in
  let t44 = w(t43, 144, 105) in
  let t45 = w(t44, 145, 114) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 58) in
  let t48 = w(t47, 148, 34) in
  let t49 = w(t48, 149, 46) in
  let t50 = w(t49, 150, 47) in
  let t51 = w(t50, 151, 115) in
  let t52 = w(t51, 152, 114) in
  let t53 = w(t52, 153, 99) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 125) in
  w(t55, 156, 125);

fn load_c15(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 117) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 125) in
  let t34 = w(t33, 134, 44) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 105) in
  let t37 = w(t36, 137, 110) in
  let t38 = w(t37, 138, 99) in
  let t39 = w(t38, 139, 108) in
  let t40 = w(t39, 140, 117) in
  let t41 = w(t40, 141, 100) in
  let t42 = w(t41, 142, 101) in
  let t43 = w(t42, 143, 34) in
  let t44 = w(t43, 144, 58) in
  let t45 = w(t44, 145, 91) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 115) in
  let t48 = w(t47, 148, 114) in
  let t49 = w(t48, 149, 99) in
  let t50 = w(t49, 150, 47) in
  let t51 = w(t50, 151, 42) in
  let t52 = w(t51, 152, 42) in
  let t53 = w(t52, 153, 47) in
  let t54 = w(t53, 154, 42) in
  let t55 = w(t54, 155, 34) in
  let t56 = w(t55, 156, 93) in
  w(t56, 157, 125);

fn load_c16(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 101) in
  let t24 = w(t23, 124, 120) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 117) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 91) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 110) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 100) in
  let t37 = w(t36, 137, 101) in
  let t38 = w(t37, 138, 95) in
  let t39 = w(t38, 139, 109) in
  let t40 = w(t39, 140, 111) in
  let t41 = w(t40, 141, 100) in
  let t42 = w(t41, 142, 117) in
  let t43 = w(t42, 143, 108) in
  let t44 = w(t43, 144, 101) in
  let t45 = w(t44, 145, 115) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 44) in
  let t48 = w(t47, 148, 34) in
  let t49 = w(t48, 149, 100) in
  let t50 = w(t49, 150, 105) in
  let t51 = w(t50, 151, 115) in
  let t52 = w(t51, 152, 116) in
  let t53 = w(t52, 153, 34) in
  let t54 = w(t53, 154, 93) in
  w(t54, 155, 125);

fn load_c17(s:ints) -> ints =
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
  let t12 = w(t11, 112, 46) in
  let t13 = w(t12, 113, 47) in
  let t14 = w(t13, 114, 98) in
  let t15 = w(t14, 115, 97) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 101) in
  let t18 = w(t17, 118, 46) in
  let t19 = w(t18, 119, 106) in
  let t20 = w(t19, 120, 115) in
  let t21 = w(t20, 121, 111) in
  let t22 = w(t21, 122, 110) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 44) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 102) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 108) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 115) in
  let t31 = w(t30, 131, 34) in
  let t32 = w(t31, 132, 58) in
  let t33 = w(t32, 133, 91) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 115) in
  let t36 = w(t35, 136, 114) in
  let t37 = w(t36, 137, 99) in
  let t38 = w(t37, 138, 47) in
  let t39 = w(t38, 139, 105) in
  let t40 = w(t39, 140, 110) in
  let t41 = w(t40, 141, 100) in
  let t42 = w(t41, 142, 101) in
  let t43 = w(t42, 143, 120) in
  let t44 = w(t43, 144, 46) in
  let t45 = w(t44, 145, 116) in
  let t46 = w(t45, 146, 115) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 93) in
  w(t48, 149, 125);

fn load_c18(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 48) in
  let t34 = w(t33, 134, 50) in
  let t35 = w(t34, 135, 50) in
  let t36 = w(t35, 136, 34) in
  let t37 = w(t36, 137, 44) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 108) in
  let t40 = w(t39, 140, 105) in
  let t41 = w(t40, 141, 98) in
  let t42 = w(t41, 142, 34) in
  let t43 = w(t42, 143, 58) in
  let t44 = w(t43, 144, 91) in
  let t45 = w(t44, 145, 34) in
  let t46 = w(t45, 146, 69) in
  let t47 = w(t46, 147, 83) in
  let t48 = w(t47, 148, 50) in
  let t49 = w(t48, 149, 48) in
  let t50 = w(t49, 150, 50) in
  let t51 = w(t50, 151, 50) in
  let t52 = w(t51, 152, 34) in
  let t53 = w(t52, 153, 44) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 68) in
  let t56 = w(t55, 156, 79) in
  let t57 = w(t56, 157, 77) in
  let t58 = w(t57, 158, 34) in
  let t59 = w(t58, 159, 93) in
  let t60 = w(t59, 160, 125) in
  w(t60, 161, 125);

fn load_c19(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 13) in
  let t2 = w(t1, 102, 10) in
  let t3 = w(t2, 103, 32) in
  let t4 = w(t3, 104, 32) in
  let t5 = w(t4, 105, 34) in
  let t6 = w(t5, 106, 99) in
  let t7 = w(t6, 107, 111) in
  let t8 = w(t7, 108, 109) in
  let t9 = w(t8, 109, 112) in
  let t10 = w(t9, 110, 105) in
  let t11 = w(t10, 111, 108) in
  let t12 = w(t11, 112, 101) in
  let t13 = w(t12, 113, 114) in
  let t14 = w(t13, 114, 79) in
  let t15 = w(t14, 115, 112) in
  let t16 = w(t15, 116, 116) in
  let t17 = w(t16, 117, 105) in
  let t18 = w(t17, 118, 111) in
  let t19 = w(t18, 119, 110) in
  let t20 = w(t19, 120, 115) in
  let t21 = w(t20, 121, 34) in
  let t22 = w(t21, 122, 58) in
  let t23 = w(t22, 123, 32) in
  let t24 = w(t23, 124, 123) in
  let t25 = w(t24, 125, 10) in
  let t26 = w(t25, 126, 32) in
  let t27 = w(t26, 127, 32) in
  let t28 = w(t27, 128, 32) in
  let t29 = w(t28, 129, 32) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 116) in
  let t32 = w(t31, 132, 97) in
  let t33 = w(t32, 133, 114) in
  let t34 = w(t33, 134, 103) in
  let t35 = w(t34, 135, 101) in
  let t36 = w(t35, 136, 116) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 32) in
  let t40 = w(t39, 140, 34) in
  let t41 = w(t40, 141, 69) in
  let t42 = w(t41, 142, 83) in
  let t43 = w(t42, 143, 50) in
  let t44 = w(t43, 144, 48) in
  let t45 = w(t44, 145, 50) in
  let t46 = w(t45, 146, 50) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 44) in
  let t49 = w(t48, 149, 10) in
  let t50 = w(t49, 150, 32) in
  let t51 = w(t50, 151, 32) in
  let t52 = w(t51, 152, 32) in
  let t53 = w(t52, 153, 32) in
  let t54 = w(t53, 154, 34) in
  let t55 = w(t54, 155, 115) in
  let t56 = w(t55, 156, 116) in
  let t57 = w(t56, 157, 114) in
  let t58 = w(t57, 158, 105) in
  let t59 = w(t58, 159, 99) in
  let t60 = w(t59, 160, 116) in
  let t61 = w(t60, 161, 34) in
  let t62 = w(t61, 162, 58) in
  let t63 = w(t62, 163, 32) in
  let t64 = w(t63, 164, 116) in
  let t65 = w(t64, 165, 114) in
  let t66 = w(t65, 166, 117) in
  let t67 = w(t66, 167, 101) in
  let t68 = w(t67, 168, 10) in
  let t69 = w(t68, 169, 32) in
  let t70 = w(t69, 170, 32) in
  let t71 = w(t70, 171, 125) in
  let t72 = w(t71, 172, 10) in
  let t73 = w(t72, 173, 125) in
  w(t73, 174, 10);

fn load_c20(s:ints) -> ints =
  s;

fn load_c21(s:ints) -> ints =
  let t0 = w(s, 100, 91) in
  w(t0, 101, 93);

fn load_c22(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  w(t0, 101, 125);

fn load_c23(s:ints) -> ints =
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
  let t16 = w(t15, 116, 34) in
  let t17 = w(t16, 117, 93) in
  w(t17, 118, 125);

fn load_c24(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 102) in
  let t24 = w(t23, 124, 111) in
  let t25 = w(t24, 125, 111) in
  let t26 = w(t25, 126, 34) in
  let t27 = w(t26, 127, 58) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 98) in
  let t30 = w(t29, 130, 97) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 34) in
  w(t32, 133, 125);

fn load_c25(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 99) in
  let t24 = w(t23, 124, 111) in
  let t25 = w(t24, 125, 109) in
  let t26 = w(t25, 126, 112) in
  let t27 = w(t26, 127, 105) in
  let t28 = w(t27, 128, 108) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 79) in
  let t32 = w(t31, 132, 112) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 115) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 58) in
  let t40 = w(t39, 140, 123) in
  let t41 = w(t40, 141, 125) in
  w(t41, 142, 125);

fn load_c26(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 105) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 117) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 91) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 97) in
  let t35 = w(t34, 135, 34) in
  let t36 = w(t35, 136, 93) in
  let t37 = w(t36, 137, 44) in
  let t38 = w(t37, 138, 34) in
  let t39 = w(t38, 139, 105) in
  let t40 = w(t39, 140, 110) in
  let t41 = w(t40, 141, 99) in
  let t42 = w(t41, 142, 108) in
  let t43 = w(t42, 143, 117) in
  let t44 = w(t43, 144, 100) in
  let t45 = w(t44, 145, 101) in
  let t46 = w(t45, 146, 34) in
  let t47 = w(t46, 147, 58) in
  let t48 = w(t47, 148, 91) in
  let t49 = w(t48, 149, 34) in
  let t50 = w(t49, 150, 98) in
  let t51 = w(t50, 151, 34) in
  let t52 = w(t51, 152, 93) in
  w(t52, 153, 125);

fn load_c27(s:ints) -> ints =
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
  let t13 = w(t12, 113, 34) in
  let t14 = w(t13, 114, 44) in
  let t15 = w(t14, 115, 34) in
  let t16 = w(t15, 116, 101) in
  let t17 = w(t16, 117, 120) in
  let t18 = w(t17, 118, 116) in
  let t19 = w(t18, 119, 101) in
  let t20 = w(t19, 120, 110) in
  let t21 = w(t20, 121, 100) in
  let t22 = w(t21, 122, 115) in
  let t23 = w(t22, 123, 34) in
  let t24 = w(t23, 124, 58) in
  let t25 = w(t24, 125, 34) in
  let t26 = w(t25, 126, 98) in
  let t27 = w(t26, 127, 34) in
  w(t27, 128, 125);

fn load_c28(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 91) in
  let t20 = w(t19, 120, 93) in
  w(t20, 121, 125);

fn load_c29(s:ints) -> ints =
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
  let t11 = w(t10, 111, 116) in
  let t12 = w(t11, 112, 114) in
  let t13 = w(t12, 113, 117) in
  let t14 = w(t13, 114, 101) in
  w(t14, 115, 125);

fn load_c30(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 69) in
  let t31 = w(t30, 131, 83) in
  let t32 = w(t31, 132, 53) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 125) in
  w(t34, 135, 125);

fn load_c31(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 116) in
  let t22 = w(t21, 122, 97) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 103) in
  let t25 = w(t24, 125, 101) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 50) in
  let t30 = w(t29, 130, 48) in
  let t31 = w(t30, 131, 50) in
  let t32 = w(t31, 132, 50) in
  let t33 = w(t32, 133, 125) in
  w(t33, 134, 125);

fn load_c32(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 65) in
  let t31 = w(t30, 131, 77) in
  let t32 = w(t31, 132, 68) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 125) in
  w(t34, 135, 125);

fn load_c33(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 109) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 100) in
  let t24 = w(t23, 124, 117) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 82) in
  let t28 = w(t27, 128, 101) in
  let t29 = w(t28, 129, 115) in
  let t30 = w(t29, 130, 111) in
  let t31 = w(t30, 131, 108) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 116) in
  let t34 = w(t33, 134, 105) in
  let t35 = w(t34, 135, 111) in
  let t36 = w(t35, 136, 110) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 58) in
  let t39 = w(t38, 139, 34) in
  let t40 = w(t39, 140, 99) in
  let t41 = w(t40, 141, 108) in
  let t42 = w(t41, 142, 97) in
  let t43 = w(t42, 143, 115) in
  let t44 = w(t43, 144, 115) in
  let t45 = w(t44, 145, 105) in
  let t46 = w(t45, 146, 99) in
  let t47 = w(t46, 147, 34) in
  let t48 = w(t47, 148, 125) in
  w(t48, 149, 125);

fn load_c34(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 34) in
  let t30 = w(t29, 130, 116) in
  let t31 = w(t30, 131, 114) in
  let t32 = w(t31, 132, 117) in
  let t33 = w(t32, 133, 101) in
  let t34 = w(t33, 134, 34) in
  let t35 = w(t34, 135, 125) in
  w(t35, 136, 125);

fn load_c35(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 110) in
  let t22 = w(t21, 122, 111) in
  let t23 = w(t22, 123, 69) in
  let t24 = w(t23, 124, 109) in
  let t25 = w(t24, 125, 105) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 49) in
  let t30 = w(t29, 130, 125) in
  w(t30, 131, 125);

fn load_c36(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 107) in
  let t23 = w(t22, 123, 105) in
  let t24 = w(t23, 124, 112) in
  let t25 = w(t24, 125, 76) in
  let t26 = w(t25, 126, 105) in
  let t27 = w(t26, 127, 98) in
  let t28 = w(t27, 128, 67) in
  let t29 = w(t28, 129, 104) in
  let t30 = w(t29, 130, 101) in
  let t31 = w(t30, 131, 99) in
  let t32 = w(t31, 132, 107) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 58) in
  let t35 = w(t34, 135, 110) in
  let t36 = w(t35, 136, 117) in
  let t37 = w(t36, 137, 108) in
  let t38 = w(t37, 138, 108) in
  let t39 = w(t38, 139, 125) in
  w(t39, 140, 125);

fn load_c37(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 111) in
  let t22 = w(t21, 122, 117) in
  let t23 = w(t22, 123, 116) in
  let t24 = w(t23, 124, 68) in
  let t25 = w(t24, 125, 105) in
  let t26 = w(t25, 126, 114) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 117) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 125) in
  w(t33, 134, 125);

fn load_c38(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 105) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 117) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 34) in
  let t33 = w(t32, 133, 115) in
  let t34 = w(t33, 134, 114) in
  let t35 = w(t34, 135, 99) in
  let t36 = w(t35, 136, 34) in
  w(t36, 137, 125);

fn load_c39(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 105) in
  let t24 = w(t23, 124, 110) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 117) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 91) in
  let t33 = w(t32, 133, 34) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 114) in
  let t36 = w(t35, 136, 99) in
  let t37 = w(t36, 137, 34) in
  let t38 = w(t37, 138, 44) in
  let t39 = w(t38, 139, 49) in
  let t40 = w(t39, 140, 50) in
  let t41 = w(t40, 141, 51) in
  let t42 = w(t41, 142, 93) in
  w(t42, 143, 125);

fn load_c40(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 101) in
  let t24 = w(t23, 124, 120) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 108) in
  let t27 = w(t26, 127, 117) in
  let t28 = w(t27, 128, 100) in
  let t29 = w(t28, 129, 101) in
  let t30 = w(t29, 130, 34) in
  let t31 = w(t30, 131, 58) in
  let t32 = w(t31, 132, 91) in
  let t33 = w(t32, 133, 123) in
  let t34 = w(t33, 134, 125) in
  let t35 = w(t34, 135, 93) in
  w(t35, 136, 125);

fn load_c41(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 125) in
  let t21 = w(t20, 121, 44) in
  let t22 = w(t21, 122, 34) in
  let t23 = w(t22, 123, 102) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 108) in
  let t26 = w(t25, 126, 101) in
  let t27 = w(t26, 127, 115) in
  let t28 = w(t27, 128, 34) in
  let t29 = w(t28, 129, 58) in
  let t30 = w(t29, 130, 91) in
  let t31 = w(t30, 131, 102) in
  let t32 = w(t31, 132, 97) in
  let t33 = w(t32, 133, 108) in
  let t34 = w(t33, 134, 115) in
  let t35 = w(t34, 135, 101) in
  let t36 = w(t35, 136, 93) in
  w(t36, 137, 125);

fn load_c42(s:ints) -> ints =
  let t0 = w(s, 100, 123) in
  let t1 = w(t0, 101, 34) in
  let t2 = w(t1, 102, 99) in
  let t3 = w(t2, 103, 111) in
  let t4 = w(t3, 104, 109) in
  let t5 = w(t4, 105, 112) in
  let t6 = w(t5, 106, 105) in
  let t7 = w(t6, 107, 108) in
  let t8 = w(t7, 108, 101) in
  let t9 = w(t8, 109, 114) in
  let t10 = w(t9, 110, 79) in
  let t11 = w(t10, 111, 112) in
  let t12 = w(t11, 112, 116) in
  let t13 = w(t12, 113, 105) in
  let t14 = w(t13, 114, 111) in
  let t15 = w(t14, 115, 110) in
  let t16 = w(t15, 116, 115) in
  let t17 = w(t16, 117, 34) in
  let t18 = w(t17, 118, 58) in
  let t19 = w(t18, 119, 123) in
  let t20 = w(t19, 120, 34) in
  let t21 = w(t20, 121, 115) in
  let t22 = w(t21, 122, 116) in
  let t23 = w(t22, 123, 114) in
  let t24 = w(t23, 124, 105) in
  let t25 = w(t24, 125, 99) in
  let t26 = w(t25, 126, 116) in
  let t27 = w(t26, 127, 34) in
  let t28 = w(t27, 128, 58) in
  let t29 = w(t28, 129, 116) in
  let t30 = w(t29, 130, 114) in
  let t31 = w(t30, 131, 117) in
  let t32 = w(t31, 132, 101) in
  let t33 = w(t32, 133, 44) in
  let t34 = w(t33, 134, 125) in
  w(t34, 135, 125);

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
  let t12 = w(t11, 112, 46) in
  let t13 = w(t12, 113, 47) in
  let t14 = w(t13, 114, 97) in
  let t15 = w(t14, 115, 7) in
  let t16 = w(t15, 116, 98) in
  let t17 = w(t16, 117, 46) in
  let t18 = w(t17, 118, 106) in
  let t19 = w(t18, 119, 115) in
  let t20 = w(t19, 120, 111) in
  let t21 = w(t20, 121, 110) in
  let t22 = w(t21, 122, 34) in
  w(t22, 123, 125);

fn main(s:ints) -> ints =
  let l0 = load_c0(s) in
  let r0 = run_case(l0, 0, 22, 1) in
  let l1 = load_c1(r0) in
  let r1 = run_case(l1, 1, 34, 1) in
  let l2 = load_c2(r1) in
  let r2 = run_case(l2, 2, 39, 1) in
  let l3 = load_c3(r2) in
  let r3 = run_case(l3, 3, 39, 1) in
  let l4 = load_c4(r3) in
  let r4 = run_case(l4, 4, 39, 1) in
  let l5 = load_c5(r4) in
  let r5 = run_case(l5, 5, 39, 1) in
  let l6 = load_c6(r5) in
  let r6 = run_case(l6, 6, 41, 1) in
  let l7 = load_c7(r6) in
  let r7 = run_case(l7, 7, 39, 1) in
  let l8 = load_c8(r7) in
  let r8 = run_case(l8, 8, 41, 1) in
  let l9 = load_c9(r8) in
  let r9 = run_case(l9, 9, 47, 1) in
  let l10 = load_c10(r9) in
  let r10 = run_case(l10, 10, 50, 1) in
  let l11 = load_c11(r10) in
  let r11 = run_case(l11, 11, 51, 1) in
  let l12 = load_c12(r11) in
  let r12 = run_case(l12, 12, 70, 1) in
  let l13 = load_c13(r12) in
  let r13 = run_case(l13, 13, 64, 1) in
  let l14 = load_c14(r13) in
  let r14 = run_case(l14, 14, 57, 1) in
  let l15 = load_c15(r14) in
  let r15 = run_case(l15, 15, 58, 1) in
  let l16 = load_c16(r15) in
  let r16 = run_case(l16, 16, 56, 1) in
  let l17 = load_c17(r16) in
  let r17 = run_case(l17, 17, 50, 1) in
  let l18 = load_c18(r17) in
  let r18 = run_case(l18, 18, 62, 1) in
  let l19 = load_c19(r18) in
  let r19 = run_case(l19, 19, 75, 1) in
  let l20 = load_c20(r19) in
  let r20 = run_case(l20, 20, 0, 0) in
  let l21 = load_c21(r20) in
  let r21 = run_case(l21, 21, 2, 0) in
  let l22 = load_c22(r21) in
  let r22 = run_case(l22, 22, 2, 0) in
  let l23 = load_c23(r22) in
  let r23 = run_case(l23, 23, 19, 0) in
  let l24 = load_c24(r23) in
  let r24 = run_case(l24, 24, 34, 0) in
  let l25 = load_c25(r24) in
  let r25 = run_case(l25, 25, 43, 0) in
  let l26 = load_c26(r25) in
  let r26 = run_case(l26, 26, 54, 0) in
  let l27 = load_c27(r26) in
  let r27 = run_case(l27, 27, 29, 0) in
  let l28 = load_c28(r27) in
  let r28 = run_case(l28, 28, 22, 0) in
  let l29 = load_c29(r28) in
  let r29 = run_case(l29, 29, 16, 0) in
  let l30 = load_c30(r29) in
  let r30 = run_case(l30, 30, 36, 0) in
  let l31 = load_c31(r30) in
  let r31 = run_case(l31, 31, 35, 0) in
  let l32 = load_c32(r31) in
  let r32 = run_case(l32, 32, 36, 0) in
  let l33 = load_c33(r32) in
  let r33 = run_case(l33, 33, 50, 0) in
  let l34 = load_c34(r33) in
  let r34 = run_case(l34, 34, 37, 0) in
  let l35 = load_c35(r34) in
  let r35 = run_case(l35, 35, 32, 0) in
  let l36 = load_c36(r35) in
  let r36 = run_case(l36, 36, 41, 0) in
  let l37 = load_c37(r36) in
  let r37 = run_case(l37, 37, 35, 0) in
  let l38 = load_c38(r37) in
  let r38 = run_case(l38, 38, 38, 0) in
  let l39 = load_c39(r38) in
  let r39 = run_case(l39, 39, 44, 0) in
  let l40 = load_c40(r39) in
  let r40 = run_case(l40, 40, 37, 0) in
  let l41 = load_c41(r40) in
  let r41 = run_case(l41, 41, 38, 0) in
  let l42 = load_c42(r41) in
  let r42 = run_case(l42, 42, 36, 0) in
  let l43 = load_c43(r42) in
  let r43 = run_case(l43, 43, 24, 0) in
  let sc0 = w(r43, 60, 0) in
  let sc1 = iterate(sum_step, 44, sc0) in
  w(sc1, 61, 44);
