// gitattributes_attr_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 .gitattributes syntax & attribute rule validator.
// Magic: 0x47415431 (1195463729) "GAT1"
// ABI v1: 8192-cell int region
//   s[0..319]     : input ASCII .gitattributes bytes
//   s[1024..1047] : parser state scalars
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic)
//   s[7944..7987] : per-check pass flags (1=PASS, 0=FAIL)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = malformed / control or non-ASCII byte / bare CR / unclosed or empty quote / bad escape / oversize (>256)
//   2 = empty or comments-only / blank-only file (0 rules & 0 macros)
//   3 = missing attributes after pattern / negative pattern ('!')
//   4 = invalid attribute name
//   5 = invalid attribute value (empty 'k=') or invalid '[attr]' macro
//
// Modes (s[1026]):
//   0 = line start
//   1 = comment (#...)
//   2 = unquoted pattern
//   3 = quoted pattern ("...")
//   4 = quoted pattern escape
//   5 = whitespace before next attr / EOL
//   6 = attr prefix (- or ! seen)
//   7 = attr name body
//   8 = attr '=' seen (expect >=1 value char)
//   9 = attr value body
//  10 = saw CR (expect LF; prev_mode in s[1043])
//  11 = [attr] macro name start
//  12 = [attr] macro name body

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
  w(s, 1043, 0);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_bad(b:int) -> int = (b < 32 || b >= 127) ? 1 : 0;
fn is_attr_start(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_attr_char(b:int) -> int =
  (is_attr_start(b) == 1 || (b >= 48 && b <= 57) || b == 45 || b == 46) ? 1 : 0;

fn macro_expect(pos:int) -> int =
  pos == 0 ? 91 :
  pos == 1 ? 97 :
  pos == 2 ? 116 :
  pos == 3 ? 116 :
  pos == 4 ? 114 :
  pos == 5 ? 93 : -1;

fn count_attr(s:ints) -> ints =
  let k = r(s, 1039) in
  let s = inc(s, 1035) in
  k == 0 ? inc(s, 1030) :
  k == 1 ? inc(s, 1031) :
  k == 2 ? inc(s, 1032) :
  inc(s, 1033);

fn emit_line_ok(s:ints) -> ints =
  let is_m = r(s, 1036) in
  let s = is_m == 1 ? inc(s, 1029) : inc(s, 1027) in
  reset_line(s);

fn fin_rule(s:ints) -> ints =
  let na = r(s, 1035) in
  na == 0 ? fail(s, 3) : emit_line_ok(s);

fn fin_attr_and_line(s:ints) -> ints =
  fin_rule(count_attr(s));

fn fin_line(s:ints) -> ints =
  let m = r(s, 1026) in
  m == 0 ? s :
  m == 1 ? reset_line(inc(s, 1028)) :
  m == 2 ? fail(s, 3) :
  m == 3 ? fail(s, 1) :
  m == 4 ? fail(s, 1) :
  m == 5 ? fin_rule(s) :
  m == 6 ? fail(s, 4) :
  m == 7 ? fin_attr_and_line(s) :
  m == 8 ? fail(s, 5) :
  m == 9 ? fin_attr_and_line(s) :
  m == 11 ? fail(s, 5) :
  m == 12 ? fail(s, 3) :
  fail(s, 1);

fn enter_cr(s:ints, prev:int) -> ints =
  w(w(s, 1043, prev), 1026, 10);

fn start_pat_byte(s:ints, b:int) -> ints =
  let s = w(s, 1026, 2) in
  let s = w(s, 1037, 1) in
  w(s, 1038, b == 91 ? 1 : -1);

fn on_start(s:ints, b:int) -> ints =
  b == 10 ? s :
  b == 13 ? enter_cr(s, 0) :
  is_ws(b) == 1 ? s :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 35 ? w(s, 1026, 1) :
  b == 33 ? fail(s, 3) :
  b == 34 ? w(inc(s, 1034), 1026, 3) :
  start_pat_byte(s, b);

fn on_comment(s:ints, b:int) -> ints =
  b == 10 ? reset_line(inc(s, 1028)) :
  b == 13 ? enter_cr(s, 1) :
  is_bad(b) == 1 ? fail(s, 1) :
  s;

fn on_pat_advance(s:ints, b:int) -> ints =
  let mp = r(s, 1038) in
  let s = inc(s, 1037) in
  (mp >= 0 && b == macro_expect(mp)) ?
    (mp == 5 ? w(w(s, 1036, 1), 1026, 11) : w(s, 1038, mp + 1)) :
    w(s, 1038, -1);

fn on_pat(s:ints, b:int) -> ints =
  b == 10 ? fail(s, 3) :
  b == 13 ? enter_cr(s, 2) :
  is_ws(b) == 1 ? w(s, 1026, 5) :
  is_bad(b) == 1 ? fail(s, 1) :
  on_pat_advance(s, b);

fn on_qpat_close(s:ints) -> ints =
  r(s, 1037) == 0 ? fail(s, 1) : w(s, 1026, 5);

fn on_qpat(s:ints, b:int) -> ints =
  (b == 10 || b == 13) ? fail(s, 1) :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 92 ? w(s, 1026, 4) :
  b == 34 ? on_qpat_close(s) :
  inc(s, 1037);

fn on_qpat_esc(s:ints, b:int) -> ints =
  (b == 34 || b == 92) ? w(inc(s, 1037), 1026, 3) : fail(s, 1);

fn on_attr_first(s:ints, b:int) -> ints =
  b == 45 ? w(w(s, 1039, 1), 1026, 6) :
  b == 33 ? w(w(s, 1039, 2), 1026, 6) :
  is_attr_start(b) == 1 ? w(w(s, 1039, 0), 1026, 7) :
  fail(s, 4);

fn on_ws(s:ints, b:int) -> ints =
  b == 10 ? fin_rule(s) :
  b == 13 ? enter_cr(s, 5) :
  is_ws(b) == 1 ? s :
  is_bad(b) == 1 ? fail(s, 1) :
  on_attr_first(s, b);

fn on_attr_pfx(s:ints, b:int) -> ints =
  is_attr_start(b) == 1 ? w(s, 1026, 7) : fail(s, 4);

fn on_attr_name(s:ints, b:int) -> ints =
  b == 10 ? fin_attr_and_line(s) :
  b == 13 ? enter_cr(s, 7) :
  is_ws(b) == 1 ? w(count_attr(s), 1026, 5) :
  is_bad(b) == 1 ? fail(s, 1) :
  b == 61 ? (r(s, 1039) == 0 ? w(w(s, 1039, 3), 1026, 8) : fail(s, 5)) :
  is_attr_char(b) == 1 ? s :
  fail(s, 4);

fn on_attr_eq(s:ints, b:int) -> ints =
  (b == 10 || b == 13 || is_ws(b) == 1) ? fail(s, 5) :
  is_bad(b) == 1 ? fail(s, 1) :
  w(s, 1026, 9);

fn on_attr_val(s:ints, b:int) -> ints =
  b == 10 ? fin_attr_and_line(s) :
  b == 13 ? enter_cr(s, 9) :
  is_ws(b) == 1 ? w(count_attr(s), 1026, 5) :
  is_bad(b) == 1 ? fail(s, 1) :
  s;

fn on_macro_start(s:ints, b:int) -> ints =
  is_attr_start(b) == 1 ? w(s, 1026, 12) : fail(s, 5);

fn on_macro_body(s:ints, b:int) -> ints =
  b == 10 ? fail(s, 3) :
  b == 13 ? enter_cr(s, 12) :
  is_ws(b) == 1 ? w(s, 1026, 5) :
  is_attr_char(b) == 1 ? s :
  fail(s, 5);

fn on_cr(s:ints, b:int) -> ints =
  let prev = r(s, 1043) in
  b == 10 ? fin_line(w(s, 1026, prev)) : fail(s, 1);

fn dispatch_b(s:ints, m:int, b:int) -> ints =
  m == 7 ? on_attr_name(s, b) :
  m == 8 ? on_attr_eq(s, b) :
  m == 9 ? on_attr_val(s, b) :
  m == 10 ? on_cr(s, b) :
  m == 11 ? on_macro_start(s, b) :
  on_macro_body(s, b);

fn dispatch(s:ints, m:int, b:int) -> ints =
  m == 0 ? on_start(s, b) :
  m == 1 ? on_comment(s, b) :
  m == 2 ? on_pat(s, b) :
  m == 3 ? on_qpat(s, b) :
  m == 4 ? on_qpat_esc(s, b) :
  m == 5 ? on_ws(s, b) :
  m == 6 ? on_attr_pfx(s, b) :
  dispatch_b(s, m, b);

fn step_byte(s:ints, i:int, _u:int) -> ints =
  let in_len = r(s, 1025) in
  let err = r(s, 1024) in
  (i >= in_len || err != 0) ? s : dispatch(s, r(s, 1026), r(s, i));

fn post_parse(s:ints) -> ints =
  let e = r(s, 1024) in
  let s = e != 0 ? s : (r(s, 1026) == 10 ? fail(s, 1) : fin_line(s)) in
  let e2 = r(s, 1024) in
  let total = r(s, 1027) + r(s, 1029) in
  (e2 == 0 && total == 0) ? fail(s, 2) : s;

fn run_parse(s:ints) -> ints =
  let n = r(s, 1025) in
  n > 256 ? fail(s, 1) : post_parse(iterate(step_byte, 64, s, 0));

fn mark_chk(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + idx, ok);

// --- 44 Self-Test Vectors (0..43) ---

fn c00(s:ints) -> ints =
  // "* text\n"
  let t = run_parse(p1(p2(p4(reset_all(s), 42, 32, 116, 101), 120, 116), 10)) in
  mark_chk(t, 0, (r(t, 1024) == 0 && r(t, 1027) == 1 && r(t, 1030) == 1) ? 1 : 0);

fn c01(s:ints) -> ints =
  // "*.c -text\n"
  let t = run_parse(p2(p8(reset_all(s), 42, 46, 99, 32, 45, 116, 101, 120), 116, 10)) in
  mark_chk(t, 1, (r(t, 1024) == 0 && r(t, 1031) == 1) ? 1 : 0);

fn c02(s:ints) -> ints =
  // "*.md !diff\n"
  let t = run_parse(p1(p2(p8(reset_all(s), 42, 46, 109, 100, 32, 33, 100, 105), 102, 102), 10)) in
  mark_chk(t, 2, (r(t, 1024) == 0 && r(t, 1032) == 1) ? 1 : 0);

fn c03(s:ints) -> ints =
  // "*.sh eol=lf\n"
  let t = run_parse(p4(p8(reset_all(s), 42, 46, 115, 104, 32, 101, 111, 108), 61, 108, 102, 10)) in
  mark_chk(t, 3, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c04(s:ints) -> ints =
  // "*.bat eol=crlf\n"
  let t = run_parse(p1(p2(p4(p8(reset_all(s), 42, 46, 98, 97, 116, 32, 101, 111), 108, 61, 99, 114), 108, 102), 10)) in
  mark_chk(t, 4, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c05(s:ints) -> ints =
  // "*.png binary\n"
  let t = run_parse(p1(p4(p8(reset_all(s), 42, 46, 112, 110, 103, 32, 98, 105), 110, 97, 114, 121), 10)) in
  mark_chk(t, 5, (r(t, 1024) == 0 && r(t, 1030) == 1) ? 1 : 0);

fn c06(s:ints) -> ints =
  // "# cmt\n* text\n"
  let t = run_parse(p1(p4(p8(reset_all(s), 35, 32, 99, 109, 116, 10, 42, 32), 116, 101, 120, 116), 10)) in
  mark_chk(t, 6, (r(t, 1024) == 0 && r(t, 1028) == 1 && r(t, 1027) == 1) ? 1 : 0);

fn c07(s:ints) -> ints =
  // "\n\n* text\n\n"
  let t = run_parse(p2(p8(reset_all(s), 10, 10, 42, 32, 116, 101, 120, 116), 10, 10)) in
  mark_chk(t, 7, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);

fn c08(s:ints) -> ints =
  // "* text\r\n" (CRLF)
  let t = run_parse(p2(p8(reset_all(s), 42, 32, 116, 101, 120, 116, 13, 10), 10, 10)) in
  mark_chk(t, 8, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);

fn c09(s:ints) -> ints =
  // "* text" (no trailing LF)
  let t = run_parse(p2(p4(reset_all(s), 42, 32, 116, 101), 120, 116)) in
  mark_chk(t, 9, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);

fn c10(s:ints) -> ints =
  // "\"a b\" text\n" (quoted pattern with space)
  let t = run_parse(p1(p2(p8(reset_all(s), 34, 97, 32, 98, 34, 32, 116, 101), 120, 116), 10)) in
  mark_chk(t, 10, (r(t, 1024) == 0 && r(t, 1034) == 1) ? 1 : 0);

fn c11(s:ints) -> ints =
  // "\"a\\\"b\" diff\n" (quoted pattern with escaped quote)
  let t = run_parse(p1(p4(p8(reset_all(s), 34, 97, 92, 34, 98, 34, 32, 100), 105, 102, 102, 10), 10)) in
  mark_chk(t, 11, (r(t, 1024) == 0 && r(t, 1034) == 1) ? 1 : 0);

fn c12(s:ints) -> ints =
  // "\"a\\\\b\" diff\n" (quoted pattern with escaped backslash)
  let t = run_parse(p4(p8(reset_all(s), 34, 97, 92, 92, 98, 34, 32, 100), 105, 102, 102, 10)) in
  mark_chk(t, 12, (r(t, 1024) == 0 && r(t, 1034) == 1) ? 1 : 0);

fn c13(s:ints) -> ints =
  // "* text eol=lf -diff\n" (multi-attr mixed)
  let t = run_parse(p4(p8(p8(reset_all(s), 42, 32, 116, 101, 120, 116, 32, 101), 111, 108, 61, 108, 102, 32, 45, 100), 105, 102, 102, 10)) in
  mark_chk(t, 13, (r(t, 1024) == 0 && r(t, 1030) == 1 && r(t, 1033) == 1 && r(t, 1031) == 1) ? 1 : 0);

fn c14(s:ints) -> ints =
  // "* linguist-vendored\n" (hyphenated attr)
  let t = run_parse(p4(p8(p8(reset_all(s), 42, 32, 108, 105, 110, 103, 117, 105), 115, 116, 45, 118, 101, 110, 100, 111), 114, 101, 100, 10)) in
  mark_chk(t, 14, (r(t, 1024) == 0 && r(t, 1030) == 1) ? 1 : 0);

fn c15(s:ints) -> ints =
  // "* linguist-generated=true\n"
  let t = run_parse(p2(p8(p8(p8(reset_all(s), 42, 32, 108, 105, 110, 103, 117, 105), 115, 116, 45, 103, 101, 110, 101, 114), 97, 116, 101, 100, 61, 116, 114, 117), 101, 10)) in
  mark_chk(t, 15, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c16(s:ints) -> ints =
  // "[attr]bin -diff\n" (macro definition)
  let t = run_parse(p8(p8(reset_all(s), 91, 97, 116, 116, 114, 93, 98, 105), 110, 32, 45, 100, 105, 102, 102, 10)) in
  mark_chk(t, 16, (r(t, 1024) == 0 && r(t, 1029) == 1 && r(t, 1031) == 1) ? 1 : 0);

fn c17(s:ints) -> ints =
  // "[attr]m1 a -b !c\n" (macro multi-attr)
  let t = run_parse(p1(p8(p8(reset_all(s), 91, 97, 116, 116, 114, 93, 109, 49), 32, 97, 32, 45, 98, 32, 33, 99), 10)) in
  mark_chk(t, 17, (r(t, 1024) == 0 && r(t, 1029) == 1 && r(t, 1030) == 1 && r(t, 1031) == 1 && r(t, 1032) == 1) ? 1 : 0);

fn c18(s:ints) -> ints =
  // "a\tb\tc" -> "a\ttext\n" (tab separator)
  let t = run_parse(p1(p2(p4(reset_all(s), 97, 9, 116, 101), 120, 116), 10)) in
  mark_chk(t, 18, (r(t, 1024) == 0 && r(t, 1030) == 1) ? 1 : 0);

fn c19(s:ints) -> ints =
  // "  * text\n" (leading spaces)
  let t = run_parse(p1(p8(reset_all(s), 32, 32, 42, 32, 116, 101, 120, 116), 10)) in
  mark_chk(t, 19, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);

fn c20(s:ints) -> ints =
  // "* text   \n" (trailing spaces)
  let t = run_parse(p2(p8(reset_all(s), 42, 32, 116, 101, 120, 116, 32, 32), 32, 10)) in
  mark_chk(t, 20, (r(t, 1024) == 0 && r(t, 1027) == 1) ? 1 : 0);

fn c21(s:ints) -> ints =
  // "*.txt text\n*.bin -text\n" (2 rules)
  let t = run_parse(p1(p2(p4(p8(p8(reset_all(s), 42, 46, 116, 120, 116, 32, 116, 101), 120, 116, 10, 42, 46, 98, 105, 110), 32, 45, 116, 101), 120, 116), 10)) in
  mark_chk(t, 21, (r(t, 1024) == 0 && r(t, 1027) == 2) ? 1 : 0);

fn c22(s:ints) -> ints =
  // "* _my.attr=v1\n" (underscore & dot in attr name)
  let t = run_parse(p2(p4(p8(reset_all(s), 42, 32, 95, 109, 121, 46, 97, 116), 116, 114, 61, 118), 49, 10)) in
  mark_chk(t, 22, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c23(s:ints) -> ints =
  // "* filter=lfs\n"
  let t = run_parse(p1(p4(p8(reset_all(s), 42, 32, 102, 105, 108, 116, 101, 114), 61, 108, 102, 115), 10)) in
  mark_chk(t, 23, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c24(s:ints) -> ints =
  // "* diff=python\n"
  let t = run_parse(p2(p4(p8(reset_all(s), 42, 32, 100, 105, 102, 102, 61, 112), 121, 116, 104, 111), 110, 10)) in
  mark_chk(t, 24, (r(t, 1024) == 0 && r(t, 1033) == 1) ? 1 : 0);

fn c25(s:ints) -> ints =
  // "" -> empty file (err 2)
  let t = run_parse(reset_all(s)) in
  mark_chk(t, 25, r(t, 1024) == 2 ? 1 : 0);

fn c26(s:ints) -> ints =
  // "# only comment\n" -> err 2
  let t = run_parse(p1(p2(p4(reset_all(s), 35, 32, 104, 105), 10, 10), 10)) in
  mark_chk(t, 26, r(t, 1024) == 2 ? 1 : 0);

fn c27(s:ints) -> ints =
  // "\n\r\n" -> blank lines only (err 2)
  let t = run_parse(p1(p2(reset_all(s), 10, 13), 10)) in
  mark_chk(t, 27, r(t, 1024) == 2 ? 1 : 0);

fn c28(s:ints) -> ints =
  // "*.txt\n" -> missing attrs (err 3)
  let t = run_parse(p2(p4(reset_all(s), 42, 46, 116, 120), 116, 10)) in
  mark_chk(t, 28, r(t, 1024) == 3 ? 1 : 0);

fn c29(s:ints) -> ints =
  // "*.txt   \n" -> missing attrs after ws (err 3)
  let t = run_parse(p1(p8(reset_all(s), 42, 46, 116, 120, 116, 32, 32, 32), 10)) in
  mark_chk(t, 29, r(t, 1024) == 3 ? 1 : 0);

fn c30(s:ints) -> ints =
  // "!foo text\n" -> negative pattern forbidden (err 3)
  let t = run_parse(p2(p8(reset_all(s), 33, 102, 111, 111, 32, 116, 101, 120), 116, 10)) in
  mark_chk(t, 30, r(t, 1024) == 3 ? 1 : 0);

fn c31(s:ints) -> ints =
  // "* -\n" -> bare '-' attr (err 4)
  let t = run_parse(p4(reset_all(s), 42, 32, 45, 10)) in
  mark_chk(t, 31, r(t, 1024) == 4 ? 1 : 0);

fn c32(s:ints) -> ints =
  // "* !\n" -> bare '!' attr (err 4)
  let t = run_parse(p4(reset_all(s), 42, 32, 33, 10)) in
  mark_chk(t, 32, r(t, 1024) == 4 ? 1 : 0);

fn c33(s:ints) -> ints =
  // "* =v\n" -> attr starting with '=' (err 4)
  let t = run_parse(p1(p4(reset_all(s), 42, 32, 61, 118), 10)) in
  mark_chk(t, 33, r(t, 1024) == 4 ? 1 : 0);

fn c34(s:ints) -> ints =
  // "* 123\n" -> attr starting with digit (err 4)
  let t = run_parse(p2(p4(reset_all(s), 42, 32, 49, 50), 51, 10)) in
  mark_chk(t, 34, r(t, 1024) == 4 ? 1 : 0);

fn c35(s:ints) -> ints =
  // "* a$b\n" -> illegal char '$' in attr name (err 4)
  let t = run_parse(p2(p4(reset_all(s), 42, 32, 97, 36), 98, 10)) in
  mark_chk(t, 35, r(t, 1024) == 4 ? 1 : 0);

fn c36(s:ints) -> ints =
  // "* eol=\n" -> empty attr value (err 5)
  let t = run_parse(p1(p2(p4(reset_all(s), 42, 32, 101, 111), 108, 61), 10)) in
  mark_chk(t, 36, r(t, 1024) == 5 ? 1 : 0);

fn c37(s:ints) -> ints =
  // "* -eol=lf\n" -> unset with value (err 5)
  let t = run_parse(p2(p8(reset_all(s), 42, 32, 45, 101, 111, 108, 61, 108), 102, 10)) in
  mark_chk(t, 37, r(t, 1024) == 5 ? 1 : 0);

fn c38(s:ints) -> ints =
  // "[attr] text\n" -> missing macro name (err 5)
  let t = run_parse(p4(p8(reset_all(s), 91, 97, 116, 116, 114, 93, 32, 116), 101, 120, 116, 10)) in
  mark_chk(t, 38, r(t, 1024) == 5 ? 1 : 0);

fn c39(s:ints) -> ints =
  // "[attr]m\n" -> macro missing attrs (err 3)
  let t = run_parse(p8(reset_all(s), 91, 97, 116, 116, 114, 93, 109, 10)) in
  mark_chk(t, 39, r(t, 1024) == 3 ? 1 : 0);

fn c40(s:ints) -> ints =
  // "\"unclosed text\n" -> unclosed quote (err 1)
  let t = run_parse(p1(p4(reset_all(s), 34, 97, 98, 99), 10)) in
  mark_chk(t, 40, r(t, 1024) == 1 ? 1 : 0);

fn c41(s:ints) -> ints =
  // "\"\" text\n" -> empty quoted pattern (err 1)
  let t = run_parse(p8(reset_all(s), 34, 34, 32, 116, 101, 120, 116, 10)) in
  mark_chk(t, 41, r(t, 1024) == 1 ? 1 : 0);

fn c42(s:ints) -> ints =
  // "* text\x01\n" -> control byte (err 1)
  let t = run_parse(p8(reset_all(s), 42, 32, 116, 101, 120, 116, 1, 10)) in
  mark_chk(t, 42, r(t, 1024) == 1 ? 1 : 0);

fn c43(s:ints) -> ints =
  // oversized input length (>256) -> err 1
  let s = w(reset_all(s), 1025, 257) in
  let t = run_parse(s) in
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
  w(s, 7943, 1195463729);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_d(run_c(run_b(run_a(zero_range(s, 7936, 52))))), 0));
