// OASIS SARIF 2.1.0 JSON Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..319]     : input JSON SARIF ASCII/UTF-8 bytes
//   s[1024..1055] : parser state & outputs
//   s[1056..1071] : container type stack (1=obj, 2=arr)
//   s[1072..1087] : container state stack (1=key, 2=colon, 3=val, 4=comma/end, 5=key_req, 6=val_req)
//   s[1088..1099] : context tag stack (depths 1..12; overflow checked at 16 via s[1044..1059]? no, use s[1200..1263])
//   s[1100..1163] : current string scratch buffer (max 64 bytes)
//   s[1164..1179] : top-level custom key hashes (max 16)
//   s[1200..1215] : container type stack (depth 1..16)
//   s[1216..1231] : container state stack (depth 1..16)
//   s[1232..1247] : context tag stack (depth 1..16)
//   s[1248..1263] : pending key code stack (depth 1..16)
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x53415231)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = malformed JSON (empty, unbalanced, bad escape, non-object root, depth>16, control byte)
//   2 = missing required top-level key ("version" or "runs")
//   3 = invalid "version" (must be string "2.1.0")
//   4 = invalid "runs" (must be array of objects)
//   5 = missing or invalid "tool.driver.name" (must be non-empty string)
//   6 = invalid "results" or "level" ("none"|"note"|"warning"|"error")
//   7 = duplicate top-level key
//   8 = invalid "$schema" (if present, must be non-empty string)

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

fn is_delim(c:int) -> int =
  (is_ws(c) == 1 || c == 44 || c == 125 || c == 93) ? 1 : 0;

// ---------------------------------------------------------------------------
// State slot map in s[1024..1055]:
//   1024: err
//   1025: depth (0..16)
//   1026: in_str
//   1027: str_esc
//   1028: in_len
//   1029: str_len
//   1030: str_ovf
//   1031: str_is_key
//   1032: seen_ver
//   1033: seen_schema
//   1034: seen_runs
//   1035: top_key_cnt
//   1036: ver_ok
//   1037: runs_ok
//   1038: schema_ok
//   1039: cur_run_has_tool
//   1040: cur_tool_has_driver
//   1041: cur_driver_has_name
//   1042: in_num
//   1043: in_lit
//   1044: lit_pos
//   1045: lit_kind (1=true, 2=false, 3=null)
//   1046: num_has_digit
//   1047: str_hash
//   1048: str_bad_ctrl
//   1049: started
//   1050: done
//   1051: run_count
//   1052: level_cnt
// ---------------------------------------------------------------------------

// Exact ASCII matchers against s[1100..]
fn eq_version(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==118 && r(s,1101)==101 && r(s,1102)==114 &&
   r(s,1103)==115 && r(s,1104)==105 && r(s,1105)==111 && r(s,1106)==110) ? 1 : 0;

fn eq_schema(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==36 && r(s,1101)==115 && r(s,1102)==99 &&
   r(s,1103)==104 && r(s,1104)==101 && r(s,1105)==109 && r(s,1106)==97) ? 1 : 0;

fn eq_runs(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==114 && r(s,1101)==117 && r(s,1102)==110 && r(s,1103)==115) ? 1 : 0;

fn eq_tool(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==116 && r(s,1101)==111 && r(s,1102)==111 && r(s,1103)==108) ? 1 : 0;

fn eq_driver(s:ints, n:int) -> int =
  (n == 6 && r(s,1100)==100 && r(s,1101)==114 && r(s,1102)==105 &&
   r(s,1103)==118 && r(s,1104)==101 && r(s,1105)==114) ? 1 : 0;

fn eq_name(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==110 && r(s,1101)==97 && r(s,1102)==109 && r(s,1103)==101) ? 1 : 0;

fn eq_results(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==114 && r(s,1101)==101 && r(s,1102)==115 &&
   r(s,1103)==117 && r(s,1104)==108 && r(s,1105)==116 && r(s,1106)==115) ? 1 : 0;

fn eq_level(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==108 && r(s,1101)==101 && r(s,1102)==118 &&
   r(s,1103)==101 && r(s,1104)==108) ? 1 : 0;

fn eq_210(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==50 && r(s,1101)==46 && r(s,1102)==49 &&
   r(s,1103)==46 && r(s,1104)==48) ? 1 : 0;

fn eq_none(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==110 && r(s,1101)==111 && r(s,1102)==110 && r(s,1103)==101) ? 1 : 0;

fn eq_note(s:ints, n:int) -> int =
  (n == 4 && r(s,1100)==110 && r(s,1101)==111 && r(s,1102)==116 && r(s,1103)==101) ? 1 : 0;

fn eq_error(s:ints, n:int) -> int =
  (n == 5 && r(s,1100)==101 && r(s,1101)==114 && r(s,1102)==114 &&
   r(s,1103)==111 && r(s,1104)==114) ? 1 : 0;

fn eq_warning(s:ints, n:int) -> int =
  (n == 7 && r(s,1100)==119 && r(s,1101)==97 && r(s,1102)==114 &&
   r(s,1103)==110 && r(s,1104)==105 && r(s,1105)==110 && r(s,1106)==103) ? 1 : 0;

fn is_valid_level(s:ints, n:int, ovf:int) -> int =
  ovf == 1 ? 0 :
  (eq_none(s, n) == 1 || eq_note(s, n) == 1 ||
   eq_error(s, n) == 1 || eq_warning(s, n) == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// Top-level duplicate key tracking (known flags + hash list at s[1164..1179])
// ---------------------------------------------------------------------------
fn dup_hash_step(s:ints, i:int, h:int) -> ints =
  let cnt = r(s, 1035) in
  (i < cnt && r(s, 1164 + i) == h) ? w(s, 1024, 7) : s;

fn record_custom_top_key(s:ints, d:int, h:int) -> ints =
  let s1 = iterate(dup_hash_step, 16, s, h) in
  let err = r(s1, 1024) in
  err != 0 ? s1 :
  let cnt = r(s1, 1035) in
  let s2 = cnt < 16 ? w(s1, 1164 + cnt, h) : s1 in
  w(w(s2, 1035, cnt + 1), 1247 + d, 0);

fn record_known_top_key(s:ints, d:int, kc:int) -> ints =
  let s1 =
    kc == 1 ? (r(s, 1032) == 1 ? fail(s, 7) : w(s, 1032, 1)) :
    kc == 2 ? (r(s, 1033) == 1 ? fail(s, 7) : w(s, 1033, 1)) :
    kc == 3 ? (r(s, 1034) == 1 ? fail(s, 7) : w(s, 1034, 1)) : s in
  w(s1, 1247 + d, kc);

// Check value kind against pending key: kind 1=str, 2=num, 3=lit, 4=arr, 5=obj
fn check_val_kind(s:ints, d:int, kind:int) -> ints =
  let ctx = r(s, 1231 + d) in
  let pk = r(s, 1247 + d) in
  ctx == 2 ? (kind == 5 ? s : fail(s, 4)) :
  ctx == 6 ? (kind == 5 ? s : fail(s, 6)) :
  ctx == 1 ? (
    pk == 1 ? (kind == 1 ? s : fail(s, 3)) :
    pk == 2 ? (kind == 1 ? s : fail(s, 8)) :
    pk == 3 ? (kind == 4 ? s : fail(s, 4)) : s
  ) :
  ctx == 3 ? (
    pk == 4 ? (kind == 5 ? s : fail(s, 5)) :
    pk == 5 ? (kind == 4 ? s : fail(s, 6)) : s
  ) :
  ctx == 4 ? (pk == 6 ? (kind == 5 ? s : fail(s, 5)) : s) :
  ctx == 5 ? (pk == 7 ? (kind == 1 ? s : fail(s, 5)) : s) :
  ctx == 7 ? (pk == 8 ? (kind == 1 ? s : fail(s, 6)) : s) : s;

fn handle_key_str(s:ints, d:int) -> ints =
  let ctx = r(s, 1231 + d) in
  let n = r(s, 1029) in
  let ovf = r(s, 1030) in
  let h = r(s, 1047) in
  let kc_top =
    ovf == 1 ? 0 :
    eq_version(s, n) == 1 ? 1 :
    eq_schema(s, n) == 1 ? 2 :
    eq_runs(s, n) == 1 ? 3 : 0 in
  let kc_run =
    ovf == 1 ? 0 :
    eq_tool(s, n) == 1 ? 4 :
    eq_results(s, n) == 1 ? 5 : 0 in
  let kc_tool = (ovf == 0 && eq_driver(s, n) == 1) ? 6 : 0 in
  let kc_drv = (ovf == 0 && eq_name(s, n) == 1) ? 7 : 0 in
  let kc_res = (ovf == 0 && eq_level(s, n) == 1) ? 8 : 0 in
  let s1 =
    ctx == 1 ? (kc_top == 0 ? record_custom_top_key(s, d, h) : record_known_top_key(s, d, kc_top)) :
    ctx == 3 ? w(s, 1247 + d, kc_run) :
    ctx == 4 ? w(s, 1247 + d, kc_tool) :
    ctx == 5 ? w(s, 1247 + d, kc_drv) :
    ctx == 7 ? w(s, 1247 + d, kc_res) :
    w(s, 1247 + d, 0) in
  w(s1, 1215 + d, 2);

fn handle_val_str(s:ints, d:int) -> ints =
  let ctx = r(s, 1231 + d) in
  let pk = r(s, 1247 + d) in
  let n = r(s, 1029) in
  let ovf = r(s, 1030) in
  let s1 = check_val_kind(s, d, 1) in
  let s2 =
    ctx == 1 ? (
      pk == 1 ? ((ovf == 0 && eq_210(s1, n) == 1) ? w(s1, 1036, 1) : fail(s1, 3)) :
      pk == 2 ? ((n > 0 || ovf == 1) ? w(s1, 1038, 1) : fail(s1, 8)) : s1
    ) :
    ctx == 5 ? (
      pk == 7 ? ((n > 0 || ovf == 1) ? w(s1, 1041, 1) : fail(s1, 5)) : s1
    ) :
    ctx == 7 ? (
      pk == 8 ? (is_valid_level(s1, n, ovf) == 1 ? w(s1, 1052, r(s1, 1052) + 1) : fail(s1, 6)) : s1
    ) : s1 in
  w(s2, 1215 + d, 4);

fn finish_string(s:ints) -> ints =
  let d = r(s, 1025) in
  let is_key = r(s, 1031) in
  let bad_ctrl = r(s, 1048) in
  let s1 = w(w(w(s, 1026, 0), 1027, 0), 1048, 0) in
  let s2 = bad_ctrl == 1 ? fail(s1, 1) : s1 in
  is_key == 1 ? handle_key_str(s2, d) : handle_val_str(s2, d);

fn enter_string(s:ints, is_key:int) -> ints =
  w(w(w(w(w(w(w(s, 1026, 1), 1027, 0), 1029, 0), 1030, 0), 1031, is_key), 1047, 17), 1048, 0);

fn start_string(s:ints) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let st = r(s, 1215 + d) in
  let is_key = (st == 1 || st == 5) ? 1 : 0 in
  let is_val = (st == 3 || st == 6) ? 1 : 0 in
  is_key == 1 ? enter_string(s, 1) :
  is_val == 1 ? enter_string(s, 0) : fail(s, 1);

fn push_str_byte(s:ints, c:int) -> ints =
  let n = r(s, 1029) in
  let h = r(s, 1047) in
  let nh = ((h * 31) + c) & 1073741823 in
  let s1 = w(s, 1047, nh) in
  n < 64 ? w(w(s1, 1100 + n, c), 1029, n + 1) : w(s1, 1030, 1);

fn step_str_esc(s:ints, c:int) -> ints =
  let ok = (c == 34 || c == 92 || c == 47 || c == 98 ||
            c == 102 || c == 110 || c == 114 || c == 116 || c == 117) ? 1 : 0 in
  ok == 0 ? fail(s, 1) :
  push_str_byte(w(s, 1027, 0), c);

fn step_in_str(s:ints, c:int) -> ints =
  r(s, 1027) == 1 ? step_str_esc(s, c) :
  c == 92 ? w(s, 1027, 1) :
  c == 34 ? finish_string(s) :
  c < 32 ? w(s, 1048, 1) :
  push_str_byte(s, c);

fn reset_run_flags(s:ints) -> ints =
  let rc = r(s, 1051) in
  w(w(w(w(s, 1051, rc + 1), 1039, 0), 1040, 0), 1041, 0);

fn apply_nctx(s:ints, nctx:int) -> ints =
  nctx == 2 ? w(s, 1037, 1) :
  nctx == 3 ? reset_run_flags(s) :
  nctx == 4 ? w(s, 1039, 1) :
  nctx == 5 ? w(s, 1040, 1) : s;

fn push_container(s:ints, ctype:int) -> ints =
  let d = r(s, 1025) in
  let nd = d + 1 in
  nd > 16 ? fail(s, 1) :
  let pctx = d == 0 ? 0 : r(s, 1231 + d) in
  let ppk = d == 0 ? 0 : r(s, 1247 + d) in
  let vkind = ctype == 1 ? 5 : 4 in
  let s1 = d > 0 ? check_val_kind(s, d, vkind) : s in
  let nctx =
    d == 0 ? (ctype == 1 ? 1 : 0) :
    (pctx == 1 && ppk == 3 && ctype == 2) ? 2 :
    (pctx == 2 && ctype == 1) ? 3 :
    (pctx == 3 && ppk == 4 && ctype == 1) ? 4 :
    (pctx == 3 && ppk == 5 && ctype == 2) ? 6 :
    (pctx == 4 && ppk == 6 && ctype == 1) ? 5 :
    (pctx == 6 && ctype == 1) ? 7 : 8 in
  let s2 = apply_nctx(s1, nctx) in
  let init_st = ctype == 1 ? 1 : 3 in
  w(w(w(w(w(s2, 1199 + nd, ctype), 1215 + nd, init_st), 1231 + nd, nctx), 1247 + nd, 0), 1025, nd);

fn on_lbrace(s:ints) -> ints =
  r(s, 1050) == 1 ? fail(s, 1) :
  let d = r(s, 1025) in
  d == 0 ? push_container(w(s, 1049, 1), 1) :
  let st = r(s, 1215 + d) in
  (st != 3 && st != 6) ? fail(s, 1) :
  push_container(w(s, 1215 + d, 4), 1);

fn on_lbracket(s:ints) -> ints =
  r(s, 1050) == 1 ? fail(s, 1) :
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let st = r(s, 1215 + d) in
  (st != 3 && st != 6) ? fail(s, 1) :
  push_container(w(s, 1215 + d, 4), 2);

fn close_ctx_check(s:ints, ctx:int) -> ints =
  ctx == 3 ? (
    (r(s, 1039) == 0 || r(s, 1040) == 0 || r(s, 1041) == 0) ? fail(s, 5) : s
  ) : s;

fn pop_rbrace(s:ints, d:int, ctx:int) -> ints =
  let s1 = close_ctx_check(s, ctx) in
  let nd = d - 1 in
  let s2 = w(s1, 1025, nd) in
  nd == 0 ? w(s2, 1050, 1) : s2;

fn on_rbrace(s:ints) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let ct = r(s, 1199 + d) in
  let st = r(s, 1215 + d) in
  let ctx = r(s, 1231 + d) in
  (ct != 1 || st == 2 || st == 3 || st == 5) ? fail(s, 1) :
  pop_rbrace(s, d, ctx);

fn on_rbracket(s:ints) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let ct = r(s, 1199 + d) in
  let st = r(s, 1215 + d) in
  (ct != 2 || st == 2 || st == 6) ? fail(s, 1) :
  w(s, 1025, d - 1);

fn on_comma(s:ints) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let ct = r(s, 1199 + d) in
  let st = r(s, 1215 + d) in
  st != 4 ? fail(s, 1) :
  w(s, 1215 + d, ct == 1 ? 5 : 6);

fn on_colon(s:ints) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let st = r(s, 1215 + d) in
  st != 2 ? fail(s, 1) :
  w(s, 1215 + d, 3);

fn start_num(s:ints, c:int) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let st = r(s, 1215 + d) in
  (st != 3 && st != 6) ? fail(s, 1) :
  let s1 = check_val_kind(s, d, 2) in
  w(w(w(s1, 1042, 1), 1046, is_digit(c)), 1215 + d, 4);

fn start_lit(s:ints, kind:int) -> ints =
  let d = r(s, 1025) in
  d == 0 ? fail(s, 1) :
  let st = r(s, 1215 + d) in
  (st != 3 && st != 6) ? fail(s, 1) :
  let s1 = check_val_kind(s, d, 3) in
  w(w(w(w(s1, 1043, 1), 1045, kind), 1044, 1), 1215 + d, 4);

fn step_normal(s:ints, c:int) -> ints =
  (c < 32 && is_ws(c) == 0) ? fail(s, 1) :
  is_ws(c) == 1 ? s :
  c == 123 ? on_lbrace(s) :
  c == 125 ? on_rbrace(s) :
  c == 91 ? on_lbracket(s) :
  c == 93 ? on_rbracket(s) :
  c == 44 ? on_comma(s) :
  c == 58 ? on_colon(s) :
  c == 34 ? start_string(s) :
  (c == 45 || is_digit(c) == 1) ? start_num(s, c) :
  c == 116 ? start_lit(s, 1) :
  c == 102 ? start_lit(s, 2) :
  c == 110 ? start_lit(s, 3) :
  fail(s, 1);

fn step_lit(s:ints, c:int) -> ints =
  let k = r(s, 1045) in
  let lp = r(s, 1044) in
  let exp =
    k == 1 ? (lp == 1 ? 114 : (lp == 2 ? 117 : (lp == 3 ? 101 : 0))) :
    k == 2 ? (lp == 1 ? 97 : (lp == 2 ? 108 : (lp == 3 ? 115 : (lp == 4 ? 101 : 0)))) :
    k == 3 ? (lp == 1 ? 117 : (lp == 2 ? 108 : (lp == 3 ? 108 : 0))) : 0 in
  exp != 0 ? (c == exp ? w(s, 1044, lp + 1) : fail(s, 1)) :
  is_delim(c) == 1 ? step_normal(w(s, 1043, 0), c) :
  fail(s, 1);

fn step_num(s:ints, c:int) -> ints =
  is_digit(c) == 1 ? w(s, 1046, 1) :
  (c == 46 || c == 101 || c == 69 || c == 43 || c == 45) ? s :
  is_delim(c) == 1 ? (
    r(s, 1046) == 0 ? fail(s, 1) :
    step_normal(w(s, 1042, 0), c)
  ) : fail(s, 1);

fn sarif_step(s:ints, i:int, _unused:int) -> ints =
  let in_len = r(s, 1028) in
  (i >= in_len || r(s, 1024) != 0) ? s :
  let c = u8(s, i) in
  r(s, 1026) == 1 ? step_in_str(s, c) :
  r(s, 1043) == 1 ? step_lit(s, c) :
  r(s, 1042) == 1 ? step_num(s, c) :
  step_normal(s, c);

fn post_sarif(s:ints) -> ints =
  let s1 = r(s, 1026) == 1 ? fail(s, 1) : s in
  let s2 = r(s1, 1025) != 0 ? fail(s1, 1) : s1 in
  let s3 = r(s2, 1049) == 0 ? fail(s2, 1) : s2 in
  let s4 = r(s3, 1050) == 0 ? fail(s3, 1) : s3 in
  let s5 = r(s4, 1032) == 0 ? fail(s4, 2) : s4 in
  let s6 = r(s5, 1034) == 0 ? fail(s5, 2) : s5 in
  let s7 = r(s6, 1036) == 0 ? fail(s6, 3) : s6 in
  r(s7, 1037) == 0 ? fail(s7, 4) : s7;

fn run_validate(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 32), 1028, in_len) in
  in_len == 0 ? fail(s0, 1) :
  post_sarif(iterate(sarif_step, 320, s0, 0));

// ---------------------------------------------------------------------------
// Compact buffer writers
// ---------------------------------------------------------------------------
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o + 4, e, f, g, h);

// {"version":"2.1.0","runs":[{  (28 bytes)
fn put_hdr_obj(s:ints, o:int) -> ints =
  p4(p8(p8(p8(s, o, 123,34,118,101,114,115,105,111),
                 o+8, 110,34,58,34,50,46,49,46),
                 o+16, 48,34,44,34,114,117,110,115),
                 o+24, 34,58,91,123);

// {"version":"2.1.0","runs":[]}  (29 bytes)
fn put_hdr_empty(s:ints, o:int) -> ints =
  w(p4(p8(p8(p8(s, o, 123,34,118,101,114,115,105,111),
                   o+8, 110,34,58,34,50,46,49,46),
                   o+16, 48,34,44,34,114,117,110,115),
                   o+24, 34,58,91,93), o+28, 125);

// "tool":{"driver":{"name":"gs"}}}  (32 bytes)
fn put_tool_gs(s:ints, o:int) -> ints =
  p8(p8(p8(p8(s, o, 34,116,111,111,108,34,58,123),
                 o+8, 34,100,114,105,118,101,114,34),
                 o+16, 58,123,34,110,97,109,101,34),
                 o+24, 58,34,103,115,34,125,125,125);

// {"version":"2.1.0","runs":[{"tool":{"driver":{"name":"gs"}},"results":[{"level":"<lvl>"}]}]}
fn put_lvl_pfx(s:ints) -> ints =
  let s = put_hdr_obj(s, 0) in
  let s = p8(s, 28, 34,116,111,111,108,34,58,123) in
  let s = p8(s, 36, 34,100,114,105,118,101,114,34) in
  let s = p8(s, 44, 58,123,34,110,97,109,101,34) in
  let s = p8(s, 52, 58,34,103,115,34,125,125,44) in
  let s = p8(s, 60, 34,114,101,115,117,108,116,115) in
  let s = p8(s, 68, 34,58,91,123,34,108,101,118) in
  let s = p4(s, 76, 101,108,34,58) in
  w(s, 80, 34);

fn put_lvl_sfx(s:ints, o:int) -> ints =
  p4(p4(s, o, 34,125,93,125), o + 4, 93,125,0,0);

fn chk(s:ints, idx:int, in_len:int, exp:int) -> ints =
  let s1 = run_validate(s, in_len) in
  w(s1, 7944 + idx, r(s1, 1024) == exp ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Test Vectors (0..15 valid, 16..43 negative)
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  // 0: minimal valid
  let s = chk(p4(put_tool_gs(put_hdr_obj(s, 0), 28), 60, 93,125,0,0), 0, 62, 0) in
  // 1: full valid with $schema + results warning
  let s = chk(p4(p8(p8(p8(p8(p8(p8(p8(p8(p8(p8(p8(p4(p8(p8(s,
    0, 123,34,36,115,99,104,101,109),
    8, 97,34,58,34,104,116,116,112),
    16, 34,44,34,118),
    20, 101,114,115,105,111,110,34,58),
    28, 34,50,46,49,46,48,34,44),
    36, 34,114,117,110,115,34,58,91),
    44, 123,34,116,111,111,108,34,58),
    52, 123,34,100,114,105,118,101,114),
    60, 34,58,123,34,110,97,109,101),
    68, 34,58,34,103,115,34,125,125),
    76, 44,34,114,101,115,117,108,116),
    84, 115,34,58,91,123,34,108,101),
    92, 118,101,108,34,58,34,119,97),
    100, 114,110,105,110,103,34,125,93),
    108, 125,93,125,0), 1, 111, 0) in
  // 2: escaped quote & backslash in name
  let s = chk(p8(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,97,92,34,98,92,92),
    60, 99,34,125,125,125,93,125,0), 2, 67, 0) in
  // 3: empty runs: []
  let s = chk(put_hdr_empty(s, 0), 3, 29, 0) in
  // 4: empty results: []
  let s = chk(p8(p8(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,103,115,34,125,125,44),
    60, 34,114,101,115,117,108,116,115),
    68, 34,58,91,93,125,93,125,0), 4, 75, 0) in
  // 5: two valid runs
  let s = chk(p8(p8(p8(p8(p4(put_tool_gs(put_hdr_obj(s, 0), 28),
    60, 44,123,34,116),
    64, 111,111,108,34,58,123,34,100),
    72, 114,105,118,101,114,34,58,123),
    80, 34,110,97,109,101,34,58,34),
    88, 120,34,125,125,125,93,125,0), 5, 95, 0) in
  // 6: extra top-level number, bool, null
  let s = chk(w(p8(p8(p8(put_hdr_empty(s, 0),
    28, 44,34,97,34,58,49,44,34),
    36, 98,34,58,116,114,117,101,44),
    44, 34,99,34,58,110,117,108,108), 52, 125), 6, 53, 0) in
  // 7: whitespace padding
  let s = chk(p4(put_hdr_empty(p4(s, 0, 32,9,10,13), 4), 33, 32,10,13,9), 7, 37, 0) in
  s;

fn run_p1(s:ints) -> ints =
  // 8: level "none"
  let s = chk(put_lvl_sfx(p4(put_lvl_pfx(s), 81, 110,111,110,101), 85), 8, 91, 0) in
  // 9: level "note"
  let s = chk(put_lvl_sfx(p4(put_lvl_pfx(s), 81, 110,111,116,101), 85), 9, 91, 0) in
  // 10: level "warning"
  let s = chk(put_lvl_sfx(p8(put_lvl_pfx(s), 81, 119,97,114,110,105,110,103,0), 88), 10, 94, 0) in
  // 11: level "error"
  let s = chk(put_lvl_sfx(w(p4(put_lvl_pfx(s), 81, 101,114,114,111), 85, 114), 86), 11, 92, 0) in
  // 12: result without level field
  let s = chk(p8(p8(p8(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,103,115,34,125,125,44),
    60, 34,114,101,115,117,108,116,115),
    68, 34,58,91,123,34,105,100,34),
    76, 58,49,125,93,125,93,125,0), 12, 83, 0) in
  // 13: runs before version
  let s = chk(p8(p8(p8(p8(s,
    0, 123,34,114,117,110,115,34,58),
    8, 91,93,44,34,118,101,114,115),
    16, 105,111,110,34,58,34,50,46),
    24, 49,46,48,34,125,0,0,0), 13, 29, 0) in
  // 14: nested object inside result
  let s = chk(p4(p8(p8(p8(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,103,115,34,125,125,44),
    60, 34,114,101,115,117,108,116,115),
    68, 34,58,91,123,34,109,34,58),
    76, 123,34,116,34,58,49,125,125),
    84, 93,125,93,125), 14, 88, 0) in
  // 15: UTF-8 high bytes in driver.name
  let s = chk(p4(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,195,169,34,125,125,125),
    60, 93,125,0,0), 15, 62, 0) in
  s;

fn run_n0(s:ints) -> ints =
  // 16: empty input -> 1
  let s = chk(s, 16, 0, 1) in
  // 17: root array [] -> 1
  let s = chk(p4(s, 0, 91,93,0,0), 17, 2, 1) in
  // 18: unclosed { -> 1
  let s = chk(put_hdr_obj(s, 0), 18, 28, 1) in
  // 19: trailing garbage after } -> 1
  let s = chk(w(put_hdr_empty(s, 0), 29, 123), 19, 30, 1) in
  // 20: trailing comma in object -> 1
  let s = chk(p4(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,34,50,46,49,46),
    16, 48,34,44,125), 20, 20, 1) in
  // 21: trailing comma in array -> 1
  let s = chk(p4(put_hdr_empty(s, 0), 27, 44,93,125,0), 21, 30, 1) in
  // 22: bad escape \q -> 1
  let s = chk(p4(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,92,113,34,125,125,125),
    60, 93,125,0,0), 22, 62, 1) in
  // 23: raw control byte 0x07 inside string -> 1
  let s = chk(p4(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,97,7,34,125,125,125),
    60, 93,125,0,0), 23, 62, 1) in
  // 24: raw LF 0x0A inside string -> 1
  let s = chk(p4(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,97,10,34,125,125,125),
    60, 93,125,0,0), 24, 62, 1) in
  // 25: raw control byte 0x01 outside string -> 1
  let s = chk(put_hdr_empty(w(s, 0, 1), 1), 25, 30, 1) in
  // 26: depth > 16 -> 1
  let s = chk(p8(p8(p8(p8(p8(s,
    0, 123,34,97,34,58,91,91,91),
    8, 91,91,91,91,91,91,91,91),
    16, 91,91,91,91,91,93,93,93),
    24, 93,93,93,93,93,93,93,93),
    32, 93,93,93,93,93,125,0,0), 26, 38, 1) in
  // 27: unbalanced } inside [ -> 1
  let s = chk(w(put_hdr_obj(s, 0), 27, 125), 27, 28, 1) in
  // 28: missing version -> 2
  let s = chk(p4(p8(s, 0, 123,34,114,117,110,115,34,58), 8, 91,93,125,0), 28, 11, 2) in
  // 29: missing runs -> 2
  let s = chk(p4(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,34,50,46,49,46),
    16, 48,34,125,0), 29, 19, 2) in
  s;

fn run_n1(s:ints) -> ints =
  // 30: wrong version "2.0.0" -> 3
  let s = chk(w(put_hdr_empty(s, 0), 14, 48), 30, 29, 3) in
  // 31: wrong version "1.0.0" -> 3
  let s = chk(w(w(put_hdr_empty(s, 0), 12, 49), 14, 48), 31, 29, 3) in
  // 32: non-string version 210 -> 3
  let s = chk(w(p8(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,50,49,48,44,34),
    16, 114,117,110,115,34,58,91,93), 24, 125), 32, 25, 3) in
  // 33: non-array runs: {} -> 4
  let s = chk(w(p4(p8(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,34,50,46,49,46),
    16, 48,34,44,34,114,117,110,115),
    24, 34,58,123,125), 28, 125), 33, 29, 4) in
  // 34: run element not object: runs:[1] -> 4
  let s = chk(p8(p8(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,34,50,46,49,46),
    16, 48,34,44,34,114,117,110,115),
    24, 34,58,91,49,93,125,0,0), 34, 30, 4) in
  // 35: missing tool in run -> 5
  let s = chk(p4(put_hdr_obj(s, 0), 28, 125,93,125,0), 35, 31, 5) in
  // 36: missing driver in tool -> 5
  let s = chk(p4(p8(put_hdr_obj(s, 0), 28, 34,116,111,111,108,34,58,123), 36, 125,125,93,125), 36, 40, 5) in
  // 37: missing name in driver -> 5
  let s = chk(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,125,125,125,93,125,0), 37, 51, 5) in
  // 38: empty name: "" -> 5
  let s = chk(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,34,125,125,125,93,125), 38, 60, 5) in
  // 39: results not array: {} -> 6
  let s = chk(p8(p8(p8(p8(p8(p8(put_hdr_obj(s, 0),
    28, 34,116,111,111,108,34,58,123),
    36, 34,100,114,105,118,101,114,34),
    44, 58,123,34,110,97,109,101,34),
    52, 58,34,103,115,34,125,125,44),
    60, 34,114,101,115,117,108,116,115),
    68, 34,58,123,125,125,93,125,0), 39, 75, 6) in
  // 40: invalid level "fatal" -> 6
  let s = chk(put_lvl_sfx(w(p4(put_lvl_pfx(s), 81, 102,97,116,97), 85, 108), 86), 40, 92, 6) in
  // 41: invalid level "info" -> 6
  let s = chk(put_lvl_sfx(p4(put_lvl_pfx(s), 81, 105,110,102,111), 85), 41, 91, 6) in
  // 42: duplicate top-level key "version" -> 7
  let s = chk(p8(p8(p8(p8(p8(p8(s,
    0, 123,34,118,101,114,115,105,111),
    8, 110,34,58,34,50,46,49,46),
    16, 48,34,44,34,118,101,114,115),
    24, 105,111,110,34,58,34,50,46),
    32, 49,46,48,34,44,34,114,117),
    40, 110,115,34,58,91,93,125,0), 42, 47, 7) in
  // 43: invalid "$schema": "" -> 8
  let s = chk(p4(p8(p8(p8(p8(p8(s,
    0, 123,34,36,115,99,104,101,109),
    8, 97,34,58,34,34,44,34,118),
    16, 101,114,115,105,111,110,34,58),
    24, 34,50,46,49,46,48,34,44),
    32, 34,114,117,110,115,34,58,91),
    40, 93,125,0,0), 43, 42, 8) in
  s;

fn sum_step(s:ints, i:int, _unused:int) -> ints =
  let f = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  w(w(s, 7937, p + f), 7939, f == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(w(s,
    7936, ok),
    7938, 44),
    7940, ok),
    7941, ok),
    7942, 1),
    7943, 1396789809),
    7937, passed);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
