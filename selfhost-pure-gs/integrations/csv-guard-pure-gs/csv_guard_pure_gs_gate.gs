// Standalone Pure-GS Zero-Libc RFC 4180 CSV/TSV Parser, Canonical Serializer &
// Formula Injection (DDE / CWE-1236) Security Guard.
// Subsystem: selfhost-pure-gs/integrations/csv-guard-pure-gs/csv_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn wb2(s:ints, p:int, a:int, b:int) -> ints = wb(wb(s, p, a), p + 1, b);
fn wb3(s:ints, p:int, a:int, b:int, c:int) -> ints = wb(wb2(s, p, a, b), p + 2, c);
fn wb4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = wb(wb3(s, p, a, b, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_ok(s:ints, id:int) -> ints =
  rec(s, id, (r(s, 1024) == 0 && r(s, 1044) == 1) ? 1 : 0);

fn rec_err(s:ints, id:int, code:int) -> ints =
  rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_NUL_BYTE              (embedded 0x00)
//   2  ERR_BARE_CR               (bare \r not followed by \n)
//   3  ERR_BAD_UTF8              (invalid UTF-8 sequence)
//   4  ERR_UNCLOSED_QUOTE        (EOF inside quoted field)
//   5  ERR_BAD_QUOTE_AFTER_TEXT  (" inside unquoted field)
//   6  ERR_BAD_CHAR_AFTER_QUOTE  (unexpected char after closing ")
//   7  ERR_COL_MISMATCH          (inconsistent column count across rows)
//   8  ERR_MAX_ROWS              (row count > max_rows = 16)
//   9  ERR_MAX_COLS              (col count > max_cols = 12)
//   10 ERR_MAX_FIELD_LEN         (field byte len > max_field_len = 64)
//   11 ERR_MAX_DOC_LEN           (doc len > max_doc_len = 256)
//   12 ERR_FORMULA_INJECTION     (CWE-1236 formula payload in strict reject mode)
//
// State layout (s[1024..1060]):
//   1024 err_code        1025 doc_len         1026 pos             1027 delim
//   1028 formula_mode    1029 max_rows        1030 max_cols        1031 max_field_len
//   1032 max_doc_len     1033 row_count       1034 expected_cols   1035 cur_cols
//   1036 in_quote        1037 field_len       1038 needs_quote     1039 is_formula
//   1040 formula_count   1041 out_len         1042 utf8_rem        1043 utf8_b0
//   1044 parsed_ok       1045 doc_done        1046 field_quoted    1047 after_quote
//   1048 row_done        1049 total_fields    1050 field_done      1051 num_state
//   1052 num_digits      1053 num_dots        1054 out_pos_tmp     1055 row_end_kind
//   (row_end_kind: 0=delim, 1=LF, 2=CRLF, 3=EOF)
//
// Buffers:
//   s[0..511]:     input CSV/TSV bytes (1 byte per i32 word)
//   s[512..1023]:  canonical serialized / sanitized RFC 4180 output bytes
//   s[1600..1727]: current unescaped field staging buffer
// ---------------------------------------------------------------------------

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn init_state(s:ints, dlen:int, delim:int, fmode:int) -> ints =
  w(w(w(w(w(w(w(w(zero_range(s, 1024, 36), 1025, dlen), 1027, delim), 1028, fmode), 1029, 16), 1030, 12), 1031, 64), 1032, 256), 1024, 0);

// ---------------------------------------------------------------------------
// Pre-flight validator: doc_len, NUL, bare CR, strict UTF-8
// ---------------------------------------------------------------------------
fn is_cont(b:int) -> int = (b >= 128 && b <= 191) ? 1 : 0;

fn utf8_check_cont(s:ints, b:int) -> ints =
  let rem = r(s, 1042) in
  let b0 = r(s, 1043) in
  is_cont(b) == 0 ? set_err(s, 3) :
  (b0 == 224 && rem == 2 && b < 160) ? set_err(s, 3) :
  (b0 == 237 && rem == 2 && b >= 160) ? set_err(s, 3) :
  (b0 == 240 && rem == 3 && b < 144) ? set_err(s, 3) :
  (b0 == 244 && rem == 3 && b >= 144) ? set_err(s, 3) :
  w(s, 1042, rem - 1);

fn utf8_check_lead(s:ints, b:int) -> ints =
  b < 128 ? s :
  (b >= 194 && b <= 223) ? w(w(s, 1042, 1), 1043, b) :
  (b >= 224 && b <= 239) ? w(w(s, 1042, 2), 1043, b) :
  (b >= 240 && b <= 244) ? w(w(s, 1042, 3), 1043, b) :
  set_err(s, 3);

fn preflight_byte(s:ints, i:int, b:int, dlen:int) -> ints =
  b == 0 ? set_err(s, 1) :
  (b == 13 && (i + 1 >= dlen || (r(s, i + 1) & 255) != 10)) ? set_err(s, 2) :
  r(s, 1042) > 0 ? utf8_check_cont(s, b) :
  utf8_check_lead(s, b);

fn preflight_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  preflight_byte(s, i, r(s, i) & 255, r(s, 1025));

fn preflight_done(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1042) != 0) ? set_err(s, 3) : s;

fn preflight(s:ints) -> ints =
  let dlen = r(s, 1025) in
  dlen > r(s, 1032) ? set_err(s, 11) :
  preflight_done(iterate(preflight_step, dlen, s, 0));

// ---------------------------------------------------------------------------
// Formula injection detection (CWE-1236) with safe signed number allowlist
// Dangerous leading chars: '='(61), '+'(43), '-'(45), '@'(64), '\t'(9), '\r'(13)
// Safe signed number: ^[+-][0-9]+(\.[0-9]+)?$
// ---------------------------------------------------------------------------
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn num_check_step(s:ints, i:int, dummy:int) -> ints =
  (i == 0 || r(s, 1051) == 0) ? s :
  let c = r(s, 1600 + i) & 255 in
  is_digit(c) == 1 ? w(s, 1052, r(s, 1052) + 1) :
  (c == 46 && r(s, 1053) == 0 && r(s, 1052) > 0) ?
    w(w(s, 1053, 1), 1052, 0) :
  w(s, 1051, 0);

fn check_safe_signed_num_done(s:ints) -> ints =
  (r(s, 1051) == 1 && r(s, 1052) > 0) ?
    w(s, 1039, 0) :
  w(s, 1039, 1);

fn check_safe_signed_num(s:ints, flen:int) -> ints =
  check_safe_signed_num_done(iterate(num_check_step, flen, w(w(w(s, 1051, 1), 1052, 0), 1053, 0), 0));

fn detect_formula(s:ints) -> ints =
  let flen = r(s, 1037) in
  flen == 0 ? w(s, 1039, 0) :
  let c0 = r(s, 1600) & 255 in
  (c0 == 61 || c0 == 64 || c0 == 9 || c0 == 13) ? w(s, 1039, 1) :
  (c0 == 43 || c0 == 45) ? check_safe_signed_num(s, flen) :
  w(s, 1039, 0);

// ---------------------------------------------------------------------------
// Canonical RFC 4180 field serializer (writes to s[512..1023])
// ---------------------------------------------------------------------------
fn emit_byte(s:ints, b:int) -> ints =
  let op = r(s, 1041) in
  op >= 511 ? s : w(w(s, 512 + op, b & 255), 1041, op + 1);

fn emit_field_char_step(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, 1600 + i) & 255 in
  c == 34 ? emit_byte(emit_byte(s, 34), 34) : emit_byte(s, c);

fn emit_field_body(s:ints, flen:int, add_apos:int) -> ints =
  iterate(emit_field_char_step, flen, add_apos == 1 ? emit_byte(s, 39) : s, 0);

fn emit_field_end(s:ints, needs_q:int) -> ints =
  needs_q == 1 ? emit_byte(s, 34) : s;

fn emit_field_sep(s:ints, end_kind:int) -> ints =
  end_kind == 0 ? emit_byte(s, r(s, 1027)) :
  (end_kind == 1 || end_kind == 2) ? emit_byte(s, 10) : s;

fn emit_current_field(s:ints) -> ints =
  let flen = r(s, 1037) in
  let needs_q = r(s, 1038) in
  let is_f = r(s, 1039) in
  let fmode = r(s, 1028) in
  let add_apos = (is_f == 1 && fmode == 2) ? 1 : 0 in
  let q = (needs_q == 1) ? 1 : 0 in
  emit_field_sep(emit_field_end(emit_field_body(q == 1 ? emit_byte(s, 34) : s, flen, add_apos), q), r(s, 1055));

fn apply_formula_policy(s:ints) -> ints =
  let is_f = r(s, 1039) in
  let fmode = r(s, 1028) in
  (is_f == 1 && fmode == 1) ? set_err(s, 12) :
  (is_f == 1 && fmode == 2) ? emit_current_field(w(s, 1040, r(s, 1040) + 1)) :
  emit_current_field(s);

fn finalize_field(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  apply_formula_policy(detect_formula(s));

// ---------------------------------------------------------------------------
// RFC 4180 field reader (quoted & unquoted, staging into s[1600..1727])
// ---------------------------------------------------------------------------
fn stage_byte(s:ints, c:int) -> ints =
  let fl = r(s, 1037) in
  fl >= r(s, 1031) ? set_err(s, 10) :
  let delim = r(s, 1027) in
  let nq = (c == delim || c == 34 || c == 10 || c == 13) ? 1 : r(s, 1038) in
  w(w(w(s, 1600 + fl, c), 1037, fl + 1), 1038, nq);

fn quoted_step_char(s:ints, c:int, p:int, dlen:int) -> ints =
  r(s, 1047) == 1 ? quoted_after_close(s, c, p, dlen) :
  c == 34 ? quoted_saw_quote(s, p, dlen) :
  stage_byte(w(s, 1026, p + 1), c);

fn quoted_saw_quote(s:ints, p:int, dlen:int) -> ints =
  (p + 1 < dlen && (r(s, p + 1) & 255) == 34) ?
    stage_byte(w(s, 1026, p + 2), 34) :
  w(w(s, 1026, p + 1), 1047, 1);

fn quoted_after_close(s:ints, c:int, p:int, dlen:int) -> ints =
  c == r(s, 1027) ? w(w(w(s, 1026, p + 1), 1055, 0), 1050, 1) :
  c == 10 ? w(w(w(s, 1026, p + 1), 1055, 1), 1050, 1) :
  (c == 13 && p + 1 < dlen && (r(s, p + 1) & 255) == 10) ? w(w(w(s, 1026, p + 2), 1055, 2), 1050, 1) :
  set_err(s, 6);

fn quoted_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1050) == 1) ? s :
  let p = r(s, 1026) in
  let dlen = r(s, 1025) in
  p >= dlen ?
    (r(s, 1047) == 1 ? w(w(s, 1055, 3), 1050, 1) : set_err(s, 4)) :
  quoted_step_char(s, r(s, p) & 255, p, dlen);

fn unquoted_step_char(s:ints, c:int, p:int, dlen:int) -> ints =
  c == 34 ? set_err(s, 5) :
  c == r(s, 1027) ? w(w(w(s, 1026, p + 1), 1055, 0), 1050, 1) :
  c == 10 ? w(w(w(s, 1026, p + 1), 1055, 1), 1050, 1) :
  (c == 13 && p + 1 < dlen && (r(s, p + 1) & 255) == 10) ? w(w(w(s, 1026, p + 2), 1055, 2), 1050, 1) :
  stage_byte(w(s, 1026, p + 1), c);

fn unquoted_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1050) == 1) ? s :
  let p = r(s, 1026) in
  let dlen = r(s, 1025) in
  p >= dlen ? w(w(s, 1055, 3), 1050, 1) :
  unquoted_step_char(s, r(s, p) & 255, p, dlen);

fn read_field_body(s:ints, is_q:int) -> ints =
  is_q == 1 ?
    iterate(quoted_step, 128, w(w(s, 1026, r(s, 1026) + 1), 1047, 0), 0) :
  iterate(unquoted_step, 128, s, 0);

fn read_field_done(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1050) == 0) ? set_err(s, 10) :
  finalize_field(s);

fn read_one_field(s:ints) -> ints =
  let p = r(s, 1026) in
  let dlen = r(s, 1025) in
  let is_q = (p < dlen && (r(s, p) & 255) == 34) ? 1 : 0 in
  read_field_done(read_field_body(w(w(w(w(w(s, 1037, 0), 1038, 0), 1039, 0), 1050, 0), 1046, is_q), is_q));

// ---------------------------------------------------------------------------
// Row & Document driver
// ---------------------------------------------------------------------------
fn after_field_in_row(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let cc = r(s, 1035) + 1 in
  cc > r(s, 1030) ? set_err(s, 9) :
  let ek = r(s, 1055) in
  w(w(w(s, 1035, cc), 1049, r(s, 1049) + 1), 1048, ek != 0 ? 1 : 0);

fn row_field_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1048) == 1) ? s :
  after_field_in_row(read_one_field(s));

fn finish_row(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let rc = r(s, 1033) + 1 in
  rc > r(s, 1029) ? set_err(s, 8) :
  let cc = r(s, 1035) in
  let exp = r(s, 1034) in
  (rc > 1 && cc != exp) ? set_err(s, 7) :
  let eof_now = (r(s, 1026) >= r(s, 1025) && r(s, 1055) != 0) ? 1 : 0 in
  w(w(w(s, 1033, rc), 1034, rc == 1 ? cc : exp), 1045, eof_now);

fn doc_row_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) == 1) ? s :
  r(s, 1026) >= r(s, 1025) ? w(s, 1045, 1) :
  finish_row(iterate(row_field_step, 16, w(w(s, 1035, 0), 1048, 0), 0));

fn run_after_preflight(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1025) == 0 ? w(s, 1044, 1) :
  finalize_doc(iterate(doc_row_step, 20, s, 0));

fn finalize_doc(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1044, 1);

fn run_csv(s:ints, dlen:int, delim:int, fmode:int) -> ints =
  run_after_preflight(preflight(init_state(s, dlen, delim, fmode)));

fn chk_01_d(s:ints) -> ints = rec(s, 1, (r(s, 1024) == 0 && r(s, 1033) == 2 && r(s, 1034) == 3) ? 1 : 0);
fn chk_01(s:ints) -> ints = chk_01_d(run_csv(wb4(wb4(wb4(s, 0, 97, 44, 98, 44), 4, 99, 10, 49, 44), 8, 50, 44, 51, 10), 12, 44, 1));
fn chk_02_d(s:ints) -> ints = rec(s, 2, (r(s, 1024) == 0 && r(s, 1033) == 2 && r(s, 1034) == 2) ? 1 : 0);
fn chk_02(s:ints) -> ints = chk_02_d(run_csv(wb2(wb4(wb4(s, 0, 97, 44, 98, 13), 4, 10, 49, 44, 50), 8, 13, 10), 10, 44, 1));
fn chk_03_d(s:ints) -> ints = rec(s, 3, (r(s, 1024) == 0 && r(s, 1033) == 2 && r(s, 1034) == 2) ? 1 : 0);
fn chk_03(s:ints) -> ints = chk_03_d(run_csv(wb3(wb4(s, 0, 97, 44, 98, 10), 4, 49, 44, 50), 7, 44, 1));
fn chk_04_d(s:ints) -> ints = rec(s, 4, (r(s, 1024) == 0 && r(s, 1033) == 2 && r(s, 1034) == 3) ? 1 : 0);
fn chk_04(s:ints) -> ints = chk_04_d(run_csv(wb(wb4(wb4(s, 0, 97, 44, 98, 44), 4, 10, 49, 44, 50), 8, 44), 9, 44, 1));
fn chk_05_d(s:ints) -> ints = rec(s, 5, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_05(s:ints) -> ints = chk_05_d(run_csv(wb4(wb4(s, 0, 34, 97, 44, 98), 4, 34, 44, 99, 10), 8, 44, 1));
fn chk_06_d(s:ints) -> ints = rec(s, 6, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_06(s:ints) -> ints = chk_06_d(run_csv(wb(wb4(wb4(s, 0, 34, 97, 34, 34), 4, 98, 34, 44, 99), 8, 10), 9, 44, 1));
fn chk_07_d(s:ints) -> ints = rec(s, 7, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_07(s:ints) -> ints = chk_07_d(run_csv(wb(wb4(wb4(wb4(wb4(s, 0, 34, 108, 105, 110), 4, 101, 49, 10, 108), 8, 105, 110, 101, 50), 12, 34, 44, 111, 107), 16, 10), 17, 44, 1));
fn chk_08_d(s:ints) -> ints = rec(s, 8, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_08(s:ints) -> ints = chk_08_d(run_csv(wb2(wb4(wb4(wb4(wb4(s, 0, 34, 108, 105, 110), 4, 101, 49, 13, 10), 8, 108, 105, 110, 101), 12, 50, 34, 44, 111), 16, 107, 10), 18, 44, 1));
fn chk_09_d(s:ints) -> ints = rec(s, 9, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_09(s:ints) -> ints = chk_09_d(run_csv(wb(wb4(s, 0, 195, 169, 44, 97), 4, 10), 5, 44, 1));
fn chk_10_d(s:ints) -> ints = rec(s, 10, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_10(s:ints) -> ints = chk_10_d(run_csv(wb2(wb4(s, 0, 226, 130, 172, 44), 4, 97, 10), 6, 44, 1));
fn chk_11_d(s:ints) -> ints = rec(s, 11, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1034) == 2) ? 1 : 0);
fn chk_11(s:ints) -> ints = chk_11_d(run_csv(wb3(wb4(s, 0, 240, 159, 152, 128), 4, 44, 97, 10), 7, 44, 1));
fn chk_12_d(s:ints) -> ints = rec(s, 12, (r(s, 1024) == 0 && r(s, 1033) == 2 && r(s, 1034) == 3) ? 1 : 0);
fn chk_12(s:ints) -> ints = chk_12_d(run_csv(wb4(wb4(wb4(s, 0, 97, 9, 98, 9), 4, 99, 10, 49, 9), 8, 50, 9, 51, 10), 12, 9, 1));
fn chk_13_d(s:ints) -> ints = rec(s, 13, (r(s, 1024) == 0 && r(s, 1040) == 0) ? 1 : 0);
fn chk_13(s:ints) -> ints = chk_13_d(run_csv(wb3(wb4(s, 0, 45, 52, 50, 44), 4, 111, 107, 10), 7, 44, 1));
fn chk_14_d(s:ints) -> ints = rec(s, 14, (r(s, 1024) == 0 && r(s, 1040) == 0) ? 1 : 0);
fn chk_14(s:ints) -> ints = chk_14_d(run_csv(wb(wb4(wb4(s, 0, 43, 51, 46, 49), 4, 52, 44, 111, 107), 8, 10), 9, 44, 1));
fn chk_15_d(s:ints) -> ints = rec(s, 15, (r(s, 1024) == 0 && r(s, 1040) == 0) ? 1 : 0);
fn chk_15(s:ints) -> ints = chk_15_d(run_csv(wb2(wb4(wb4(s, 0, 45, 48, 46, 48), 4, 48, 49, 44, 111), 8, 107, 10), 10, 44, 1));
fn chk_16_d(s:ints) -> ints = rec(s, 16, (r(s, 1024) == 0 && r(s, 1040) == 1 && r(s, 1041) == 6 && r(s, 512) == 39 && r(s, 513) == 61 && r(s, 514) == 49 && r(s, 515) == 43 && r(s, 516) == 49 && r(s, 517) == 10) ? 1 : 0);
fn chk_16(s:ints) -> ints = chk_16_d(run_csv(wb(wb4(s, 0, 61, 49, 43, 49), 4, 10), 5, 44, 2));
fn chk_17_d(s:ints) -> ints = rec(s, 17, (r(s, 1024) == 0 && r(s, 1040) == 1 && r(s, 1041) == 10 && r(s, 512) == 39 && r(s, 513) == 64 && r(s, 514) == 83 && r(s, 515) == 85 && r(s, 516) == 77 && r(s, 517) == 40 && r(s, 518) == 65 && r(s, 519) == 49 && r(s, 520) == 41 && r(s, 521) == 10) ? 1 : 0);
fn chk_17(s:ints) -> ints = chk_17_d(run_csv(wb(wb4(wb4(s, 0, 64, 83, 85, 77), 4, 40, 65, 49, 41), 8, 10), 9, 44, 2));
fn chk_18_d(s:ints) -> ints = rec(s, 18, (r(s, 1024) == 0 && r(s, 1040) == 0 && r(s, 1041) == 5 && r(s, 512) == 45 && r(s, 513) == 49 && r(s, 514) == 48 && r(s, 515) == 48 && r(s, 516) == 10) ? 1 : 0);
fn chk_18(s:ints) -> ints = chk_18_d(run_csv(wb(wb4(s, 0, 45, 49, 48, 48), 4, 10), 5, 44, 2));
fn chk_19_d(s:ints) -> ints = rec(s, 19, (r(s, 1024) == 0 && r(s, 1041) == 13 && r(s, 512) == 34 && r(s, 513) == 97 && r(s, 514) == 44 && r(s, 515) == 98 && r(s, 516) == 34 && r(s, 517) == 44 && r(s, 518) == 34 && r(s, 519) == 99 && r(s, 520) == 34 && r(s, 521) == 34 && r(s, 522) == 100 && r(s, 523) == 34 && r(s, 524) == 10) ? 1 : 0);
fn chk_19(s:ints) -> ints = chk_19_d(run_csv(wb(wb4(wb4(wb4(s, 0, 34, 97, 44, 98), 4, 34, 44, 34, 99), 8, 34, 34, 100, 34), 12, 10), 13, 44, 1));
fn chk_20_d(s:ints) -> ints = rec(s, 20, (r(s, 1024) == 0 && r(s, 1033) == 0 && r(s, 1044) == 1) ? 1 : 0);
fn chk_20(s:ints) -> ints = chk_20_d(run_csv(s, 0, 44, 1));
fn chk_21(s:ints) -> ints = rec_err(run_csv(wb4(s, 0, 97, 0, 98, 10), 4, 44, 1), 21, 1);
fn chk_22(s:ints) -> ints = rec_err(run_csv(wb4(s, 0, 97, 13, 98, 10), 4, 44, 1), 22, 2);
fn chk_23(s:ints) -> ints = rec_err(run_csv(wb2(wb4(s, 0, 34, 97, 13, 98), 4, 34, 10), 6, 44, 1), 23, 2);
fn chk_24(s:ints) -> ints = rec_err(run_csv(wb2(s, 0, 128, 10), 2, 44, 1), 24, 3);
fn chk_25(s:ints) -> ints = rec_err(run_csv(wb3(s, 0, 192, 175, 10), 3, 44, 1), 25, 3);
fn chk_26(s:ints) -> ints = rec_err(run_csv(wb3(s, 0, 226, 130, 10), 3, 44, 1), 26, 3);
fn chk_27(s:ints) -> ints = rec_err(run_csv(wb4(s, 0, 237, 160, 128, 10), 4, 44, 1), 27, 3);
fn chk_28(s:ints) -> ints = rec_err(run_csv(wb(wb4(s, 0, 244, 144, 128, 128), 4, 10), 5, 44, 1), 28, 3);
fn chk_29(s:ints) -> ints = rec_err(run_csv(wb4(s, 0, 34, 97, 98, 99), 4, 44, 1), 29, 4);
fn chk_30(s:ints) -> ints = rec_err(run_csv(wb4(wb4(s, 0, 97, 98, 34, 99), 4, 100, 44, 101, 10), 8, 44, 1), 30, 5);
fn chk_31(s:ints) -> ints = rec_err(run_csv(wb3(wb4(s, 0, 34, 97, 34, 120), 4, 44, 98, 10), 7, 44, 1), 31, 6);
fn chk_32(s:ints) -> ints = rec_err(run_csv(wb2(wb4(wb4(s, 0, 97, 44, 98, 44), 4, 99, 10, 49, 44), 8, 50, 10), 10, 44, 1), 32, 7);
fn chk_33(s:ints) -> ints = rec_err(run_csv(wb2(wb4(wb4(s, 0, 97, 44, 98, 10), 4, 49, 44, 50, 44), 8, 51, 10), 10, 44, 1), 33, 7);
fn fill_17_rows(s:ints, i:int, base:int) -> ints = wb2(s, base + i * 2, 120, 10);
fn chk_34(s:ints) -> ints = rec_err(run_csv(iterate(fill_17_rows, 17, s, 0), 34, 44, 1), 34, 8);
fn fill_13_cols(s:ints, i:int, base:int) -> ints = wb2(s, base + i * 2, 97, 44);
fn chk_35(s:ints) -> ints = rec_err(run_csv(wb(iterate(fill_13_cols, 12, s, 0), 24, 97), 25, 44, 1), 35, 9);
fn fill_65_a(s:ints, i:int, base:int) -> ints = wb(s, base + i, 97);
fn chk_36(s:ints) -> ints = rec_err(run_csv(wb(iterate(fill_65_a, 65, s, 0), 65, 10), 66, 44, 1), 36, 10);
fn chk_37(s:ints) -> ints = rec_err(run_csv(s, 257, 44, 1), 37, 11);
fn chk_38(s:ints) -> ints = rec_err(run_csv(wb3(wb4(wb4(wb4(wb4(s, 0, 61, 67, 77, 68), 4, 124, 39, 32, 47), 8, 67, 32, 99, 97), 12, 108, 99, 39, 33), 16, 65, 48, 10), 19, 44, 1), 38, 12);
fn chk_39(s:ints) -> ints = rec_err(run_csv(wb3(wb4(wb4(wb4(wb4(s, 0, 43, 67, 77, 68), 4, 124, 39, 32, 47), 8, 67, 32, 99, 97), 12, 108, 99, 39, 33), 16, 65, 48, 10), 19, 44, 1), 39, 12);
fn chk_40(s:ints) -> ints = rec_err(run_csv(wb(wb4(s, 0, 45, 49, 43, 49), 4, 10), 5, 44, 1), 40, 12);
fn chk_41(s:ints) -> ints = rec_err(run_csv(wb2(wb4(wb4(s, 0, 64, 83, 85, 77), 4, 40, 49, 43, 49), 8, 41, 10), 10, 44, 1), 41, 12);
fn chk_42(s:ints) -> ints = rec_err(run_csv(wb4(wb4(s, 0, 34, 9, 61, 49), 4, 43, 49, 34, 10), 8, 44, 1), 42, 12);

fn run_group_a(s:ints) -> ints = chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))))));
fn run_group_b(s:ints) -> ints = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))))))))))))));

fn finalize_all(s:ints, a_ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let g_ok = (passed - (a_ok == 1 ? 20 : 0)) == 22 ? 1 : 0 in
  let all_ok = (passed == total && total == 42) ? 1 : 0 in
  // magic 0x43535647 = "CSVG" = 1129534023
  w(w(w(w(w(s, 7936, all_ok), 7940, a_ok), 7941, g_ok), 7942, 1), 7943, 1129534023);

fn run_after_a(s:ints) -> ints =
  let a_ok = r(s, 7937) == 20 ? 1 : 0 in
  finalize_all(run_group_b(s), a_ok);

fn main(s:ints) -> ints =
  run_after_a(run_group_a(zero_range(s, 7936, 48)));

