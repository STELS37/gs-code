// Standalone Pure-GS Zero-Libc RFC 7644 SCIM 2.0 Filter Parser & Security Validator
// Subsystem: selfhost-pure-gs/integrations/scim2-filter-pure-gs/scim2_filter_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input ASCII/UTF-8 filter expression bytes (1 byte per i32 word & 255)
//   s[1024..1079] : Parser state & error code
//     1024 = err_code (0=OK)
//       1=ERR_EMPTY, 2=ERR_CTRL_BYTE, 3=ERR_UNMATCHED_QUOTE, 4=ERR_BAD_ESCAPE,
//       5=ERR_BAD_CHAR, 6=ERR_BAD_OP, 7=ERR_BAD_SYNTAX, 8=ERR_UNMATCHED_PAREN,
//       9=ERR_UNMATCHED_BRACKET, 10=ERR_DEPTH_CAP, 11=ERR_TOKEN_CAP,
//       12=ERR_ATTR_DENIED, 13=ERR_BAD_NUMBER, 14=ERR_BAD_VALUE
//     1025 = cursor
//     1026 = input_len
//     1027 = tok_count (cap <= 64)
//     1028 = clause_count (cap <= 16)
//     1029 = paren_depth
//     1030 = bracket_depth
//     1031 = max_depth (cap <= 8)
//     1032 = allow_mode (0=any valid attr, 1=strict allowlist)
//     1033 = expect_state (0=EXPR, 1=CMP_OP, 2=VALUE, 3=LOG_OR_END, 4=AFTER_BRACKET)
//     1034 = tok_kind (0=NONE, 1=IDENT, 2=STR, 3=NUM, 4=LP, 5=RP, 6=LB, 7=RB)
//     1035 = tok_start
//     1036 = tok_len
//     1037 = str_esc
//     1038 = str_done
//     1039 = num_dot
//     1040 = num_digits
//     1041 = num_done
//     1042 = ident_done
//     1043 = last_cmp_op
//     1044 = has_vp
//     1045 = saw_any_tok
//     1046 = ws_done
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, grammar_ok, guard_ok, abi_ver, magic)
//     magic = 1396918605 (0x5343494D "SCIM"), abi_ver = 1
//   s[7944..7985] : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// 1. Low-level byte & character helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn lc(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn is_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ident_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
fn is_ident_char(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46 || c == 58 || c == 47) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  w(s, 1024, (r(s, 1024) == 0 && code != 0) ? code : r(s, 1024));

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);

fn reset_state(s:ints) -> ints =
  iterate(zero_step, 56, iterate(zero_step, 192, s, 0), 1024);

fn set2(s:ints, a:int, v0:int, v1:int) -> ints = w(w(s, a, v0), a + 1, v1);
fn set4(s:ints, a:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, a, v0), a + 1, v1), a + 2, v2), a + 3, v3);
fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  set4(set4(s, a, v0, v1, v2, v3), a + 4, v4, v5, v6, v7);

// ---------------------------------------------------------------------------
// 2. Case-insensitive token matching helpers (pure read-only on s)
// ---------------------------------------------------------------------------
fn eq_ci2(s:ints, off:int, len:int, c0:int, c1:int) -> int =
  (len == 2 && lc(b(s, off)) == c0 && lc(b(s, off + 1)) == c1) ? 1 : 0;

fn eq_ci3(s:ints, off:int, len:int, c0:int, c1:int, c2:int) -> int =
  (len == 3 && lc(b(s, off)) == c0 && lc(b(s, off + 1)) == c1 && lc(b(s, off + 2)) == c2) ? 1 : 0;

fn eq_ci4(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len == 4 && lc(b(s, off)) == c0 && lc(b(s, off + 1)) == c1 && lc(b(s, off + 2)) == c2 && lc(b(s, off + 3)) == c3) ? 1 : 0;

fn eq_ci5(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len == 5 && lc(b(s, off)) == c0 && lc(b(s, off + 1)) == c1 && lc(b(s, off + 2)) == c2 && lc(b(s, off + 3)) == c3 && lc(b(s, off + 4)) == c4) ? 1 : 0;

fn eq_ci6(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (len == 6 && lc(b(s, off)) == c0 && lc(b(s, off + 1)) == c1 && lc(b(s, off + 2)) == c2 && lc(b(s, off + 3)) == c3 && lc(b(s, off + 4)) == c4 && lc(b(s, off + 5)) == c5) ? 1 : 0;

fn eq_ci8(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (len == 8 && eq_ci4(s, off, 4, c0, c1, c2, c3) == 1 && eq_ci4(s, off + 4, 4, c4, c5, c6, c7) == 1) ? 1 : 0;

// 1=eq, 2=ne, 3=co, 4=sw, 5=ew, 6=gt, 7=ge, 8=lt, 9=le, 10=pr, 0=none
fn match_cmp_op(s:ints, off:int, len:int) -> int =
  eq_ci2(s, off, len, 101, 113) == 1 ? 1 :
  eq_ci2(s, off, len, 110, 101) == 1 ? 2 :
  eq_ci2(s, off, len, 99, 111) == 1 ? 3 :
  eq_ci2(s, off, len, 115, 119) == 1 ? 4 :
  eq_ci2(s, off, len, 101, 119) == 1 ? 5 :
  eq_ci2(s, off, len, 103, 116) == 1 ? 6 :
  eq_ci2(s, off, len, 103, 101) == 1 ? 7 :
  eq_ci2(s, off, len, 108, 116) == 1 ? 8 :
  eq_ci2(s, off, len, 108, 101) == 1 ? 9 :
  eq_ci2(s, off, len, 112, 114) == 1 ? 10 : 0;

// 1=and, 2=or, 0=none
fn match_log_op(s:ints, off:int, len:int) -> int =
  eq_ci3(s, off, len, 97, 110, 100) == 1 ? 1 :
  eq_ci2(s, off, len, 111, 114) == 1 ? 2 : 0;

fn is_not_kw(s:ints, off:int, len:int) -> int =
  eq_ci3(s, off, len, 110, 111, 116);

fn is_value_kw(s:ints, off:int, len:int) -> int =
  (eq_ci4(s, off, len, 116, 114, 117, 101) == 1 ||
   eq_ci5(s, off, len, 102, 97, 108, 115, 101) == 1 ||
   eq_ci4(s, off, len, 110, 117, 108, 108) == 1) ? 1 : 0;

// Strict attribute allowlist (case-insensitive)
// Allows: userName, active, id, externalId, displayName, emails, emails.value, emails.type,
//         type, value, .value, primary, name.familyName, name.givenName, groups.value
fn is_attr_allowed(s:ints, off:int, len:int) -> int =
  eq_ci8(s, off, len, 117, 115, 101, 114, 110, 97, 109, 101) == 1 ? 1 :
  eq_ci6(s, off, len, 97, 99, 116, 105, 118, 101) == 1 ? 1 :
  eq_ci2(s, off, len, 105, 100) == 1 ? 1 :
  eq_ci4(s, off, len, 116, 121, 112, 101) == 1 ? 1 :
  eq_ci5(s, off, len, 118, 97, 108, 117, 101) == 1 ? 1 :
  eq_ci6(s, off, len, 46, 118, 97, 108, 117, 101) == 1 ? 1 :
  eq_ci6(s, off, len, 101, 109, 97, 105, 108, 115) == 1 ? 1 :
  (len == 12 && eq_ci6(s, off, 6, 101, 109, 97, 105, 108, 115) == 1 && eq_ci6(s, off + 6, 6, 46, 118, 97, 108, 117, 101) == 1) ? 1 :
  (len == 11 && eq_ci6(s, off, 6, 101, 109, 97, 105, 108, 115) == 1 && eq_ci5(s, off + 6, 5, 46, 116, 121, 112, 101) == 1) ? 1 :
  (len == 7 && eq_ci4(s, off, 4, 112, 114, 105, 109) == 1 && eq_ci3(s, off + 4, 3, 97, 114, 121) == 1) ? 1 :
  (len == 11 && eq_ci5(s, off, 5, 100, 105, 115, 112, 108) == 1 && eq_ci6(s, off + 5, 6, 97, 121, 110, 97, 109, 101) == 1) ? 1 :
  (len == 10 && eq_ci5(s, off, 5, 101, 120, 116, 101, 114) == 1 && eq_ci5(s, off + 5, 5, 110, 97, 108, 105, 100) == 1) ? 1 :
  (len == 12 && eq_ci6(s, off, 6, 103, 114, 111, 117, 112, 115) == 1 && eq_ci6(s, off + 6, 6, 46, 118, 97, 108, 117, 101) == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// 3. Lexer scanners (all iterative, zero recursion, branchless linear s)
// ---------------------------------------------------------------------------
fn ws_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1046) in
  let pos = r(s, 1025) in
  let n = r(s, 1026) in
  let active = (err == 0 && done == 0 && pos < n) ? 1 : 0 in
  let c = active == 1 ? b(s, pos) : 0 in
  let bad = (active == 1 && is_ctrl(c) == 1) ? 1 : 0 in
  let sp = (active == 1 && bad == 0 && c == 32) ? 1 : 0 in
  let nerr = bad == 1 ? 2 : err in
  let npos = sp == 1 ? (pos + 1) : pos in
  let ndone = (active == 0 || sp == 0) ? 1 : 0 in
  w(w(w(s, 1024, nerr), 1025, npos), 1046, ndone);

fn skip_ws(s:ints) -> ints =
  iterate(ws_step, 32, w(s, 1046, 0), 0);

// Scan string literal starting at cursor (which points to opening '"')
fn str_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1038) in
  let pos = r(s, 1025) in
  let n = r(s, 1026) in
  let esc = r(s, 1037) in
  let active = (err == 0 && done == 0) ? 1 : 0 in
  let eof = (active == 1 && pos >= n) ? 1 : 0 in
  let c = (active == 1 && eof == 0) ? b(s, pos) : 0 in
  let ctrl = (active == 1 && eof == 0 && is_ctrl(c) == 1) ? 1 : 0 in
  let bad_esc = (active == 1 && eof == 0 && ctrl == 0 && esc == 1 && c != 34 && c != 92) ? 1 : 0 in
  let end_q = (active == 1 && eof == 0 && ctrl == 0 && esc == 0 && c == 34) ? 1 : 0 in
  let start_esc = (active == 1 && eof == 0 && ctrl == 0 && esc == 0 && c == 92) ? 1 : 0 in
  let nerr = eof == 1 ? 3 : (ctrl == 1 ? 2 : (bad_esc == 1 ? 4 : err)) in
  let nesc = (active == 1 && eof == 0 && ctrl == 0 && bad_esc == 0) ? start_esc : esc in
  let npos = (active == 1 && eof == 0 && ctrl == 0 && bad_esc == 0) ? (pos + 1) : pos in
  let ndone = (eof == 1 || ctrl == 1 || bad_esc == 1 || end_q == 1) ? 1 : done in
  w(w(w(w(s, 1024, nerr), 1025, npos), 1037, nesc), 1038, ndone);

fn scan_str_fin(s:ints, act:int, start:int) -> ints =
  let err1 = (act == 1 && r(s, 1024) == 0 && r(s, 1038) == 0) ? 3 : r(s, 1024) in
  let nk = act == 1 ? 2 : r(s, 1034) in
  let noff = act == 1 ? start : r(s, 1035) in
  let nlen = act == 1 ? (r(s, 1025) - start) : r(s, 1036) in
  w(w(w(w(s, 1024, err1), 1034, nk), 1035, noff), 1036, nlen);

fn scan_str(s:ints, act:int) -> ints =
  let start = r(s, 1025) in
  scan_str_fin(
    iterate(str_step, 128,
      w(w(w(s, 1025, act == 1 ? (start + 1) : start), 1037, 0), 1038, act == 1 ? 0 : 1),
      0),
    act, start);

// Scan number literal: optional '-', digits, optional '.' digits
fn num_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1041) in
  let pos = r(s, 1025) in
  let n = r(s, 1026) in
  let dot = r(s, 1039) in
  let dig = r(s, 1040) in
  let active = (err == 0 && done == 0 && pos < n) ? 1 : 0 in
  let c = active == 1 ? b(s, pos) : 0 in
  let is_d = (active == 1 && is_digit(c) == 1) ? 1 : 0 in
  let is_dot = (active == 1 && c == 46) ? 1 : 0 in
  let bad_dot = (is_dot == 1 && (dot == 1 || dig == 0)) ? 1 : 0 in
  let adv = (is_d == 1 || (is_dot == 1 && bad_dot == 0)) ? 1 : 0 in
  let nerr = bad_dot == 1 ? 13 : err in
  let ndot = (is_dot == 1 && bad_dot == 0) ? 1 : dot in
  let ndig = is_d == 1 ? (dig + 1) : (is_dot == 1 ? 0 : dig) in
  let npos = adv == 1 ? (pos + 1) : pos in
  let ndone = (active == 0 || bad_dot == 1 || adv == 0) ? 1 : 0 in
  w(w(w(w(w(s, 1024, nerr), 1025, npos), 1039, ndot), 1040, ndig), 1041, ndone);

fn scan_num_fin(s:ints, act:int, start:int) -> ints =
  let nerr = (act == 1 && r(s, 1024) == 0 && r(s, 1040) == 0) ? 13 : r(s, 1024) in
  let nk = act == 1 ? 3 : r(s, 1034) in
  let noff = act == 1 ? start : r(s, 1035) in
  let nlen = act == 1 ? (r(s, 1025) - start) : r(s, 1036) in
  w(w(w(w(s, 1024, nerr), 1034, nk), 1035, noff), 1036, nlen);

fn scan_num(s:ints, act:int) -> ints =
  let start = r(s, 1025) in
  let neg = (act == 1 && b(s, start) == 45) ? 1 : 0 in
  scan_num_fin(
    iterate(num_step, 32,
      w(w(w(w(s, 1025, act == 1 ? (start + neg) : start), 1039, 0), 1040, 0), 1041, act == 1 ? 0 : 1),
      0),
    act, start);

// Scan identifier / attribute path / keyword
fn ident_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1042) in
  let pos = r(s, 1025) in
  let n = r(s, 1026) in
  let active = (err == 0 && done == 0 && pos < n) ? 1 : 0 in
  let c = active == 1 ? b(s, pos) : 0 in
  let bad = (active == 1 && is_ctrl(c) == 1) ? 1 : 0 in
  let ok = (active == 1 && bad == 0 && is_ident_char(c) == 1) ? 1 : 0 in
  w(w(w(s, 1024, bad == 1 ? 2 : err), 1025, ok == 1 ? (pos + 1) : pos), 1042, ok == 1 ? 0 : 1);

fn scan_ident_fin(s:ints, act:int, start:int, lead_dot:int) -> ints =
  let len = r(s, 1025) - start in
  let bad = (act == 1 && lead_dot == 1 && len < 2) ? 5 : r(s, 1024) in
  let nk = act == 1 ? 1 : r(s, 1034) in
  let noff = act == 1 ? start : r(s, 1035) in
  let nlen = act == 1 ? len : r(s, 1036) in
  w(w(w(w(s, 1024, bad), 1034, nk), 1035, noff), 1036, nlen);

fn scan_ident(s:ints, act:int) -> ints =
  let start = r(s, 1025) in
  let lead_dot = (act == 1 && b(s, start) == 46) ? 1 : 0 in
  scan_ident_fin(
    iterate(ident_step, 64,
      w(w(s, 1025, act == 1 ? (start + lead_dot) : start), 1042, act == 1 ? 0 : 1),
      0),
    act, start, lead_dot);

// ---------------------------------------------------------------------------
// 4. Token consumer / RFC 7644 state machine (branchless linear s)
// ---------------------------------------------------------------------------
fn consume_ident(s:ints, act:int) -> ints =
  let st = r(s, 1033) in
  let off = r(s, 1035) in
  let len = r(s, 1036) in
  let allow = r(s, 1032) in
  let err0 = r(s, 1024) in
  let clauses = r(s, 1028) in
  let cmp = match_cmp_op(s, off, len) in
  let log = match_log_op(s, off, len) in
  let is_n = is_not_kw(s, off, len) in
  let is_v = is_value_kw(s, off, len) in
  let attr_ok = (allow == 0 || is_attr_allowed(s, off, len) == 1) ? 1 : 0 in
  let lead_dot = b(s, off) == 46 ? 1 : 0 in
  // State 0: expect 'not' or attribute name (no leading dot)
  let e0 = (st == 0 && is_n == 0) ? (lead_dot == 1 ? 5 : (attr_ok == 0 ? 12 : 0)) : 0 in
  let nst0 = (st == 0) ? (is_n == 1 ? 0 : 1) : st in
  let ncl0 = (st == 0 && is_n == 0) ? (clauses + 1) : clauses in
  // State 1: expect cmp operator
  let e1 = (st == 1 && cmp == 0) ? 6 : 0 in
  let nst1 = (st == 1) ? (cmp == 10 ? 3 : 2) : nst0 in
  let ncmp = (st == 1) ? cmp : r(s, 1043) in
  // State 2: expect value keyword (true/false/null)
  let e2 = (st == 2 && is_v == 0) ? 14 : 0 in
  let nst2 = (st == 2) ? 3 : nst1 in
  // State 3: expect logical operator (and/or)
  let e3 = (st == 3 && log == 0) ? 7 : 0 in
  let nst3 = (st == 3) ? 0 : nst2 in
  // State 4: right after ']' -> either '.subAttr' (->1) or logical op (->0)
  let e4 = (st == 4) ? (lead_dot == 1 ? (attr_ok == 0 ? 12 : 0) : (log == 0 ? 7 : 0)) : 0 in
  let nst4 = (st == 4) ? (lead_dot == 1 ? 1 : 0) : nst3 in
  let enew = e0 != 0 ? e0 : (e1 != 0 ? e1 : (e2 != 0 ? e2 : (e3 != 0 ? e3 : e4))) in
  let e_cap = (enew == 0 && ncl0 > 16) ? 11 : enew in
  let nerr = (act == 1 && err0 == 0 && e_cap != 0) ? e_cap : err0 in
  w(w(w(w(s, 1024, nerr),
    1033, act == 1 ? nst4 : st),
    1028, act == 1 ? ncl0 : clauses),
    1043, act == 1 ? ncmp : r(s, 1043));

fn consume_non_ident(s:ints, act:int) -> ints =
  let err0 = r(s, 1024) in
  let kind = r(s, 1034) in
  let st = r(s, 1033) in
  let pd = r(s, 1029) in
  let bd = r(s, 1030) in
  let md = r(s, 1031) in
  let e_lit = ((kind == 2 || kind == 3) && st != 2) ? 7 : 0 in
  let e_lp = (kind == 4) ? (st != 0 ? 7 : ((pd + bd + 1 > 8) ? 10 : 0)) : 0 in
  let e_rp = (kind == 5) ? ((st != 3 && st != 4) ? 7 : (pd == 0 ? 8 : 0)) : 0 in
  let e_lb = (kind == 6) ? (st != 1 ? 7 : (bd > 0 ? 9 : ((pd + bd + 1 > 8) ? 10 : 0))) : 0 in
  let e_rb = (kind == 7) ? ((st != 3) ? 7 : (bd == 0 ? 9 : 0)) : 0 in
  let e_ni = e_lit != 0 ? e_lit : (e_lp != 0 ? e_lp : (e_rp != 0 ? e_rp : (e_lb != 0 ? e_lb : e_rb))) in
  let nst = (kind == 2 || kind == 3) ? 3 : (kind == 4 ? 0 : (kind == 5 ? 3 : (kind == 6 ? 0 : (kind == 7 ? 4 : st)))) in
  let npd = kind == 4 ? (pd + 1) : (kind == 5 ? (pd - 1) : pd) in
  let nbd = kind == 6 ? (bd + 1) : (kind == 7 ? (bd - 1) : bd) in
  let nmd = (npd + nbd) > md ? (npd + nbd) : md in
  let nv = kind == 6 ? 1 : r(s, 1044) in
  w(w(w(w(w(w(s,
    1024, (act == 1 && err0 == 0 && e_ni != 0) ? e_ni : err0),
    1033, act == 1 ? nst : st),
    1029, act == 1 ? npd : pd),
    1030, act == 1 ? nbd : bd),
    1031, act == 1 ? nmd : md),
    1044, act == 1 ? nv : r(s, 1044));

fn consume_token(s:ints, act:int) -> ints =
  let is_id = (act == 1 && r(s, 1034) == 1) ? 1 : 0 in
  let is_ni = (act == 1 && r(s, 1034) != 1) ? 1 : 0 in
  consume_non_ident(consume_ident(s, is_id), is_ni);

fn dispatch_punct(s:ints, c:int, act:int) -> ints =
  let pos = r(s, 1025) in
  let k = c == 40 ? 4 : (c == 41 ? 5 : (c == 91 ? 6 : (c == 93 ? 7 : 0))) in
  let nerr = (act == 1 && k == 0) ? 5 : r(s, 1024) in
  w(w(w(w(s,
    1024, nerr),
    1025, (act == 1 && k != 0) ? (pos + 1) : pos),
    1034, act == 1 ? k : r(s, 1034)),
    1035, act == 1 ? pos : r(s, 1035));

fn finish_tok(s:ints, act:int) -> ints =
  let ncnt = act == 1 ? (r(s, 1027) + 1) : r(s, 1027) in
  let nsaw = act == 1 ? 1 : r(s, 1045) in
  let e_cap = (act == 1 && ncnt > 64) ? 11 : 0 in
  let nerr = (r(s, 1024) == 0 && e_cap != 0) ? e_cap : r(s, 1024) in
  consume_token(w(w(w(s, 1027, ncnt), 1045, nsaw), 1024, nerr), act);

fn lex_and_consume(s:ints, act:int) -> ints =
  let pos = r(s, 1025) in
  let c = act == 1 ? b(s, pos) : 0 in
  let is_s = (act == 1 && c == 34) ? 1 : 0 in
  let is_n = (act == 1 && is_s == 0 && (is_digit(c) == 1 || c == 45)) ? 1 : 0 in
  let is_i = (act == 1 && is_s == 0 && is_n == 0 && (is_ident_start(c) == 1 || c == 46)) ? 1 : 0 in
  let is_p = (act == 1 && is_s == 0 && is_n == 0 && is_i == 0) ? 1 : 0 in
  finish_tok(
    dispatch_punct(
      scan_ident(
        scan_num(
          scan_str(s, is_s),
          is_n),
        is_i),
      c, is_p),
    act);

fn parse_step_body(s:ints) -> ints =
  let act = (r(s, 1024) == 0 && r(s, 1025) < r(s, 1026)) ? 1 : 0 in
  lex_and_consume(s, act);

fn parse_step(s:ints, i:int, dummy:int) -> ints =
  parse_step_body(skip_ws(s));
fn scim_finalize(s:ints) -> ints =
  let err0 = r(s, 1024) in
  let e_emp = (err0 == 0 && r(s, 1045) == 0) ? 1 : 0 in
  let e_bd = (err0 == 0 && e_emp == 0 && r(s, 1030) != 0) ? 9 : 0 in
  let e_pd = (err0 == 0 && e_emp == 0 && e_bd == 0 && r(s, 1029) != 0) ? 8 : 0 in
  let st = r(s, 1033) in
  let e_end = (err0 == 0 && e_emp == 0 && e_bd == 0 && e_pd == 0 && st != 3 && st != 4) ? 7 : 0 in
  let enew = e_emp != 0 ? e_emp : (e_bd != 0 ? e_bd : (e_pd != 0 ? e_pd : e_end)) in
  set_err(s, enew);

fn scim_parse(s:ints, len:int, allow_mode:int) -> ints =
  scim_finalize(iterate(parse_step, 70, w(w(w(s, 1026, len), 1032, allow_mode), 1025, 0), 0));

// ---------------------------------------------------------------------------
// 5. Test vector helpers & 42 checks
// ---------------------------------------------------------------------------
fn chk_err(s:ints, idx:int, exp_err:int) -> ints =
  w(s, 7943 + idx, r(s, 1024) == exp_err ? 1 : 0);

// Load short ASCII segments (max 8 bytes per call)
fn s_eq_str(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  set8(s, off, 32, 101, 113, 32, 34, c0, c1, c2);

// Helper: load 'userName eq "bjensen"' (21B)
fn ld_user_eq_bj(s:ints) -> ints =
  set8(set8(set8(reset_state(s), 0, 117, 115, 101, 114, 78, 97, 109, 101),
            8, 32, 101, 113, 32, 34, 98, 106, 101),
       16, 110, 115, 101, 110, 34, 0, 0, 0);

// Helper: load 'active eq true' (14B)
fn ld_active_eq_true(s:ints) -> ints =
  set8(set8(reset_state(s), 0, 97, 99, 116, 105, 118, 101, 32, 101),
       8, 113, 32, 116, 114, 117, 101, 0, 0);

// Helper: load 'active ne false' (15B)
fn ld_active_ne_false(s:ints) -> ints =
  set8(set8(reset_state(s), 0, 97, 99, 116, 105, 118, 101, 32, 110),
       8, 101, 32, 102, 97, 108, 115, 101, 0);

// Helper: load 'emails[type eq "work"].value co "@e"' (36B)
fn ld_vp_email(s:ints) -> ints =
  set4(set8(set8(set8(set8(reset_state(s),
    0, 101, 109, 97, 105, 108, 115, 91, 116),
    8, 121, 112, 101, 32, 101, 113, 32, 34),
    16, 119, 111, 114, 107, 34, 93, 46, 118),
    24, 97, 108, 117, 101, 32, 99, 111, 32),
    32, 34, 64, 101, 34);

// Helper: load N open parens + 'a eq 1' + M close parens
fn ld_paren_step_l(s:ints, i:int, off:int) -> ints = w(s, off + i, 40);
fn ld_paren_step_r(s:ints, i:int, off:int) -> ints = w(s, off + i, 41);
fn ld_nested_8(s:ints) -> ints =
  iterate(ld_paren_step_r, 8,
    set8(iterate(ld_paren_step_l, 8, reset_state(s), 0), 8, 97, 32, 101, 113, 32, 49, 0, 0),
    14);

fn ld_nested_9(s:ints) -> ints =
  iterate(ld_paren_step_r, 9,
    set8(iterate(ld_paren_step_l, 9, reset_state(s), 0), 9, 97, 32, 101, 113, 32, 49, 0, 0),
    15);

// Helper: load 17 clauses 'a eq 1 and a eq 1 ...'
fn ld_clause_step(s:ints, i:int, dummy:int) -> ints =
  let off = i * 11 in
  set8(set4(s, off, 97, 32, 101, 113), off + 4, 32, 49, 32, 97, 110, 100, 32, 0);

// Checks 1..14: Core operators, types, literals, dotted attrs
fn run_c1_c14(s:ints) -> ints =
  // 1: userName eq "bjensen"
  let s1 = chk_err(scim_parse(ld_user_eq_bj(s), 21, 0), 1, 0) in
  // 2: USERname EQ "bjensen" (case-insensitive)
  let s2 = chk_err(scim_parse(set2(set2(ld_user_eq_bj(s1), 0, 85, 83), 9, 69, 81), 21, 0), 2, 0) in
  // 3: active eq true
  let s3 = chk_err(scim_parse(ld_active_eq_true(s2), 14, 0), 3, 0) in
  // 4: active ne false
  let s4 = chk_err(scim_parse(ld_active_ne_false(s3), 15, 0), 4, 0) in
  // 5: meta.lastModified gt "2020" (25B)
  let v5 = set4(set8(set8(set8(reset_state(s4), 0, 109, 101, 116, 97, 46, 108, 97, 115),
    8, 116, 77, 111, 100, 105, 102, 105, 101), 16, 100, 32, 103, 116, 32, 34, 50, 48), 24, 50, 48, 34, 0) in
  let s5 = chk_err(scim_parse(v5, 27, 0), 5, 0) in
  // 6: age ge 21 (9B)
  let s6 = chk_err(scim_parse(set8(w(reset_state(s5), 8, 49), 0, 97, 103, 101, 32, 103, 101, 32, 50), 9, 0), 6, 0) in
  // 7: age lt 42 (9B)
  let s7 = chk_err(scim_parse(set8(w(reset_state(s6), 8, 50), 0, 97, 103, 101, 32, 108, 116, 32, 52), 9, 0), 7, 0) in
  // 8: score le -3.14 (14B)
  let s8 = chk_err(scim_parse(set8(set8(reset_state(s7), 0, 115, 99, 111, 114, 101, 32, 108, 101), 8, 32, 45, 51, 46, 49, 52, 0, 0), 14, 0), 8, 0) in
  // 9: title pr (8B)
  let s9 = chk_err(scim_parse(set8(reset_state(s8), 0, 116, 105, 116, 108, 101, 32, 112, 114), 8, 0), 9, 0) in
  // 10: displayName co "x" (18B)
  let s10 = chk_err(scim_parse(set2(set8(set8(reset_state(s9), 0, 100, 105, 115, 112, 108, 97, 121, 78), 8, 97, 109, 101, 32, 99, 111, 32, 34), 16, 120, 34), 18, 0), 10, 0) in
  // 11: userName sw "J" (15B)
  let s11 = chk_err(scim_parse(set8(set8(reset_state(s10), 0, 117, 115, 101, 114, 78, 97, 109, 101), 8, 32, 115, 119, 32, 34, 74, 34, 0), 15, 0), 11, 0) in
  // 12: id ew "9" (9B)
  let s12 = chk_err(scim_parse(set8(w(reset_state(s11), 8, 34), 0, 105, 100, 32, 101, 119, 32, 34, 57), 9, 0), 12, 0) in
  // 13: externalId eq null (18B)
  let s13 = chk_err(scim_parse(set2(set8(set8(reset_state(s12), 0, 101, 120, 116, 101, 114, 110, 97, 108), 8, 73, 100, 32, 101, 113, 32, 110, 117), 16, 108, 108), 18, 0), 13, 0) in
  // 14: emails[type eq "work"].value co "@e" (36B)
  chk_err(scim_parse(ld_vp_email(s13), 36, 0), 14, 0);

// Checks 15..23: valuePath, escapes, logical ops, parens, allowlist
fn run_c15_c23(s:ints) -> ints =
  // 15: emails[type eq "work" and primary eq true] (42B)
  let v15 = set4(set8(set8(set8(set8(set8(reset_state(s),
    0, 101, 109, 97, 105, 108, 115, 91, 116),
    8, 121, 112, 101, 32, 101, 113, 32, 34),
    16, 119, 111, 114, 107, 34, 32, 97, 110),
    24, 100, 32, 112, 114, 105, 109, 97, 114),
    32, 121, 32, 101, 113, 32, 116, 114, 117),
    40, 101, 93, 0, 0) in
  let s15 = chk_err(scim_parse(v15, 42, 0), 15, 0) in
  // 16: id eq "a\"b\\c" (15B)
  let s16 = chk_err(scim_parse(set8(set8(reset_state(s15), 0, 105, 100, 32, 101, 113, 32, 34, 97), 8, 92, 34, 98, 92, 92, 99, 34, 0), 15, 0), 16, 0) in
  // 17: not (active eq false) (21B)
  let v17 = set8(set8(set8(reset_state(s16), 0, 110, 111, 116, 32, 40, 97, 99, 116),
    8, 105, 118, 101, 32, 101, 113, 32, 102), 16, 97, 108, 115, 101, 41, 0, 0, 0) in
  let s17 = chk_err(scim_parse(v17, 21, 0), 17, 0) in
  // 18: (id eq 1 or id eq 2) and active eq true (39B)
  let v18 = set8(set8(set8(set8(set8(reset_state(s17),
    0, 40, 105, 100, 32, 101, 113, 32, 49),
    8, 32, 111, 114, 32, 105, 100, 32, 101),
    16, 113, 32, 50, 41, 32, 97, 110, 100),
    24, 32, 97, 99, 116, 105, 118, 101, 32),
    32, 101, 113, 32, 116, 114, 117, 101, 0) in
  let s18 = chk_err(scim_parse(v18, 39, 0), 18, 0) in
  // 19: id eq "O'Brien" (15B)
  let s19 = chk_err(scim_parse(set8(set8(reset_state(s18), 0, 105, 100, 32, 101, 113, 32, 34, 79), 8, 39, 66, 114, 105, 101, 110, 34, 0), 15, 0), 19, 0) in
  // 20: allow_mode=1 accepts userName eq "bjensen"
  let s20 = chk_err(scim_parse(ld_user_eq_bj(s19), 21, 1), 20, 0) in
  // 21: allow_mode=1 accepts emails[type eq "work"].value co "@e"
  let s21 = chk_err(scim_parse(ld_vp_email(s20), 36, 1), 21, 0) in
  // 22: allow_mode=1 rejects secret eq "x" -> ERR_ATTR_DENIED (12)
  let s22 = chk_err(scim_parse(set8(set8(reset_state(s21), 0, 115, 101, 99, 114, 101, 116, 32, 101), 8, 113, 32, 34, 120, 34, 0, 0, 0), 13, 1), 22, 12) in
  // 23: allow_mode=1 rejects emails[secret eq "x"] -> ERR_ATTR_DENIED (12)
  let v23 = set8(set8(set4(reset_state(s22), 0, 101, 109, 97, 105), 4, 108, 115, 91, 115, 101, 99, 114, 101), 12, 116, 32, 101, 113, 32, 34, 120, 34) in
  chk_err(scim_parse(w(v23, 20, 93), 21, 1), 23, 12);

// Checks 24..33: Empty, control bytes, quotes, escapes, bad op, bad syntax
fn run_c24_c33(s:ints) -> ints =
  // 24: empty "" -> 1
  let s24 = chk_err(scim_parse(reset_state(s), 0, 0), 24, 1) in
  // 25: whitespace-only "   " -> 1
  let s25 = chk_err(scim_parse(set4(reset_state(s24), 0, 32, 32, 32, 0), 3, 0), 25, 1) in
  // 26: control byte '\n' -> 2
  let s26 = chk_err(scim_parse(w(ld_active_eq_true(s25), 6, 10), 14, 0), 26, 2) in
  // 27: control byte 0x07 -> 2
  let s27 = chk_err(scim_parse(w(ld_active_eq_true(s26), 13, 7), 14, 0), 27, 2) in
  // 28: unmatched quote id eq "abc -> 3
  let s28 = chk_err(scim_parse(set8(set2(reset_state(s27), 8, 98, 99), 0, 105, 100, 32, 101, 113, 32, 34, 97), 10, 0), 28, 3) in
  // 29: bad escape id eq "a\nb" -> 4
  let s29 = chk_err(scim_parse(set8(set4(reset_state(s28), 8, 92, 110, 98, 34), 0, 105, 100, 32, 101, 113, 32, 34, 97), 12, 0), 29, 4) in
  // 30: bad escape id eq "a\x4" -> 4
  let s30 = chk_err(scim_parse(set8(set4(reset_state(s29), 8, 92, 120, 52, 34), 0, 105, 100, 32, 101, 113, 32, 34, 97), 12, 0), 30, 4) in
  // 31: bad op id like "a" -> 6
  let s31 = chk_err(scim_parse(set8(set4(reset_state(s30), 8, 32, 34, 97, 34), 0, 105, 100, 32, 108, 105, 107, 101, 32), 11, 0), 31, 6) in
  // 32: missing value id eq -> 7
  let s32 = chk_err(scim_parse(set8(reset_state(s31), 0, 105, 100, 32, 101, 113, 0, 0, 0), 5, 0), 32, 7) in
  // 33: pr with value id pr "x" -> 7
  chk_err(scim_parse(w(set8(reset_state(s32), 0, 105, 100, 32, 112, 114, 32, 34, 120), 8, 34), 9, 0), 33, 7);

// Checks 34..42: Trailing garbage, empty parens/brackets, unmatched, depth & token caps
fn run_c34_c42(s:ints) -> ints =
  // 34: trailing garbage active eq true foo (18B) -> 7
  let s34 = chk_err(scim_parse(set4(ld_active_eq_true(s), 14, 32, 102, 111, 111), 18, 0), 34, 7) in
  // 35: empty parens () -> 7
  let s35 = chk_err(scim_parse(set2(reset_state(s34), 0, 40, 41), 2, 0), 35, 7) in
  // 36: empty brackets id[] -> 7
  let s36 = chk_err(scim_parse(set4(reset_state(s35), 0, 105, 100, 91, 93), 4, 0), 36, 7) in
  // 37: unmatched open paren (active eq true -> 8
  let s37 = chk_err(scim_parse(set8(set8(reset_state(s36), 0, 40, 97, 99, 116, 105, 118, 101, 32), 8, 101, 113, 32, 116, 114, 117, 101, 0), 15, 0), 37, 8) in
  // 38: unmatched close paren active eq true) -> 8
  let s38 = chk_err(scim_parse(w(ld_active_eq_true(s37), 14, 41), 15, 0), 38, 8) in
  // 39: unmatched open bracket emails[type eq "x" -> 9
  let v39 = set8(set8(set4(reset_state(s38), 0, 101, 109, 97, 105), 4, 108, 115, 91, 116, 121, 112, 101, 32), 12, 101, 113, 32, 34, 120, 34, 0, 0) in
  let s39 = chk_err(scim_parse(v39, 18, 0), 39, 9) in
  // 40: nesting depth 9 -> ERR_DEPTH_CAP (10)
  let s40 = chk_err(scim_parse(ld_nested_9(s39), 24, 0), 40, 10) in
  // 41: nesting depth 8 -> OK (0)
  let s41 = chk_err(scim_parse(ld_nested_8(s40), 22, 0), 41, 0) in
  // 42: 17 clauses (anti-DoS cap 16) -> ERR_TOKEN_CAP (11)
  chk_err(scim_parse(iterate(ld_clause_step, 17, reset_state(s41), 0), 182, 0), 42, 11);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  w(w(w(s, 7937, r(s, 7937) + ok), 7938, r(s, 7938) + 1), 7939, ok == 1 ? r(s, 7939) : (i + 1));

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1396918605);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c34_c42(run_c24_c33(run_c15_c23(run_c1_c14(iterate(zero_step, 50, s, 7936))))), 0));
