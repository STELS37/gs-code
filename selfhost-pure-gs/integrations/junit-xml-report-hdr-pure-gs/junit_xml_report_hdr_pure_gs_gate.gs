// JUnit XML Report Header Security & Consistency Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..319]     : input JUnit XML ASCII/UTF-8 bytes
//   s[1024..1063] : parser state & counters
//   s[1100..1163] : current token scratch buffer (max 64 bytes)
//   s[1200..1215] : open tag ID stack (depth 1..16)
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4A554E31)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = malformed XML (empty, unbalanced/mismatched tags, unclosed quote/PI, bad root, trailing data, control byte)
//   2 = forbidden XXE / DTD (<!ENTITY or <!DOCTYPE)
//   3 = invalid count attribute (negative, non-digit, or overflow > 1000000)
//   4 = count inconsistency (failures + errors + skipped > tests, or tests != counted <testcase> elements)
//   5 = missing or empty required "name" attribute on <testcase>

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_name_char(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 58 || c == 46) ? 1 : 0;

// ---------------------------------------------------------------------------
// Token matchers against s[1100..]
// ---------------------------------------------------------------------------
fn eq_testsuite(s:ints, n:int) -> int =
  (n == 9 && r(s,1100)==116 && r(s,1101)==101 && r(s,1102)==115 &&
   r(s,1103)==116 && r(s,1104)==115 && r(s,1105)==117 &&
   r(s,1106)==105 && r(s,1107)==116 && r(s,1108)==101) ? 1 : 0;

fn eq_testsuites(s:ints, n:int) -> int =
  (n == 10 && r(s,1100)==116 && r(s,1101)==101 && r(s,1102)==115 &&
   r(s,1103)==116 && r(s,1104)==115 && r(s,1105)==117 &&
   r(s,1106)==105 && r(s,1107)==116 && r(s,1108)==101 && r(s,1109)==115) ? 1 : 0;

fn eq_testcase(s:ints, n:int) -> int =
  (n == 8 && r(s,1100)==116 && r(s,1101)==101 && r(s,1102)==115 &&
   r(s,1103)==116 && r(s,1104)==99 && r(s,1105)==97 &&
   r(s,1106)==115 && r(s,1107)==101) ? 1 : 0;

fn eq_failure(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==102 && r(s,1101)==97 && r(s,1102)==105 &&
   r(s,1103)==108 && r(s,1104)==117 && r(s,1105)==114 && r(s,1106)==101) ? 1 : 0;

fn eq_error(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==101 && r(s,1101)==114 && r(s,1102)==114 &&
   r(s,1103)==111 && r(s,1104)==114) ? 1 : 0;

fn eq_skipped(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==115 && r(s,1101)==107 && r(s,1102)==105 &&
   r(s,1103)==112 && r(s,1104)==112 && r(s,1105)==101 && r(s,1106)==100) ? 1 : 0;

fn eq_tests(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==116 && r(s,1101)==101 && r(s,1102)==115 &&
   r(s,1103)==116 && r(s,1104)==115) ? 1 : 0;

fn eq_failures(s:ints, n:int) -> int =
  (n == 8 && r(s,1100)==102 && r(s,1101)==97 && r(s,1102)==105 &&
   r(s,1103)==108 && r(s,1104)==117 && r(s,1105)==114 &&
   r(s,1106)==101 && r(s,1107)==115) ? 1 : 0;

fn eq_errors(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==101 && r(s,1101)==114 && r(s,1102)==114 &&
   r(s,1103)==111 && r(s,1104)==114 && r(s,1105)==115) ? 1 : 0;

fn eq_name(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==110 && r(s,1101)==97 && r(s,1102)==109 && r(s,1103)==101) ? 1 : 0;

fn eq_classname(s:ints, n:int) -> int =
  (n == 9 && r(s,1100)==99 && r(s,1101)==108 && r(s,1102)==97 &&
   r(s,1103)==115 && r(s,1104)==115 && r(s,1105)==110 &&
   r(s,1106)==97 && r(s,1107)==109 && r(s,1108)==101) ? 1 : 0;

fn classify_tag(s:ints) -> int =
  let n = r(s, 1030) in
  r(s, 1031) == 1 ? 7 :
  eq_testsuites(s, n) == 1 ? 1 :
  eq_testsuite(s, n) == 1 ? 2 :
  eq_testcase(s, n) == 1 ? 3 :
  eq_failure(s, n) == 1 ? 4 :
  eq_error(s, n) == 1 ? 5 :
  eq_skipped(s, n) == 1 ? 6 : 7;

fn classify_attr(s:ints) -> int =
  let n = r(s, 1030) in
  r(s, 1031) == 1 ? 0 :
  eq_tests(s, n) == 1 ? 1 :
  eq_failures(s, n) == 1 ? 2 :
  eq_errors(s, n) == 1 ? 3 :
  eq_skipped(s, n) == 1 ? 4 :
  eq_name(s, n) == 1 ? 5 :
  eq_classname(s, n) == 1 ? 6 : 0;

fn buf_reset(s:ints) -> ints = w(w(s, 1030, 0), 1031, 0);

fn buf_push(s:ints, c:int) -> ints =
  let n = r(s, 1030) in
  n < 64 ? w(w(s, 1100 + n, c), 1030, n + 1) : w(s, 1031, 1);

// ---------------------------------------------------------------------------
// Tag open/close & count consistency checks
// ---------------------------------------------------------------------------
fn check_ts_close(s:ints) -> ints =
  let has_t = r(s, 1035) in
  let t = r(s, 1036) in
  let f = r(s, 1037) in
  let e = r(s, 1038) in
  let sk = r(s, 1039) in
  let tc = r(s, 1040) in
  let sum_bad = f + e + sk in
  (has_t == 1 && (sum_bad > t || t != tc)) ? fail(s, 4) :
  (has_t == 0 && (f + e + sk > tc)) ? fail(s, 4) : s;

fn check_ts_attrs_only(s:ints) -> ints =
  let has_t = r(s, 1035) in
  let t = r(s, 1036) in
  let f = r(s, 1037) in
  let e = r(s, 1038) in
  let sk = r(s, 1039) in
  (has_t == 1 && f + e + sk > t) ? fail(s, 4) : s;

fn reset_ts_state(s:ints) -> ints =
  let s = w(s, 1035, 0) in
  let s = w(s, 1036, 0) in
  let s = w(s, 1037, 0) in
  let s = w(s, 1038, 0) in
  let s = w(s, 1039, 0) in
  let s = w(s, 1040, 0) in
  let s = w(s, 1052, 1) in
  s;

fn inc_tc_in_ts(s:ints, tid:int) -> ints =
  let in_ts = r(s, 1052) in
  let tc0 = r(s, 1040) in
  (tid == 3 && in_ts == 1) ? w(s, 1040, tc0 + 1) : s;

fn inc_total_tc(s:ints, tid:int) -> ints =
  let t0 = r(s, 1054) in
  tid == 3 ? w(s, 1054, t0 + 1) : s;

fn open_tag_enter(s:ints, tid:int, self_close:int) -> ints =
  let d = r(s, 1027) in
  let root_done = r(s, 1029) in
  let root_seen = r(s, 1028) in
  root_done == 1 ? fail(s, 1) :
  (d == 0 && tid != 1 && tid != 2) ? fail(s, 1) :
  let s1 = (d == 0 && root_seen == 0) ? w(s, 1028, 1) : s in
  let s2 = (tid == 3 && r(s1, 1044) == 0) ? fail(s1, 5) : s1 in
  let s3 = tid == 2 ? check_ts_attrs_only(s2) : s2 in
  let s4 = inc_tc_in_ts(s3, tid) in
  let s5 = inc_total_tc(s4, tid) in
  self_close == 1 ? (
    let s6 = tid == 2 ? check_ts_close(s5) : s5 in
    let s7 = tid == 2 ? w(s6, 1052, 0) : s6 in
    let s8 = d == 0 ? w(s7, 1029, 1) : s7 in
    w(s8, 1026, 0)
  ) : (
    let nd = d + 1 in
    nd > 16 ? fail(s5, 1) :
    let s6 = w(s5, 1199 + nd, tid) in
    let s7 = w(s6, 1027, nd) in
    w(s7, 1026, 0)
  );

fn close_tag_finish(s:ints) -> ints =
  let tid = classify_tag(s) in
  let d = r(s, 1027) in
  d == 0 ? fail(s, 1) :
  let top = r(s, 1199 + d) in
  top != tid ? fail(s, 1) :
  let s1 = tid == 2 ? check_ts_close(s) : s in
  let s2 = tid == 2 ? w(s1, 1052, 0) : s1 in
  let s3 = tid == 3 ? w(s2, 1053, 0) : s2 in
  let nd = d - 1 in
  let s4 = w(s3, 1027, nd) in
  let s5 = nd == 0 ? w(s4, 1029, 1) : s4 in
  w(s5, 1026, 0);

fn on_open_tag_name_done(s:ints) -> ints =
  let tid = classify_tag(s) in
  let s1 = w(s, 1033, tid) in
  let s2 = tid == 2 ? reset_ts_state(s1) : s1 in
  let s3 = tid == 3 ? w(w(s2, 1044, 0), 1053, 1) : s2 in
  w(s3, 1026, 4);

fn finish_attr_val(s:ints) -> ints =
  let tid = r(s, 1033) in
  let aid = r(s, 1034) in
  let vlen = r(s, 1046) in
  let vnum = r(s, 1047) in
  let bad = r(s, 1048) in
  let is_cnt = (aid == 1 || aid == 2 || aid == 3 || aid == 4) ? 1 : 0 in
  let s1 = (tid == 2 && is_cnt == 1) ? (
    (vlen == 0 || bad == 1) ? fail(s, 3) :
    aid == 1 ? w(w(s, 1035, 1), 1036, vnum) :
    aid == 2 ? w(s, 1037, vnum) :
    aid == 3 ? w(s, 1038, vnum) :
    w(s, 1039, vnum)
  ) : s in
  let s2 = (tid == 1 && is_cnt == 1 && (vlen == 0 || bad == 1)) ? fail(s1, 3) : s1 in
  let s3 = (tid == 3 && aid == 5) ? (
    vlen > 0 ? w(s2, 1044, 1) : fail(s2, 5)
  ) : s2 in
  w(s3, 1026, 4);

// ---------------------------------------------------------------------------
// State machine step handlers
// ---------------------------------------------------------------------------
fn step_text(s:ints, c:int) -> ints =
  (c < 32 && is_ws(c) == 0) ? fail(s, 1) :
  c == 60 ? w(s, 1026, 1) :
  s;

fn step_tag_start(s:ints, c:int) -> ints =
  c == 63 ? w(w(s, 1026, 9), 1045, 0) :
  c == 33 ? w(w(s, 1026, 10), 1050, 0) :
  c == 47 ? w(buf_reset(s), 1026, 3) :
  is_name_char(c) == 1 ? w(buf_push(buf_reset(s), c), 1026, 2) :
  fail(s, 1);

fn step_tag_name(s:ints, c:int) -> ints =
  is_name_char(c) == 1 ? buf_push(s, c) :
  is_ws(c) == 1 ? on_open_tag_name_done(s) :
  c == 62 ? open_tag_enter(on_open_tag_name_done(s), classify_tag(s), 0) :
  c == 47 ? w(on_open_tag_name_done(s), 1026, 11) :
  fail(s, 1);

fn step_close_tag(s:ints, c:int) -> ints =
  is_name_char(c) == 1 ? buf_push(s, c) :
  is_ws(c) == 1 ? s :
  c == 62 ? close_tag_finish(s) :
  fail(s, 1);

fn step_attrs(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 62 ? open_tag_enter(s, r(s, 1033), 0) :
  c == 47 ? w(s, 1026, 11) :
  is_name_char(c) == 1 ? w(buf_push(buf_reset(s), c), 1026, 5) :
  fail(s, 1);

fn step_attr_name(s:ints, c:int) -> ints =
  is_name_char(c) == 1 ? buf_push(s, c) :
  c == 61 ? w(w(s, 1034, classify_attr(s)), 1026, 7) :
  is_ws(c) == 1 ? w(w(s, 1034, classify_attr(s)), 1026, 6) :
  fail(s, 1);

fn step_expect_eq(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 61 ? w(s, 1026, 7) :
  fail(s, 1);

fn step_expect_quote(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 34 || c == 39) ?
    w(w(w(w(w(s, 1032, c), 1046, 0), 1047, 0), 1048, 0), 1026, 8) :
  fail(s, 1);

fn step_attr_val(s:ints, c:int) -> ints =
  (c < 32 && is_ws(c) == 0) ? fail(s, 1) :
  c == r(s, 1032) ? finish_attr_val(s) :
  let vlen = r(s, 1046) in
  let vnum = r(s, 1047) in
  let s1 = w(s, 1046, vlen + 1) in
  is_digit(c) == 1 ? (
    let nn = vnum * 10 + (c - 48) in
    (vnum > 100000 || nn > 1000000) ? w(s1, 1048, 1) : w(s1, 1047, nn)
  ) : w(s1, 1048, 1);

fn step_pi(s:ints, c:int) -> ints =
  (c < 32 && is_ws(c) == 0) ? fail(s, 1) :
  r(s, 1045) == 1 ? (c == 62 ? w(s, 1026, 0) : w(s, 1045, c == 63 ? 1 : 0)) :
  c == 63 ? w(s, 1045, 1) : s;

fn step_bang(s:ints, c:int) -> ints =
  let bp = r(s, 1050) in
  (bp == 0 && (c == 68 || c == 69 || c == 100 || c == 101)) ? fail(s, 2) :
  (bp == 0 && c == 45) ? w(s, 1050, 1) :
  (bp == 1 && c == 45) ? w(w(s, 1026, 12), 1051, 0) :
  fail(s, 1);

fn step_comment(s:ints, c:int) -> ints =
  (c < 32 && is_ws(c) == 0) ? fail(s, 1) :
  let cd = r(s, 1051) in
  c == 45 ? w(s, 1051, cd < 2 ? cd + 1 : 2) :
  (c == 62 && cd >= 2) ? w(s, 1026, 0) :
  w(s, 1051, 0);

fn step_self_close(s:ints, c:int) -> ints =
  c == 62 ? open_tag_enter(s, r(s, 1033), 1) :
  fail(s, 1);

fn xml_step(s:ints, i:int, _unused:int) -> ints =
  let in_len = r(s, 1025) in
  (i >= in_len || r(s, 1024) != 0) ? s :
  let c = u8(s, i) in
  let m = r(s, 1026) in
  m == 0 ? step_text(s, c) :
  m == 1 ? step_tag_start(s, c) :
  m == 2 ? step_tag_name(s, c) :
  m == 3 ? step_close_tag(s, c) :
  m == 4 ? step_attrs(s, c) :
  m == 5 ? step_attr_name(s, c) :
  m == 6 ? step_expect_eq(s, c) :
  m == 7 ? step_expect_quote(s, c) :
  m == 8 ? step_attr_val(s, c) :
  m == 9 ? step_pi(s, c) :
  m == 10 ? step_bang(s, c) :
  m == 11 ? step_self_close(s, c) :
  step_comment(s, c);

fn post_xml(s:ints) -> ints =
  let s1 = r(s, 1026) != 0 ? fail(s, 1) : s in
  let s2 = r(s1, 1027) != 0 ? fail(s1, 1) : s1 in
  let s3 = r(s2, 1028) == 0 ? fail(s2, 1) : s2 in
  r(s3, 1029) == 0 ? fail(s3, 1) : s3;

fn run_validate(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 40), 1025, in_len) in
  in_len == 0 ? fail(s0, 1) :
  post_xml(iterate(xml_step, 320, s0, 0));

// ---------------------------------------------------------------------------
// Flat buffer writers (avoid deep nested calls)
// ---------------------------------------------------------------------------
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o + 4, e, f, g, h);

// "<testsuite " (11 bytes)
fn put_ts_open(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,116,101,115,116,115,117,105) in
  let s = p4(s, o + 8, 116,101,32,0) in
  s;

// "</testsuite>" (12 bytes)
fn put_ts_close(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,47,116,101,115,116,115,117) in
  p4(s, o + 8, 105,116,101,62);

// "<testcase name=\"a\"/>" (20 bytes)
fn put_tc_a(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,116,101,115,116,99,97,115) in
  let s = p8(s, o + 8, 101,32,110,97,109,101,61,34) in
  p4(s, o + 16, 97,34,47,62);

// "<testcase name=\"b\"/>" (20 bytes)
fn put_tc_b(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,116,101,115,116,99,97,115) in
  let s = p8(s, o + 8, 101,32,110,97,109,101,61,34) in
  p4(s, o + 16, 98,34,47,62);

// "<?xml version=\"1.0\"?>" (21 bytes)
fn put_xmldecl(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,63,120,109,108,32,118,101) in
  let s = p8(s, o + 8, 114,115,105,111,110,61,34,49) in
  let s = p4(s, o + 16, 46,48,34,63) in
  w(s, o + 20, 62);

// "<testsuites>" (12 bytes) / "</testsuites>" (13 bytes)
fn put_tss_open(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,116,101,115,116,115,117,105) in
  p4(s, o + 8, 116,101,115,62);

fn put_tss_close(s:ints, o:int) -> ints =
  let s = p8(s, o, 60,47,116,101,115,116,115,117) in
  let s = p4(s, o + 8, 105,116,101,115) in
  w(s, o + 12, 62);

// "tests=\"1\">" (10 bytes)
fn put_tests1(s:ints, o:int) -> ints =
  let s = p8(s, o, 116,101,115,116,115,61,34,49) in
  let s = w(s, o + 8, 34) in
  w(s, o + 9, 62);

// "tests=\"0\"/>" (11 bytes)
fn put_tests0_sc(s:ints, o:int) -> ints =
  let s = p8(s, o, 116,101,115,116,115,61,34,48) in
  let s = w(s, o + 8, 34) in
  let s = w(s, o + 9, 47) in
  w(s, o + 10, 62);

fn chk(s:ints, idx:int, in_len:int, exp:int) -> ints =
  let s1 = run_validate(s, in_len) in
  w(s1, 7944 + idx, r(s1, 1024) == exp ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Test Vectors (0..17 valid, 18..43 negative)
// ---------------------------------------------------------------------------
fn t0(s:ints) -> ints =
  // <testsuite tests="1"><testcase name="a"/></testsuite>  (53 B)
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = put_tc_a(s, 21) in
  let s = put_ts_close(s, 41) in
  chk(s, 0, 53, 0);

fn t1(s:ints) -> ints =
  // <testsuite tests="0"/>  (22 B)
  let s = put_ts_open(s, 0) in
  let s = put_tests0_sc(s, 11) in
  chk(s, 1, 22, 0);

fn t2(s:ints) -> ints =
  // <?xml version="1.0"?><testsuite tests="0"/>  (43 B)
  let s = put_xmldecl(s, 0) in
  let s = put_ts_open(s, 21) in
  let s = put_tests0_sc(s, 32) in
  chk(s, 2, 43, 0);

fn t3(s:ints) -> ints =
  // <testsuites><testsuite tests="1"><testcase name="a"/></testsuite></testsuites>  (78 B)
  let s = put_tss_open(s, 0) in
  let s = put_ts_open(s, 12) in
  let s = put_tests1(s, 23) in
  let s = put_tc_a(s, 33) in
  let s = put_ts_close(s, 53) in
  let s = put_tss_close(s, 65) in
  chk(s, 3, 78, 0);

fn t4(s:ints) -> ints =
  // <testsuites/>  (13 B)
  let s = p8(s, 0, 60,116,101,115,116,115,117,105) in
  let s = p4(s, 8, 116,101,115,47) in
  let s = w(s, 12, 62) in
  chk(s, 4, 13, 0);

fn t5(s:ints) -> ints =
  // <testsuite><testcase name="a"/></testsuite>  (43 B)
  let s = p8(s, 0, 60,116,101,115,116,115,117,105) in
  let s = p4(s, 8, 116,101,62,0) in
  let s = put_tc_a(s, 11) in
  let s = put_ts_close(s, 31) in
  chk(s, 5, 43, 0);

fn t6(s:ints) -> ints =
  // <testsuite tests="2"><testcase name="a"/><testcase name="b"/></testsuite>  (73 B)
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = w(s, 18, 50) in
  let s = put_tc_a(s, 21) in
  let s = put_tc_b(s, 41) in
  let s = put_ts_close(s, 61) in
  chk(s, 6, 73, 0);

fn t7(s:ints) -> ints =
  // <testsuite tests="1" failures="1"><testcase name="a"><failure/></testcase></testsuite>  (86 B)
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,49) in
  let s = p8(s, 19, 34,32,102,97,105,108,117,114) in
  let s = p8(s, 27, 101,115,61,34,49,34,62,60) in
  let s = p8(s, 35, 116,101,115,116,99,97,115,101) in
  let s = p8(s, 43, 32,110,97,109,101,61,34,97) in
  let s = p8(s, 51, 34,62,60,102,97,105,108,117) in
  let s = p8(s, 59, 114,101,47,62,60,47,116,101) in
  let s = p8(s, 67, 115,116,99,97,115,101,62,0) in
  let s = put_ts_close(s, 74) in
  chk(s, 7, 86, 0);

fn t8(s:ints) -> ints =
  // <testsuite tests="1" errors="1"><testcase name="a"><error/></testcase></testsuite>  (82 B)
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,49) in
  let s = p8(s, 19, 34,32,101,114,114,111,114,115) in
  let s = p8(s, 27, 61,34,49,34,62,60,116,101) in
  let s = p8(s, 35, 115,116,99,97,115,101,32,110) in
  let s = p8(s, 43, 97,109,101,61,34,97,34,62) in
  let s = p8(s, 51, 60,101,114,114,111,114,47,62) in
  let s = p8(s, 59, 60,47,116,101,115,116,99,97) in
  let s = p4(s, 67, 115,101,62,0) in
  let s = put_ts_close(s, 70) in
  chk(s, 8, 82, 0);

fn t9(s:ints) -> ints =
  // <testsuite tests="1" skipped="1"><testcase name="a"><skipped/></testcase></testsuite>  (85 B)
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,49) in
  let s = p8(s, 19, 34,32,115,107,105,112,112,101) in
  let s = p8(s, 27, 100,61,34,49,34,62,60,116) in
  let s = p8(s, 35, 101,115,116,99,97,115,101,32) in
  let s = p8(s, 43, 110,97,109,101,61,34,97,34) in
  let s = p8(s, 51, 62,60,115,107,105,112,112,101) in
  let s = p8(s, 59, 100,47,62,60,47,116,101,115) in
  let s = p8(s, 67, 116,99,97,115,101,62,0,0) in
  let s = put_ts_close(s, 73) in
  chk(s, 9, 85, 0);

fn t10(s:ints) -> ints =
  // Single quotes: <testsuite tests='0'/>  (22 B)
  let s = put_ts_open(s, 0) in
  let s = put_tests0_sc(s, 11) in
  let s = w(s, 17, 39) in
  let s = w(s, 19, 39) in
  chk(s, 10, 22, 0);

fn t11(s:ints) -> ints =
  // Whitespace padding around root
  let s = p4(s, 0, 32,9,10,13) in
  let s = put_ts_open(s, 4) in
  let s = put_tests0_sc(s, 15) in
  let s = p4(s, 26, 32,10,13,9) in
  chk(s, 11, 30, 0);

fn t12(s:ints) -> ints =
  // Comment before root: <!-- ok --><testsuite tests="0"/>  (34 B)
  let s = p8(s, 0, 60,33,45,45,32,111,107,32) in
  let s = p4(s, 8, 45,45,62,0) in
  let s = put_ts_open(s, 11) in
  let s = put_tests0_sc(s, 22) in
  chk(s, 12, 33, 0);

fn t13(s:ints) -> ints =
  // testcase with classname and name
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = p8(s, 21, 60,116,101,115,116,99,97,115) in
  let s = p8(s, 29, 101,32,99,108,97,115,115,110) in
  let s = p8(s, 37, 97,109,101,61,34,99,34,32) in
  let s = p8(s, 45, 110,97,109,101,61,34,97,34) in
  let s = p4(s, 53, 47,62,0,0) in
  let s = put_ts_close(s, 55) in
  chk(s, 13, 67, 0);

fn t14(s:ints) -> ints =
  // failures + errors + skipped == tests (3)
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,51) in
  let s = p8(s, 19, 34,32,102,97,105,108,117,114) in
  let s = p8(s, 27, 101,115,61,34,49,34,32,101) in
  let s = p8(s, 35, 114,114,111,114,115,61,34,49) in
  let s = p8(s, 43, 34,32,115,107,105,112,112,101) in
  let s = p8(s, 51, 100,61,34,49,34,62,0,0) in
  let s = put_tc_a(s, 57) in
  let s = put_tc_a(s, 77) in
  let s = put_tc_a(s, 97) in
  let s = put_ts_close(s, 117) in
  chk(s, 14, 129, 0);

fn t15(s:ints) -> ints =
  // Space before = in attr: <testsuite tests = "0"/>
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,32,61,32) in
  let s = p4(s, 19, 34,48,34,47) in
  let s = w(s, 23, 62) in
  chk(s, 15, 24, 0);

fn t16(s:ints) -> ints =
  // UTF-8 high bytes inside testcase name
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = p8(s, 21, 60,116,101,115,116,99,97,115) in
  let s = p8(s, 29, 101,32,110,97,109,101,61,34) in
  let s = p4(s, 37, 195,169,34,47) in
  let s = w(s, 41, 62) in
  let s = put_ts_close(s, 42) in
  chk(s, 16, 54, 0);

fn t17(s:ints) -> ints =
  // Multiple testsuites inside <testsuites>
  let s = put_tss_open(s, 0) in
  let s = put_ts_open(s, 12) in
  let s = put_tests0_sc(s, 23) in
  let s = put_ts_open(s, 34) in
  let s = put_tests1(s, 45) in
  let s = put_tc_a(s, 55) in
  let s = put_ts_close(s, 75) in
  let s = put_tss_close(s, 87) in
  chk(s, 17, 100, 0);

// Negative tests
fn n18(s:ints) -> ints = chk(s, 18, 0, 1);

fn n19(s:ints) -> ints =
  // wrong root <foo/>
  let s = p8(s, 0, 60,102,111,111,47,62,0,0) in chk(s, 19, 6, 1);

fn n20(s:ints) -> ints =
  // unclosed <testsuite tests="0">
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = w(s, 18, 48) in
  chk(s, 20, 21, 1);

fn n21(s:ints) -> ints =
  // mismatched close tag <testsuite></testsuites>
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = w(s, 18, 48) in
  let s = put_tss_close(s, 21) in
  chk(s, 21, 34, 1);

fn n22(s:ints) -> ints =
  // trailing garbage after root
  let s = put_ts_open(s, 0) in
  let s = put_tests0_sc(s, 11) in
  let s = p4(s, 22, 60,97,47,62) in
  chk(s, 22, 26, 1);

fn n23(s:ints) -> ints =
  // unclosed attribute quote
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,48) in
  chk(s, 23, 19, 1);

fn n24(s:ints) -> ints =
  // unclosed PI <?xml
  let s = p8(s, 0, 60,63,120,109,108,32,97,0) in
  chk(s, 24, 7, 1);

fn n25(s:ints) -> ints =
  // control byte 0x07 in text
  let s = w(s, 0, 7) in
  let s = put_ts_open(s, 1) in
  let s = put_tests0_sc(s, 12) in
  chk(s, 25, 23, 1);

fn n26(s:ints) -> ints =
  // control byte 0x01 inside attr value
  let s = put_ts_open(s, 0) in
  let s = put_tests0_sc(s, 11) in
  let s = w(s, 18, 1) in
  chk(s, 26, 22, 1);

fn n27(s:ints) -> ints =
  // stray close tag </testsuite>
  let s = put_ts_close(s, 0) in
  chk(s, 27, 12, 1);

fn n28(s:ints) -> ints =
  // unclosed comment <!--
  let s = p4(s, 0, 60,33,45,45) in
  chk(s, 28, 4, 1);

fn n29(s:ints) -> ints =
  // XXE <!ENTITY
  let s = p8(s, 0, 60,33,69,78,84,73,84,89) in
  let s = w(s, 8, 62) in
  chk(s, 29, 9, 2);

fn n30(s:ints) -> ints =
  // XXE <!DOCTYPE
  let s = p8(s, 0, 60,33,68,79,67,84,89,80) in
  let s = p4(s, 8, 69,62,0,0) in
  chk(s, 30, 10, 2);

fn n31(s:ints) -> ints =
  // lowercase <!entity
  let s = p8(s, 0, 60,33,101,110,116,105,116,121) in
  let s = w(s, 8, 62) in
  chk(s, 31, 9, 2);

fn n32(s:ints) -> ints =
  // negative count tests="-1"
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,45) in
  let s = p4(s, 19, 49,34,47,62) in
  chk(s, 32, 23, 3);

fn n33(s:ints) -> ints =
  // non-digit count tests="abc"
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,97) in
  let s = p4(s, 19, 98,99,34,47) in
  let s = w(s, 23, 62) in
  chk(s, 33, 24, 3);

fn n34(s:ints) -> ints =
  // empty count tests=""
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,34) in
  let s = p4(s, 19, 47,62,0,0) in
  chk(s, 34, 21, 3);

fn n35(s:ints) -> ints =
  // overflow count tests="9999999"
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,57) in
  let s = p8(s, 19, 57,57,57,57,57,57,34,47) in
  let s = w(s, 27, 62) in
  chk(s, 35, 28, 3);

fn n36(s:ints) -> ints =
  // negative failures="-1"
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 102,97,105,108,117,114,101,115) in
  let s = p8(s, 19, 61,34,45,49,34,47,62,0) in
  chk(s, 36, 26, 3);

fn n37(s:ints) -> ints =
  // failures > tests: tests="1" failures="2"
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,49) in
  let s = p8(s, 19, 34,32,102,97,105,108,117,114) in
  let s = p8(s, 27, 101,115,61,34,50,34,62,0) in
  let s = put_tc_a(s, 34) in
  let s = put_ts_close(s, 54) in
  chk(s, 37, 66, 4);

fn n38(s:ints) -> ints =
  // failures + errors + skipped > tests: tests="2" f=1 e=1 sk=1
  let s = put_ts_open(s, 0) in
  let s = p8(s, 11, 116,101,115,116,115,61,34,50) in
  let s = p8(s, 19, 34,32,102,97,105,108,117,114) in
  let s = p8(s, 27, 101,115,61,34,49,34,32,101) in
  let s = p8(s, 35, 114,114,111,114,115,61,34,49) in
  let s = p8(s, 43, 34,32,115,107,105,112,112,101) in
  let s = p8(s, 51, 100,61,34,49,34,62,0,0) in
  let s = put_tc_a(s, 57) in
  let s = put_tc_b(s, 77) in
  let s = put_ts_close(s, 97) in
  chk(s, 38, 109, 4);

fn n39(s:ints) -> ints =
  // tests="2" but only 1 <testcase>
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = w(s, 18, 50) in
  let s = put_tc_a(s, 21) in
  let s = put_ts_close(s, 41) in
  chk(s, 39, 53, 4);

fn n40(s:ints) -> ints =
  // tests="0" but 1 <testcase>
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = w(s, 18, 48) in
  let s = put_tc_a(s, 21) in
  let s = put_ts_close(s, 41) in
  chk(s, 40, 53, 4);

fn n41(s:ints) -> ints =
  // missing name on <testcase/>
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = p8(s, 21, 60,116,101,115,116,99,97,115) in
  let s = p4(s, 29, 101,47,62,0) in
  let s = put_ts_close(s, 32) in
  chk(s, 41, 44, 5);

fn n42(s:ints) -> ints =
  // empty name="" on <testcase name=""/>
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = p8(s, 21, 60,116,101,115,116,99,97,115) in
  let s = p8(s, 29, 101,32,110,97,109,101,61,34) in
  let s = p4(s, 37, 34,47,62,0) in
  let s = put_ts_close(s, 40) in
  chk(s, 42, 52, 5);

fn n43(s:ints) -> ints =
  // <testcase name="a"></testcase> missing name -> no, missing name with classname
  let s = put_ts_open(s, 0) in
  let s = put_tests1(s, 11) in
  let s = p8(s, 21, 60,116,101,115,116,99,97,115) in
  let s = p8(s, 29, 101,32,99,108,97,115,115,110) in
  let s = p8(s, 37, 97,109,101,61,34,99,34,47) in
  let s = w(s, 45, 62) in
  let s = put_ts_close(s, 46) in
  chk(s, 43, 58, 5);

fn run_p0(s:ints) -> ints =
  t8(t7(t6(t5(t4(t3(t2(t1(t0(s)))))))));

fn run_p1(s:ints) -> ints =
  t17(t16(t15(t14(t13(t12(t11(t10(t9(s)))))))));

fn run_n0(s:ints) -> ints =
  n30(n29(n28(n27(n26(n25(n24(n23(n22(n21(n20(n19(n18(s)))))))))))));

fn run_n1(s:ints) -> ints =
  n43(n42(n41(n40(n39(n38(n37(n36(n35(n34(n33(n32(n31(s)))))))))))));

fn sum_step(s:ints, i:int, _unused:int) -> ints =
  let f = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  w(w(s, 7937, p + f), 7939, f == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  let s = w(s, 7936, ok) in
  let s = w(s, 7938, 44) in
  let s = w(s, 7940, ok) in
  let s = w(s, 7941, ok) in
  let s = w(s, 7942, 1) in
  let s = w(s, 7943, 1247104561) in
  w(s, 7937, passed);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
