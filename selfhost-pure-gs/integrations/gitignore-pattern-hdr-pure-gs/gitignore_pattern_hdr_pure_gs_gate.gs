// gitignore_pattern_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 .gitignore glob pattern syntax & rule validator.
// Magic: 0x47495431 (1195988017) "GIT1"
// ABI v1: 8192-cell int region
//   s[0..319]     : input ASCII .gitignore bytes
//   s[1024..1047] : parser state scalars
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic)
//   s[7944..7987] : per-check pass flags (1=PASS, 0=FAIL)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = malformed / control or non-ASCII byte / bare CR / trailing unescaped backslash
//   2 = empty or comments-only file (0 rules)
//   3 = bare '!' or bare '/' or '!/'
//   4 = invalid '**' globstar segment ('***' or partial 'a**b', '**a', 'a**')
//   5 = invalid '[...]' char class (unclosed '[', empty '[]', '[!]', '[^]')
//
// Modes (s[1026]):
//   0 = line start
//   1 = comment (#...)
//   2 = pattern normal
//   3 = pattern escape (\X)
//   4 = char class just opened ([)
//   5 = char class negated ([! or [^)
//   6 = char class has >=1 member ([a...)
//   7 = char class escape ([\X inside [...])
//   8 = saw CR (expecting LF)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints =
  let cur = r(s, 1024) in
  cur == 0 ? w(s, 1024, code) : s;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn p1(s:ints, b0:int) -> ints =
  let n = r(s, 1025) in
  w(w(s, n, b0), 1025, n + 1);
fn p2(s:ints, b0:int, b1:int) -> ints = p1(p1(s, b0), b1);
fn p4(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints = p2(p2(s, b0, b1), b2, b3);
fn p8(s:ints, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  p4(p4(s, b0, b1, b2, b3), b4, b5, b6, b7);

fn reset_all(s:ints) -> ints = zero_range(s, 1024, 24);

fn reset_line(s:ints) -> ints =
  let s = w(s, 1026, 0) in
  let s = w(s, 1035, 0) in
  let s = w(s, 1036, 0) in
  let s = w(s, 1037, 0) in
  let s = w(s, 1038, 0) in
  let s = w(s, 1039, 0) in
  let s = w(s, 1040, 0) in
  let s = w(s, 1041, 0) in
  w(s, 1042, 0);

// s[1027]=rules, s[1028]=comments, s[1029]=negations, s[1030]=anchored,
// s[1031]=dir_rules, s[1032]=globstars, s[1033]=charclasses, s[1034]=escapes
// s[1035]=star_run, s[1036]=seg_other, s[1037]=pat_len, s[1038]=pat_neg,
// s[1039]=pat_lead_slash, s[1040]=pat_last_byte, s[1041]=pat_non_slash, s[1042]=pat_has_slash

fn fin_seg_ok(s:ints, sr:int) -> ints =
  let s = sr == 2 ? inc(s, 1032) : s in
  let s = w(s, 1035, 0) in
  w(s, 1036, 0);

fn fin_seg(s:ints) -> ints =
  let sr = r(s, 1035) in
  let so = r(s, 1036) in
  (sr >= 3 || (sr == 2 && so == 1)) ? fail(s, 4) : fin_seg_ok(s, sr);

fn emit_rule(s:ints) -> ints =
  let neg = r(s, 1038) in
  let lead = r(s, 1039) in
  let last = r(s, 1040) in
  let non_sl = r(s, 1041) in
  let s = inc(s, 1027) in
  let s = neg == 1 ? inc(s, 1029) : s in
  let s = lead == 1 ? inc(s, 1030) : s in
  let s = (last == 47 && non_sl == 1) ? inc(s, 1031) : s in
  reset_line(s);

fn fin_pat_check(s:ints) -> ints =
  let plen = r(s, 1037) in
  let neg = r(s, 1038) in
  let non_sl = r(s, 1041) in
  let has_sl = r(s, 1042) in
  (plen == 0 && neg == 1) ? fail(s, 3) :
  (non_sl == 0 && has_sl == 1) ? fail(s, 3) :
  emit_rule(s);

fn fin_pat(s:ints) -> ints =
  let s = fin_seg(s) in
  r(s, 1024) != 0 ? s : fin_pat_check(s);

fn fin_line(s:ints) -> ints =
  let m = r(s, 1026) in
  m == 0 ? s :
  m == 1 ? reset_line(inc(s, 1028)) :
  m == 2 ? fin_pat(s) :
  m == 3 ? fail(s, 1) :
  fail(s, 5);

fn mark_non_star(s:ints) -> ints =
  let sr = r(s, 1035) in
  sr >= 2 ? fail(s, 4) : w(w(s, 1035, 0), 1036, 1);

fn mark_body(s:ints, b:int, is_slash:int) -> ints =
  let plen = r(s, 1037) in
  let s = (plen == 0 && is_slash == 1) ? w(s, 1039, 1) : s in
  let s = w(s, 1037, plen + 1) in
  let s = w(s, 1040, b) in
  is_slash == 1 ? w(s, 1042, 1) : w(s, 1041, 1);

fn enter_cr(s:ints, prev:int) -> ints =
  w(w(s, 1043, prev), 1026, 8);

fn on_start(s:ints, b:int) -> ints =
  b == 10 ? s :
  b == 13 ? enter_cr(s, 0) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  b == 35 ? w(s, 1026, 1) :
  b == 33 ? w(w(s, 1026, 2), 1038, 1) :
  on_pat(w(s, 1026, 2), b);

fn on_comment(s:ints, b:int) -> ints =
  b == 10 ? reset_line(inc(s, 1028)) :
  b == 13 ? enter_cr(s, 1) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  s;

fn on_pat_star(s:ints) -> ints =
  let sr = r(s, 1035) + 1 in
  let so = r(s, 1036) in
  (sr >= 3 || (sr == 2 && so == 1)) ? fail(s, 4) :
  mark_body(w(s, 1035, sr), 42, 0);

fn on_pat_slash(s:ints) -> ints =
  let s = fin_seg(s) in
  r(s, 1024) != 0 ? s : mark_body(s, 47, 1);

fn on_pat_bs(s:ints) -> ints =
  let s = mark_non_star(s) in
  r(s, 1024) != 0 ? s :
  mark_body(w(inc(s, 1034), 1026, 3), 92, 0);

fn on_pat_lb(s:ints) -> ints =
  let s = mark_non_star(s) in
  r(s, 1024) != 0 ? s :
  mark_body(w(s, 1026, 4), 91, 0);

fn on_pat_other(s:ints, b:int) -> ints =
  let s = mark_non_star(s) in
  r(s, 1024) != 0 ? s : mark_body(s, b, 0);

fn on_pat(s:ints, b:int) -> ints =
  b == 10 ? fin_pat(s) :
  b == 13 ? enter_cr(s, 2) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  b == 92 ? on_pat_bs(s) :
  b == 47 ? on_pat_slash(s) :
  b == 42 ? on_pat_star(s) :
  b == 91 ? on_pat_lb(s) :
  on_pat_other(s, b);

fn on_pat_esc(s:ints, b:int) -> ints =
  (b < 32 || b >= 127) ? fail(s, 1) :
  mark_body(w(s, 1026, 2), b, 0);

fn on_cls_open(s:ints, b:int) -> ints =
  (b == 10 || b == 13) ? fail(s, 5) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  b == 92 ? w(inc(s, 1034), 1026, 7) :
  b == 93 ? fail(s, 5) :
  (b == 33 || b == 94) ? w(s, 1026, 5) :
  w(s, 1026, 6);

fn on_cls_neg(s:ints, b:int) -> ints =
  (b == 10 || b == 13) ? fail(s, 5) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  b == 92 ? w(inc(s, 1034), 1026, 7) :
  b == 93 ? fail(s, 5) :
  w(s, 1026, 6);

fn on_cls_mem(s:ints, b:int) -> ints =
  (b == 10 || b == 13) ? fail(s, 5) :
  (b < 32 || b >= 127) ? fail(s, 1) :
  b == 92 ? w(inc(s, 1034), 1026, 7) :
  b == 93 ? mark_body(w(inc(s, 1033), 1026, 2), 93, 0) :
  s;

fn on_cls_esc(s:ints, b:int) -> ints =
  (b < 32 || b >= 127) ? fail(s, 1) :
  w(s, 1026, 6);

fn on_cr(s:ints, b:int) -> ints =
  let prev = r(s, 1043) in
  b == 10 ? fin_line(w(s, 1026, prev)) : fail(s, 1);

fn dispatch(s:ints, m:int, b:int) -> ints =
  m == 0 ? on_start(s, b) :
  m == 1 ? on_comment(s, b) :
  m == 2 ? on_pat(s, b) :
  m == 3 ? on_pat_esc(s, b) :
  m == 4 ? on_cls_open(s, b) :
  m == 5 ? on_cls_neg(s, b) :
  m == 6 ? on_cls_mem(s, b) :
  m == 7 ? on_cls_esc(s, b) :
  on_cr(s, b);

fn step_byte(s:ints, i:int, _u:int) -> ints =
  let in_len = r(s, 1025) in
  let err = r(s, 1024) in
  (i >= in_len || err != 0) ? s : dispatch(s, r(s, 1026), r(s, i));

fn post_parse(s:ints) -> ints =
  let e = r(s, 1024) in
  let s = e != 0 ? s : (r(s, 1026) == 8 ? fail(s, 1) : fin_line(s)) in
  let e2 = r(s, 1024) in
  (e2 == 0 && r(s, 1027) == 0) ? fail(s, 2) : s;

fn run_parse(s:ints) -> ints =
  post_parse(iterate(step_byte, 64, s, 0));

fn mark_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok);

// --- 44 Self-Test Vectors (0..43) ---

fn c00(s:ints) -> ints =
  let t = run_parse(p4(p2(reset_all(s), 42, 46), 108, 111, 103, 10)) in
  mark_chk(t, 0, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);
fn c01(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 98, 117, 105, 108), 100, 47), 10)) in
  mark_chk(t, 1, (r(t, 1024) == 0 && r(t, 1027) == 1 && r(t, 1031) == 1) ? 1 : 0);
fn c02(s:ints) -> ints =
  let t = run_parse(p2(p4(reset_all(s), 47, 114, 111, 111), 116, 10)) in
  mark_chk(t, 2, (r(t, 1024) == 0 && r(t, 1030) == 1) ? 1 : 0);
fn c03(s:ints) -> ints =
  let t = run_parse(p2(p8(reset_all(s), 33, 107, 101, 101, 112, 46, 116, 120), 116, 10)) in
  mark_chk(t, 3, (r(t, 1024) == 0 && r(t, 1029) == 1) ? 1 : 0);
fn c04(s:ints) -> ints =
  let t = run_parse(p2(p4(p8(reset_all(s), 35, 32, 99, 111, 109, 109, 101, 110), 116, 10, 102, 111), 111, 10)) in
  mark_chk(t, 4, (r(t, 1024) == 0 && r(t, 1028) == 1 && r(t, 1027) == 1) ? 1 : 0);
fn c05(s:ints) -> ints =
  let t = run_parse(p2(p4(reset_all(s), 97, 13, 10, 98), 13, 10)) in
  mark_chk(t, 5, (r(t, 1024) == 0 && r(t, 1027) == 2) ? 1 : 0);
fn c06(s:ints) -> ints =
  let t = run_parse(p1(p2(reset_all(s), 102, 111), 111)) in
  mark_chk(t, 6, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);
fn c07(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 10, 10, 102, 111), 111, 10), 10)) in
  mark_chk(t, 7, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);
fn c08(s:ints) -> ints =
  let t = run_parse(p1(p2(reset_all(s), 42, 42), 10)) in
  mark_chk(t, 8, (r(t, 1024) == 0 && r(t, 1032) == 1) ? 1 : 0);
fn c09(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 42, 42, 47, 102), 111, 111), 10)) in
  mark_chk(t, 9, (r(t, 1024) == 0 && r(t, 1032) == 1) ? 1 : 0);
fn c10(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 102, 111, 111, 47), 42, 42), 10)) in
  mark_chk(t, 10, (r(t, 1024) == 0 && r(t, 1032) == 1) ? 1 : 0);
fn c11(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 97, 47, 42, 42), 47, 98), 10)) in
  mark_chk(t, 11, (r(t, 1024) == 0 && r(t, 1032) == 1) ? 1 : 0);
fn c12(s:ints) -> ints =
  let t = run_parse(p2(p8(reset_all(s), 97, 47, 42, 42, 47, 98, 47, 42), 42, 10)) in
  mark_chk(t, 12, (r(t, 1024) == 0 && r(t, 1032) == 2) ? 1 : 0);
fn c13(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 63, 46, 99, 10)) in
  mark_chk(t, 13, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);
fn c14(s:ints) -> ints =
  let t = run_parse(p2(p8(reset_all(s), 91, 97, 45, 122, 93, 46, 116, 109), 112, 10)) in
  mark_chk(t, 14, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);
fn c15(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 91, 33, 48, 45), 57, 93), 10)) in
  mark_chk(t, 15, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);
fn c16(s:ints) -> ints =
  let t = run_parse(p1(p4(reset_all(s), 91, 94, 97, 93), 10)) in
  mark_chk(t, 16, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);
fn c17(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 91, 97, 93, 91), 98, 93), 10)) in
  mark_chk(t, 17, (r(t, 1024) == 0 && r(t, 1033) == 2) ? 1 : 0);
fn c18(s:ints) -> ints =
  let t = run_parse(p2(p4(reset_all(s), 92, 35, 102, 111), 111, 10)) in
  mark_chk(t, 18, (r(t, 1024) == 0 && r(t, 1027) == 1 && r(t, 1028) == 0 && r(t, 1034) == 1) ? 1 : 0);
fn c19(s:ints) -> ints =
  let t = run_parse(p2(p4(reset_all(s), 92, 33, 102, 111), 111, 10)) in
  mark_chk(t, 19, (r(t, 1024) == 0 && r(t, 1027) == 1 && r(t, 1029) == 0 && r(t, 1034) == 1) ? 1 : 0);
fn c20(s:ints) -> ints =
  let t = run_parse(p1(p4(reset_all(s), 97, 92, 32, 98), 10)) in
  mark_chk(t, 20, (r(t, 1024) == 0 && r(t, 1034) == 1) ? 1 : 0);
fn c21(s:ints) -> ints =
  let t = run_parse(p2(p4(reset_all(s), 97, 42, 98, 42), 99, 10)) in
  mark_chk(t, 21, (r(t, 1024) == 0 && r(t, 1032) == 0) ? 1 : 0);
fn c22(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 92, 42, 42, 10)) in
  mark_chk(t, 22, (r(t, 1024) == 0 && r(t, 1034) == 1) ? 1 : 0);
fn c23(s:ints) -> ints =
  let t = run_parse(p1(p4(reset_all(s), 91, 92, 93, 93), 10)) in
  mark_chk(t, 23, (r(t, 1024) == 0 && r(t, 1033) == 1 && r(t, 1034) == 1) ? 1 : 0);
fn c24(s:ints) -> ints =
  let t = run_parse(p8(reset_all(s), 33, 47, 100, 105, 115, 116, 47, 10)) in
  mark_chk(t, 24, (r(t, 1024) == 0 && r(t, 1029) == 1 && r(t, 1030) == 1 && r(t, 1031) == 1) ? 1 : 0);
fn c25(s:ints) -> ints =
  let t = run_parse(reset_all(s)) in
  mark_chk(t, 25, r(t, 1024) == 2 ? 1 : 0);
fn c26(s:ints) -> ints =
  let t = run_parse(p1(p2(p4(reset_all(s), 35, 32, 104, 105), 10, 10), 10)) in
  mark_chk(t, 26, r(t, 1024) == 2 ? 1 : 0);
fn c27(s:ints) -> ints =
  let t = run_parse(p1(p2(reset_all(s), 10, 13), 10)) in
  mark_chk(t, 27, r(t, 1024) == 2 ? 1 : 0);
fn c28(s:ints) -> ints =
  let t = run_parse(p2(reset_all(s), 33, 10)) in
  mark_chk(t, 28, r(t, 1024) == 3 ? 1 : 0);
fn c29(s:ints) -> ints =
  let t = run_parse(p2(reset_all(s), 47, 10)) in
  mark_chk(t, 29, r(t, 1024) == 3 ? 1 : 0);
fn c30(s:ints) -> ints =
  let t = run_parse(p1(p2(reset_all(s), 33, 47), 10)) in
  mark_chk(t, 30, r(t, 1024) == 3 ? 1 : 0);
fn c31(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 42, 42, 42, 10)) in
  mark_chk(t, 31, r(t, 1024) == 4 ? 1 : 0);
fn c32(s:ints) -> ints =
  let t = run_parse(p1(p4(reset_all(s), 97, 42, 42, 98), 10)) in
  mark_chk(t, 32, r(t, 1024) == 4 ? 1 : 0);
fn c33(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 42, 42, 97, 10)) in
  mark_chk(t, 33, r(t, 1024) == 4 ? 1 : 0);
fn c34(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 97, 42, 42, 10)) in
  mark_chk(t, 34, r(t, 1024) == 4 ? 1 : 0);
fn c35(s:ints) -> ints =
  let t = run_parse(p1(p8(reset_all(s), 102, 47, 97, 42, 42, 98, 47, 99), 10)) in
  mark_chk(t, 35, r(t, 1024) == 4 ? 1 : 0);
fn c36(s:ints) -> ints =
  let t = run_parse(p1(p4(reset_all(s), 91, 97, 98, 99), 10)) in
  mark_chk(t, 36, r(t, 1024) == 5 ? 1 : 0);
fn c37(s:ints) -> ints =
  let t = run_parse(p1(p2(reset_all(s), 91, 93), 10)) in
  mark_chk(t, 37, r(t, 1024) == 5 ? 1 : 0);
fn c38(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 91, 33, 93, 10)) in
  mark_chk(t, 38, r(t, 1024) == 5 ? 1 : 0);
fn c39(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 91, 94, 93, 10)) in
  mark_chk(t, 39, r(t, 1024) == 5 ? 1 : 0);
fn c40(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 102, 111, 111, 92)) in
  mark_chk(t, 40, r(t, 1024) == 1 ? 1 : 0);
fn c41(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 97, 1, 98, 10)) in
  mark_chk(t, 41, r(t, 1024) == 1 ? 1 : 0);
fn c42(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 97, 128, 98, 10)) in
  mark_chk(t, 42, r(t, 1024) == 1 ? 1 : 0);
fn c43(s:ints) -> ints =
  let t = run_parse(p4(reset_all(s), 97, 13, 98, 10)) in
  mark_chk(t, 43, r(t, 1024) == 1 ? 1 : 0);

fn run_a(s:ints) -> ints = c10(c09(c08(c07(c06(c05(c04(c03(c02(c01(c00(s)))))))))));
fn run_b(s:ints) -> ints = c21(c20(c19(c18(c17(c16(c15(c14(c13(c12(c11(s)))))))))));
fn run_c(s:ints) -> ints = c32(c31(c30(c29(c28(c27(c26(c25(c24(c23(c22(s)))))))))));
fn run_d(s:ints) -> ints = c43(c42(c41(c40(c39(c38(c37(c36(c35(c34(c33(s)))))))))));

fn sum_step(s:ints, i:int, _u:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s = w(s, 7937, ok == 1 ? (p + 1) : p) in
  w(s, 7939, ok == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  let s = w(s, 7936, ok) in
  let s = w(s, 7938, 44) in
  let s = w(s, 7940, ok) in
  let s = w(s, 7941, ok) in
  let s = w(s, 7942, 1) in
  w(s, 7943, 1195988017);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_d(run_c(run_b(run_a(zero_range(s, 7936, 52))))), 0));
