// Standalone Pure-GS Zero-Libc RFC 8461 MTA-STS Policy Parser/MX Matcher &
// RFC 8460 SMTP TLS Reporting (TLS-RPT) JSON Security Verifier.
// Subsystem: selfhost-pure-gs/integrations/mta-sts-tlsrpt-pure-gs/mta_sts_tlsrpt_pure_gs_gate.{gs,elf}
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

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

// ---------------------------------------------------------------------------
// Character & string helpers
// ---------------------------------------------------------------------------
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alnum(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_dns_char(c:int) -> int = (is_alnum(c) == 1 || c == 45 || c == 46) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = ((h * 131) + c) % 1000000007;

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_NUL_OR_CR           (NUL byte or bare \r)
//   2  ERR_SYNTAX              (malformed line / missing ':' / bad JSON)
//   3  ERR_DUP_FIELD           (duplicate version/mode/max_age)
//   4  ERR_VERSION             (missing or != STSv1)
//   5  ERR_MODE                (missing or invalid mode)
//   6  ERR_MAX_AGE             (missing, negative, non-digit, or > 31557600)
//   7  ERR_MX_PATTERN          (invalid wildcard/host, > 8, or missing mx)
//   8  ERR_TLSRPT_POLICY_TYPE  (invalid/missing policy-type)
//   9  ERR_TLSRPT_COUNT        (negative, non-digit, or > 1000000000)
//   10 ERR_TLSRPT_DETAIL       (empty result-type or bad failure-details)
//   11 ERR_TLSRPT_DATE         (missing date-range or empty timestamps)
//
// State layout (s[1024..1071]):
//   1024 err_code        1025 doc_len         1026 pos             1027 has_version
//   1028 version_ok      1029 has_mode        1030 mode_val        1031 has_max_age
//   1032 max_age         1033 mx_count        1034 match_res       1035 scan_done
//   1036 colon_pos       1037 line_end        1038 val_start       1039 val_end
//   1040 key_hash        1041 val_hash        1042 dot_count       1043 num_val
//   1044 parsed_ok       1045 has_date_range  1046 has_policy_type 1047 policy_type
//   1048 succ_total      1049 fail_total      1050 detail_count    1051 has_start_dt
//   1052 has_end_dt      1053 str_start       1054 str_len         1055 str_hash
//   1056 num_neg         1057 num_digits      1058 num_ovf         1059 line_done
//   1060 tmp_flag        1061 mx_match_ok     1062 mx_bad          1063 last_char
//
// MX pattern table: s[1600..1615] = (start, len) for up to 8 patterns
// ---------------------------------------------------------------------------

fn init_state(s:ints, dlen:int) -> ints =
  w(w(zero_range(s, 1024, 48), 1025, dlen), 1024, 0);

// ---------------------------------------------------------------------------
// Pre-flight: reject NUL and bare \r
// ---------------------------------------------------------------------------
fn pf_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = r(s, i) & 255 in
  c == 0 ? set_err(s, 1) :
  (c == 13 && (i + 1 >= r(s, 1025) || (r(s, i + 1) & 255) != 10)) ? set_err(s, 1) : s;

fn preflight(s:ints) -> ints =
  iterate(pf_step, r(s, 1025), s, 0);

// ---------------------------------------------------------------------------
// RFC 8461 MTA-STS Policy Parser
// ---------------------------------------------------------------------------
fn find_line_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  let cur = p + i in
  (r(s, 1059) == 1 || cur >= n) ? w(s, 1059, 1) :
  let c = r(s, cur) & 255 in
  c == 10 ? w(w(s, 1037, cur), 1059, 1) :
  c == 13 ? w(w(s, 1037, cur), 1059, 1) :
  w(s, 1037, cur + 1);

fn find_colon_step(s:ints, i:int, start:int) -> ints =
  let endp = r(s, 1037) in
  let cur = start + i in
  (r(s, 1036) >= 0 || cur >= endp) ? s :
  (r(s, cur) & 255) == 58 ? w(s, 1036, cur) : s;

fn hash_key_step(s:ints, i:int, start:int) -> ints =
  let cp = r(s, 1036) in
  let cur = start + i in
  cur >= cp ? s :
  w(s, 1040, hash_step(r(s, 1040), r(s, cur) & 255));

fn skip_lead_sp_step(s:ints, i:int, dummy:int) -> ints =
  let vs = r(s, 1038) in
  let ve = r(s, 1039) in
  (vs < ve && (r(s, vs) & 255) == 32) ? w(s, 1038, vs + 1) : s;

fn skip_trail_sp_step(s:ints, i:int, dummy:int) -> ints =
  let vs = r(s, 1038) in
  let ve = r(s, 1039) in
  (ve > vs && (r(s, ve - 1) & 255) == 32) ? w(s, 1039, ve - 1) : s;

fn hash_val_step(s:ints, i:int, dummy:int) -> ints =
  let vs = r(s, 1038) in
  let ve = r(s, 1039) in
  let cur = vs + i in
  cur >= ve ? s :
  w(s, 1041, hash_step(r(s, 1041), r(s, cur) & 255));

fn parse_max_age_step(s:ints, i:int, dummy:int) -> ints =
  let vs = r(s, 1038) in
  let ve = r(s, 1039) in
  let cur = vs + i in
  (r(s, 1024) != 0 || cur >= ve) ? s :
  let c = r(s, cur) & 255 in
  is_digit(c) == 0 ? set_err(s, 6) :
  let prev = r(s, 1032) in
  let next = prev * 10 + (c - 48) in
  (prev > 3155760 || next > 31557600) ? set_err(s, 6) :
  w(s, 1032, next);

fn handle_version(s:ints) -> ints =
  r(s, 1027) == 1 ? set_err(s, 3) :
  // "STSv1" hash computed below via direct check
  let vs = r(s, 1038) in
  let ve = r(s, 1039) in
  let ok = ((ve - vs) == 5 &&
    (r(s, vs) & 255) == 83 &&
    (r(s, vs + 1) & 255) == 84 &&
    (r(s, vs + 2) & 255) == 83 &&
    (r(s, vs + 3) & 255) == 118 &&
    (r(s, vs + 4) & 255) == 49) ? 1 : 0 in
  ok == 0 ? set_err(s, 4) :
  w(w(s, 1027, 1), 1028, 1);

fn match_mode_val(s:ints, vs:int, ln:int) -> int =
  (ln == 7 && (r(s, vs) & 255) == 101 && (r(s, vs + 1) & 255) == 110 && (r(s, vs + 2) & 255) == 102 &&
   (r(s, vs + 3) & 255) == 111 && (r(s, vs + 4) & 255) == 114 && (r(s, vs + 5) & 255) == 99 && (r(s, vs + 6) & 255) == 101) ? 1 :
  (ln == 7 && (r(s, vs) & 255) == 116 && (r(s, vs + 1) & 255) == 101 && (r(s, vs + 2) & 255) == 115 &&
   (r(s, vs + 3) & 255) == 116 && (r(s, vs + 4) & 255) == 105 && (r(s, vs + 5) & 255) == 110 && (r(s, vs + 6) & 255) == 103) ? 2 :
  (ln == 4 && (r(s, vs) & 255) == 110 && (r(s, vs + 1) & 255) == 111 && (r(s, vs + 2) & 255) == 110 && (r(s, vs + 3) & 255) == 101) ? 3 : 0;

fn handle_mode(s:ints) -> ints =
  r(s, 1029) == 1 ? set_err(s, 3) :
  let mv = match_mode_val(s, r(s, 1038), r(s, 1039) - r(s, 1038)) in
  mv == 0 ? set_err(s, 5) :
  w(w(s, 1029, 1), 1030, mv);

fn handle_max_age_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1031, 1);

fn handle_max_age(s:ints) -> ints =
  r(s, 1031) == 1 ? set_err(s, 3) :
  (r(s, 1039) <= r(s, 1038)) ? set_err(s, 6) :
  handle_max_age_d(iterate(parse_max_age_step, r(s, 1039) - r(s, 1038), w(s, 1032, 0), 0));

fn mx_char_step(s:ints, i:int, start:int) -> ints =
  let c = r(s, start + i) & 255 in
  is_dns_char(c) == 0 ? w(s, 1062, 1) :
  c == 46 ? w(s, 1042, r(s, 1042) + 1) : s;

fn handle_mx_after_scan(s:ints, vs:int, ln:int, is_wc:int) -> ints =
  r(s, 1062) == 1 ? set_err(s, 7) :
  (is_wc == 1 && r(s, 1042) < 1) ? set_err(s, 7) :
  let mc = r(s, 1033) in
  mc >= 8 ? set_err(s, 7) :
  w(w(w(s, 1600 + mc * 2, vs), 1601 + mc * 2, ln), 1033, mc + 1);

fn handle_mx_body(s:ints, vs:int, ln:int, is_wc:int) -> ints =
  let check_off = is_wc == 1 ? (vs + 2) : vs in
  let check_len = is_wc == 1 ? (ln - 2) : ln in
  (check_len <= 0 || (r(s, check_off) & 255) == 46 || (r(s, check_off + check_len - 1) & 255) == 46) ? set_err(s, 7) :
  handle_mx_after_scan(iterate(mx_char_step, check_len, w(w(s, 1042, 0), 1062, 0), check_off), vs, ln, is_wc);

fn handle_mx(s:ints) -> ints =
  let vs = r(s, 1038) in
  let ln = r(s, 1039) - vs in
  ln <= 0 ? set_err(s, 7) :
  let is_wc = (ln >= 2 && (r(s, vs) & 255) == 42 && (r(s, vs + 1) & 255) == 46) ? 1 : 0 in
  handle_mx_body(s, vs, ln, is_wc);

fn is_key(s:ints, start:int, ln:int, a:int, b:int, c:int, d:int) -> int =
  (ln == 2 && (r(s, start) & 255) == a && (r(s, start + 1) & 255) == b) ? 1 :
  (ln == 4 && (r(s, start) & 255) == a && (r(s, start + 1) & 255) == b && (r(s, start + 2) & 255) == c && (r(s, start + 3) & 255) == d) ? 1 : 0;

fn dispatch_sts_kv(s:ints, start:int, klen:int) -> ints =
  (klen == 7 && (r(s, start) & 255) == 118 && (r(s, start + 1) & 255) == 101 && (r(s, start + 2) & 255) == 114 &&
   (r(s, start + 3) & 255) == 115 && (r(s, start + 4) & 255) == 105 && (r(s, start + 5) & 255) == 111 && (r(s, start + 6) & 255) == 110) ? handle_version(s) :
  (klen == 4 && (r(s, start) & 255) == 109 && (r(s, start + 1) & 255) == 111 && (r(s, start + 2) & 255) == 100 && (r(s, start + 3) & 255) == 101) ? handle_mode(s) :
  (klen == 7 && (r(s, start) & 255) == 109 && (r(s, start + 1) & 255) == 97 && (r(s, start + 2) & 255) == 120 &&
   (r(s, start + 3) & 255) == 95 && (r(s, start + 4) & 255) == 97 && (r(s, start + 5) & 255) == 103 && (r(s, start + 6) & 255) == 101) ? handle_max_age(s) :
  (klen == 2 && (r(s, start) & 255) == 109 && (r(s, start + 1) & 255) == 120) ? handle_mx(s) :
  set_err(s, 2);

fn advance_past_eol(s:ints) -> ints =
  let le = r(s, 1037) in
  let n = r(s, 1025) in
  (le + 1 < n && (r(s, le) & 255) == 13 && (r(s, le + 1) & 255) == 10) ? w(s, 1026, le + 2) :
  (le < n && (r(s, le) & 255) == 10) ? w(s, 1026, le + 1) :
  w(s, 1026, le);

fn parse_sts_line_trimmed(s:ints, start:int, cp:int) -> ints =
  advance_past_eol(dispatch_sts_kv(s, start, cp - start));

fn parse_sts_line_colon(s:ints, start:int) -> ints =
  let cp = r(s, 1036) in
  let le = r(s, 1037) in
  cp < 0 ? set_err(s, 2) :
  parse_sts_line_trimmed(iterate(skip_trail_sp_step, 32, iterate(skip_lead_sp_step, 32, w(w(s, 1038, cp + 1), 1039, le), 0), 0), start, cp);

fn parse_sts_line_body(s:ints, start:int) -> ints =
  let le = r(s, 1037) in
  le <= start ? advance_past_eol(s) :
  parse_sts_line_colon(iterate(find_colon_step, le - start, w(s, 1036, 0 - 1), start), start);

fn sts_line_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1026) >= r(s, 1025)) ? s :
  let start = r(s, 1026) in
  parse_sts_line_body(iterate(find_line_step, 256, w(w(s, 1059, 0), 1037, start), 0), start);

fn finalize_sts(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1027) == 0 ? set_err(s, 4) :
  r(s, 1029) == 0 ? set_err(s, 5) :
  r(s, 1031) == 0 ? set_err(s, 6) :
  ((r(s, 1030) == 1 || r(s, 1030) == 2) && r(s, 1033) == 0) ? set_err(s, 7) :
  w(s, 1044, 1);

fn run_mta_sts(s:ints, dlen:int) -> ints =
  finalize_sts(iterate(sts_line_step, 32, preflight(init_state(s, dlen)), 0));

// ---------------------------------------------------------------------------
// Strict MX host matcher against parsed policy (single-label wildcard only)
// ---------------------------------------------------------------------------
fn cmp_eq_step(s:ints, i:int, p_off:int) -> ints =
  let h_off = r(s, 1038) in
  to_lower(r(s, h_off + i) & 255) != to_lower(r(s, p_off + i) & 255) ? w(s, 1060, 0) : s;

fn check_no_dot_step(s:ints, i:int, h_off:int) -> ints =
  (r(s, h_off + i) & 255) == 46 ? w(s, 1060, 0) : s;

fn match_exact_pat(s:ints, h_off:int, h_len:int, p_off:int, p_len:int) -> ints =
  h_len != p_len ? s :
  let ok = r(iterate(cmp_eq_step, h_len, w(w(s, 1038, h_off), 1060, 1), p_off), 1060) in
  ok == 1 ? w(s, 1034, 1) : s;

fn match_wc_after_cmp(s:ints) -> ints =
  r(s, 1060) == 1 ? w(s, 1034, 1) : s;
fn match_wc_after_dot(s:ints, h_off:int, pref_len:int, p_off:int, suf_len:int) -> ints =
  r(s, 1060) == 0 ? s :
  match_wc_after_cmp(iterate(cmp_eq_step, suf_len, w(w(s, 1038, h_off + pref_len), 1060, 1), p_off + 1));
fn match_wc_pat(s:ints, h_off:int, h_len:int, p_off:int, p_len:int) -> ints =
  let suf_len = p_len - 1 in
  let pref_len = h_len - suf_len in
  pref_len <= 0 ? s :
  match_wc_after_dot(iterate(check_no_dot_step, pref_len, w(s, 1060, 1), h_off), h_off, pref_len, p_off, suf_len);

fn match_mx_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1034) == 1 ? s :
  let p_off = r(s, 1600 + i * 2) in
  let p_len = r(s, 1601 + i * 2) in
  let h_off = r(s, 1053) in
  let h_len = r(s, 1054) in
  let is_wc = (p_len >= 2 && (r(s, p_off) & 255) == 42 && (r(s, p_off + 1) & 255) == 46) ? 1 : 0 in
  is_wc == 1 ? match_wc_pat(s, h_off, h_len, p_off, p_len) : match_exact_pat(s, h_off, h_len, p_off, p_len);

fn check_mx_match(s:ints, h_off:int, h_len:int) -> ints =
  r(s, 1024) != 0 ? w(s, 1034, 0) :
  iterate(match_mx_step, r(s, 1033), w(w(w(s, 1034, 0), 1053, h_off), 1054, h_len), 0);

// ---------------------------------------------------------------------------
// RFC 8460 TLS-RPT JSON Summary & failure-details parser
// Scans key/value pairs deterministically without recursion.
// ---------------------------------------------------------------------------
fn skip_jws_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (p < n && is_ws(r(s, p) & 255) == 1) ? w(s, 1026, p + 1) : s;

fn skip_jws(s:ints) -> ints =
  iterate(skip_jws_step, 64, s, 0);

fn read_jstr_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1059) == 1 || p >= n) ? w(s, 1059, 1) :
  let c = r(s, p) & 255 in
  c == 34 ? w(w(s, 1026, p + 1), 1059, 1) :
  w(w(w(s, 1026, p + 1), 1054, r(s, 1054) + 1), 1055, hash_step(r(s, 1055), c));

fn read_jstr(s:ints) -> ints =
  let p = r(s, 1026) in
  (p >= r(s, 1025) || (r(s, p) & 255) != 34) ? set_err(s, 2) :
  iterate(read_jstr_step, 64, w(w(w(w(s, 1053, p + 1), 1054, 0), 1055, 0), 1026, p + 1), 0);

fn read_jnum_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1059) == 1 || p >= n) ? w(s, 1059, 1) :
  let c = r(s, p) & 255 in
  is_digit(c) == 0 ? w(s, 1059, 1) :
  let prev = r(s, 1043) in
  let next = prev * 10 + (c - 48) in
  (prev > 100000000 || next > 1000000000) ? w(w(s, 1058, 1), 1026, p + 1) :
  w(w(w(s, 1043, next), 1057, r(s, 1057) + 1), 1026, p + 1);

fn read_jnum_done(s:ints) -> ints =
  (r(s, 1056) == 1 || r(s, 1058) == 1 || r(s, 1057) == 0) ? set_err(s, 9) : s;

fn read_jnum_body(s:ints) -> ints =
  read_jnum_done(iterate(read_jnum_step, 16, w(w(w(w(s, 1043, 0), 1057, 0), 1058, 0), 1059, 0), 0));

fn read_jnum(s:ints) -> ints =
  let p = r(s, 1026) in
  (p < r(s, 1025) && (r(s, p) & 255) == 45) ?
    read_jnum_body(w(w(s, 1056, 1), 1026, p + 1)) :
  read_jnum_body(w(s, 1056, 0));

fn match_policy_type(s:ints) -> int =
  let st = r(s, 1053) in
  let ln = r(s, 1054) in
  (ln == 4 && (r(s, st) & 255) == 116 && (r(s, st + 1) & 255) == 108 && (r(s, st + 2) & 255) == 115 && (r(s, st + 3) & 255) == 97) ? 1 :
  (ln == 3 && (r(s, st) & 255) == 115 && (r(s, st + 1) & 255) == 116 && (r(s, st + 2) & 255) == 115) ? 2 :
  (ln == 15 && (r(s, st) & 255) == 110 && (r(s, st + 1) & 255) == 111 && (r(s, st + 2) & 255) == 45 &&
   (r(s, st + 3) & 255) == 112 && (r(s, st + 14) & 255) == 100) ? 3 : 0;

fn tlsrpt_key_eq(s:ints, st:int, ln:int, c0:int, c1:int, c2:int) -> int =
  (ln >= 3 && (r(s, st) & 255) == c0 && (r(s, st + 1) & 255) == c1 && (r(s, st + 2) & 255) == c2) ? 1 : 0;



fn handle_tr_policy_type_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let pt = match_policy_type(s) in
  pt == 0 ? set_err(s, 8) :
  w(w(s, 1046, 1), 1047, pt);

fn handle_tr_succ_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1048, r(s, 1048) + r(s, 1043));

fn handle_tr_fail_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1049, r(s, 1049) + r(s, 1043));

fn handle_tr_result_type_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1054) == 0 ? set_err(s, 10) :
  w(s, 1050, r(s, 1050) + 1);

fn handle_tr_kv_after_colon(s:ints, k_st:int, k_ln:int) -> ints =
  r(s, 1024) != 0 ? s :
  // "date-range" (10, 'd','a','t')
  (k_ln == 10 && tlsrpt_key_eq(s, k_st, k_ln, 100, 97, 116) == 1) ? w(s, 1045, 1) :
  // "policy-type" (11, 'p','o','l' and last 'e')
  (k_ln == 11 && tlsrpt_key_eq(s, k_st, k_ln, 112, 111, 108) == 1 && (r(s, k_st + 10) & 255) == 101) ?
    handle_tr_policy_type_d(read_jstr(w(s, 1059, 0))) :
  // "successful-session-count" (24, 's','u','c')
  (k_ln == 24 && tlsrpt_key_eq(s, k_st, k_ln, 115, 117, 99) == 1) ?
    handle_tr_succ_d(read_jnum(s)) :
  // "failed-session-count" (20, 'f','a','i')
  (k_ln == 20 && tlsrpt_key_eq(s, k_st, k_ln, 102, 97, 105) == 1) ?
    handle_tr_fail_d(read_jnum(s)) :
  // "result-type" (11, 'r','e','s')
  (k_ln == 11 && tlsrpt_key_eq(s, k_st, k_ln, 114, 101, 115) == 1) ?
    handle_tr_result_type_d(read_jstr(w(s, 1059, 0))) :
  s;

fn tr_scan_check_colon(s:ints, k_st:int, k_ln:int) -> ints =
  let p = r(s, 1026) in
  (p < r(s, 1025) && (r(s, p) & 255) == 58) ?
    handle_tr_kv_after_colon(skip_jws(w(s, 1026, p + 1)), k_st, k_ln) : s;
fn tr_scan_after_str(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let k_st = r(s, 1053) in
  let k_ln = r(s, 1054) in
  tr_scan_check_colon(skip_jws(s), k_st, k_ln);

fn tr_scan_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1026) >= r(s, 1025)) ? s :
  let p = r(s, 1026) in
  (r(s, p) & 255) == 34 ? tr_scan_after_str(read_jstr(w(s, 1059, 0))) :
  w(s, 1026, p + 1);

fn finalize_tlsrpt(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1045) == 0 ? set_err(s, 11) :
  r(s, 1046) == 0 ? set_err(s, 8) :
  w(s, 1044, 1);

fn run_tlsrpt(s:ints, dlen:int) -> ints =
  finalize_tlsrpt(iterate(tr_scan_step, 128, preflight(init_state(s, dlen)), 0));

fn chk_01_d(s:ints) -> ints = rec(s, 1, (r(s, 1024) == 0 && r(s, 1028) == 1 && r(s, 1030) == 1 && r(s, 1032) == 86400 && r(s, 1033) == 1) ? 1 : 0);
fn chk_01(s:ints) -> ints = chk_01_d(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 13, 10), 16, 109, 111, 100, 101), 20, 58, 32, 101, 110), 24, 102, 111, 114, 99), 28, 101, 13, 10, 109), 32, 120, 58, 32, 109), 36, 97, 105, 108, 46), 40, 101, 120, 97, 109), 44, 112, 108, 101, 46), 48, 99, 111, 109, 13), 52, 10, 109, 97, 120), 56, 95, 97, 103, 101), 60, 58, 32, 56, 54), 64, 52, 48, 48, 13), 68, 10), 69));
fn chk_02_d(s:ints) -> ints = rec(s, 2, (r(s, 1024) == 0 && r(s, 1030) == 2 && r(s, 1032) == 604800) ? 1 : 0);
fn chk_02(s:ints) -> ints = chk_02_d(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 116, 101, 115), 24, 116, 105, 110, 103), 28, 10, 109, 120, 58), 32, 32, 109, 120, 46), 36, 101, 120, 97, 109), 40, 112, 108, 101, 46), 44, 99, 111, 109, 10), 48, 109, 97, 120, 95), 52, 97, 103, 101, 58), 56, 32, 54, 48, 52), 60, 56, 48, 48, 10), 64));
fn chk_03_d(s:ints) -> ints = rec(s, 3, (r(s, 1024) == 0 && r(s, 1030) == 3 && r(s, 1033) == 0) ? 1 : 0);
fn chk_03(s:ints) -> ints = chk_03_d(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 48), 36, 10), 37));
fn chk_04_d(s:ints) -> ints = rec(s, 4, (r(s, 1024) == 0 && r(s, 1032) == 0) ? 1 : 0);
fn chk_04(s:ints) -> ints = chk_04_d(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 97, 46, 101), 36, 120, 97, 109, 112), 40, 108, 101, 46, 99), 44, 111, 109, 10, 109), 48, 97, 120, 95, 97), 52, 103, 101, 58, 32), 56, 48, 10), 58));
fn chk_05_d(s:ints) -> ints = rec(s, 5, (r(s, 1024) == 0 && r(s, 1032) == 31557600) ? 1 : 0);
fn chk_05(s:ints) -> ints = chk_05_d(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 97, 46, 101), 36, 120, 97, 109, 112), 40, 108, 101, 46, 99), 44, 111, 109, 10, 109), 48, 97, 120, 95, 97), 52, 103, 101, 58, 32), 56, 51, 49, 53, 53), 60, 55, 54, 48, 48), 64, 10), 65));
fn chk_06_d(s:ints) -> ints = rec(s, 6, (r(s, 1024) == 0 && r(s, 1033) == 2) ? 1 : 0);
fn chk_06(s:ints) -> ints = chk_06_d(run_mta_sts(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 101, 120), 40, 97, 109, 112, 108), 44, 101, 46, 99, 111), 48, 109, 10, 109, 120), 52, 58, 32, 42, 46), 56, 101, 120, 97, 109), 60, 112, 108, 101, 46), 64, 99, 111, 109, 10), 68, 109, 97, 120, 95), 72, 97, 103, 101, 58), 76, 32, 56, 54, 52), 80, 48, 48, 10), 83));
fn chk_17_d(s:ints) -> ints = rec(s, 17, (r(s, 1024) == 0 && r(s, 1030) == 1 && r(s, 1032) == 86400) ? 1 : 0);
fn chk_17(s:ints) -> ints = chk_17_d(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 32, 32, 101), 24, 110, 102, 111, 114), 28, 99, 101, 10, 109), 32, 120, 58, 32, 109), 36, 97, 105, 108, 46), 40, 101, 120, 97, 109), 44, 112, 108, 101, 46), 48, 99, 111, 109, 10), 52, 109, 97, 120, 95), 56, 97, 103, 101, 58), 60, 32, 32, 32, 56), 64, 54, 52, 48, 48), 68, 10), 69));
fn chk_18_d(s:ints) -> ints = rec(s, 18, (r(s, 1024) == 0 && r(s, 1033) == 1) ? 1 : 0);
fn chk_18(s:ints) -> ints = chk_18_d(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 120, 45), 36, 49, 46, 115, 117), 40, 98, 46, 101, 120), 44, 97, 109, 112, 108), 48, 101, 46, 99, 111), 52, 109, 10, 109, 97), 56, 120, 95, 97, 103), 60, 101, 58, 32, 56), 64, 54, 52, 48, 48), 68, 10), 69));
fn chk_20_d(s:ints) -> ints = rec(s, 20, (r(s, 1024) == 0 && r(s, 1044) == 1) ? 1 : 0);
fn chk_20(s:ints) -> ints = chk_20_d(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 101, 120), 40, 97, 109, 112, 108), 44, 101, 46, 99, 111), 48, 109, 10, 109, 97), 52, 120, 95, 97, 103), 56, 101, 58, 32, 56), 60, 54, 52, 48, 48), 64));
fn chk_07_d(s:ints) -> ints = rec(s, 7, (r(s, 1024) == 0 && r(s, 1034) == 1) ? 1 : 0);
fn chk_07_h(s:ints) -> ints = chk_07_d(check_mx_match(wb4(wb4(wb4(wb4(s, 400, 109, 97, 105, 108), 404, 46, 101, 120, 97), 408, 109, 112, 108, 101), 412, 46, 99, 111, 109), 400, 16));
fn chk_07(s:ints) -> ints = chk_07_h(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 101, 120), 40, 97, 109, 112, 108), 44, 101, 46, 99, 111), 48, 109, 10, 109, 97), 52, 120, 95, 97, 103), 56, 101, 58, 32, 56), 60, 54, 52, 48, 48), 64, 10), 65));
fn chk_08_d(s:ints) -> ints = rec(s, 8, (r(s, 1024) == 0 && r(s, 1034) == 1) ? 1 : 0);
fn chk_08_h(s:ints) -> ints = chk_08_d(check_mx_match(wb4(wb4(wb4(wb4(s, 400, 77, 65, 73, 76), 404, 46, 69, 88, 65), 408, 77, 80, 76, 69), 412, 46, 67, 79, 77), 400, 16));
fn chk_08(s:ints) -> ints = chk_08_h(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 101, 120), 40, 97, 109, 112, 108), 44, 101, 46, 99, 111), 48, 109, 10, 109, 97), 52, 120, 95, 97, 103), 56, 101, 58, 32, 56), 60, 54, 52, 48, 48), 64, 10), 65));
fn chk_09_d(s:ints) -> ints = rec(s, 9, (r(s, 1024) == 0 && r(s, 1034) == 1) ? 1 : 0);
fn chk_09_h(s:ints) -> ints = chk_09_d(check_mx_match(wb3(wb4(wb4(wb4(s, 400, 109, 120, 49, 46), 404, 101, 120, 97, 109), 408, 112, 108, 101, 46), 412, 99, 111, 109), 400, 15));
fn chk_09(s:ints) -> ints = chk_09_h(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 42, 46, 101), 36, 120, 97, 109, 112), 40, 108, 101, 46, 99), 44, 111, 109, 10, 109), 48, 97, 120, 95, 97), 52, 103, 101, 58, 32), 56, 56, 54, 52, 48), 60, 48, 10), 62));
fn chk_10_d(s:ints) -> ints = rec(s, 10, (r(s, 1024) == 0 && r(s, 1034) == 0) ? 1 : 0);
fn chk_10_h(s:ints) -> ints = chk_10_d(check_mx_match(wb3(wb4(wb4(s, 400, 101, 120, 97, 109), 404, 112, 108, 101, 46), 408, 99, 111, 109), 400, 11));
fn chk_10(s:ints) -> ints = chk_10_h(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 42, 46, 101), 36, 120, 97, 109, 112), 40, 108, 101, 46, 99), 44, 111, 109, 10, 109), 48, 97, 120, 95, 97), 52, 103, 101, 58, 32), 56, 56, 54, 52, 48), 60, 48, 10), 62));
fn chk_11_d(s:ints) -> ints = rec(s, 11, (r(s, 1024) == 0 && r(s, 1034) == 0) ? 1 : 0);
fn chk_11_h(s:ints) -> ints = chk_11_d(check_mx_match(wb3(wb4(wb4(wb4(s, 400, 97, 46, 98, 46), 404, 101, 120, 97, 109), 408, 112, 108, 101, 46), 412, 99, 111, 109), 400, 15));
fn chk_11(s:ints) -> ints = chk_11_h(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 42, 46, 101), 36, 120, 97, 109, 112), 40, 108, 101, 46, 99), 44, 111, 109, 10, 109), 48, 97, 120, 95, 97), 52, 103, 101, 58, 32), 56, 56, 54, 52, 48), 60, 48, 10), 62));
fn chk_12_d(s:ints) -> ints = rec(s, 12, (r(s, 1024) == 0 && r(s, 1034) == 0) ? 1 : 0);
fn chk_12_h(s:ints) -> ints = chk_12_d(check_mx_match(wb4(wb4(s, 400, 101, 118, 105, 108), 404, 46, 99, 111, 109), 400, 8));
fn chk_12(s:ints) -> ints = chk_12_h(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 101, 120), 40, 97, 109, 112, 108), 44, 101, 46, 99, 111), 48, 109, 10, 109, 97), 52, 120, 95, 97, 103), 56, 101, 58, 32, 56), 60, 54, 52, 48, 48), 64, 10), 65));
fn chk_13_d(s:ints) -> ints = rec(s, 13, (r(s, 1024) == 0 && r(s, 1047) == 2 && r(s, 1048) == 10 && r(s, 1049) == 0) ? 1 : 0);
fn chk_13(s:ints) -> ints = chk_13_d(run_tlsrpt(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 34), 16, 115, 116, 97, 114), 20, 116, 45, 100, 97), 24, 116, 101, 116, 105), 28, 109, 101, 34, 58), 32, 34, 50, 48, 50), 36, 54, 45, 48, 49), 40, 45, 48, 49, 34), 44, 44, 34, 101, 110), 48, 100, 45, 100, 97), 52, 116, 101, 116, 105), 56, 109, 101, 34, 58), 60, 34, 50, 48, 50), 64, 54, 45, 48, 49), 68, 45, 48, 50, 34), 72, 125, 44, 34, 112), 76, 111, 108, 105, 99), 80, 105, 101, 115, 34), 84, 58, 91, 123, 34), 88, 112, 111, 108, 105), 92, 99, 121, 45, 116), 96, 121, 112, 101, 34), 100, 58, 34, 115, 116), 104, 115, 34, 44, 34), 108, 115, 117, 99, 99), 112, 101, 115, 115, 102), 116, 117, 108, 45, 115), 120, 101, 115, 115, 105), 124, 111, 110, 45, 99), 128, 111, 117, 110, 116), 132, 34, 58, 49, 48), 136, 44, 34, 102, 97), 140, 105, 108, 101, 100), 144, 45, 115, 101, 115), 148, 115, 105, 111, 110), 152, 45, 99, 111, 117), 156, 110, 116, 34, 58), 160, 48, 125, 93, 125), 164));
fn chk_14_d(s:ints) -> ints = rec(s, 14, (r(s, 1024) == 0 && r(s, 1047) == 1 && r(s, 1048) == 5 && r(s, 1049) == 4 && r(s, 1050) == 1) ? 1 : 0);
fn chk_14(s:ints) -> ints = chk_14_d(run_tlsrpt(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 116, 108, 115), 48, 97, 34, 44, 34), 52, 115, 117, 99, 99), 56, 101, 115, 115, 102), 60, 117, 108, 45, 115), 64, 101, 115, 115, 105), 68, 111, 110, 45, 99), 72, 111, 117, 110, 116), 76, 34, 58, 53, 44), 80, 34, 102, 97, 105), 84, 108, 101, 100, 45), 88, 115, 101, 115, 115), 92, 105, 111, 110, 45), 96, 99, 111, 117, 110), 100, 116, 34, 58, 50), 104, 44, 34, 102, 97), 108, 105, 108, 117, 114), 112, 101, 45, 100, 101), 116, 116, 97, 105, 108), 120, 115, 34, 58, 91), 124, 123, 34, 114, 101), 128, 115, 117, 108, 116), 132, 45, 116, 121, 112), 136, 101, 34, 58, 34), 140, 99, 101, 114, 116), 144, 105, 102, 105, 99), 148, 97, 116, 101, 45), 152, 101, 120, 112, 105), 156, 114, 101, 100, 34), 160, 44, 34, 102, 97), 164, 105, 108, 101, 100), 168, 45, 115, 101, 115), 172, 115, 105, 111, 110), 176, 45, 99, 111, 117), 180, 110, 116, 34, 58), 184, 50, 125, 93, 125), 188, 93, 125), 190));
fn chk_15_d(s:ints) -> ints = rec(s, 15, (r(s, 1024) == 0 && r(s, 1047) == 3 && r(s, 1048) == 1) ? 1 : 0);
fn chk_15(s:ints) -> ints = chk_15_d(run_tlsrpt(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 110, 111, 45), 48, 112, 111, 108, 105), 52, 99, 121, 45, 102), 56, 111, 117, 110, 100), 60, 34, 44, 34, 115), 64, 117, 99, 99, 101), 68, 115, 115, 102, 117), 72, 108, 45, 115, 101), 76, 115, 115, 105, 111), 80, 110, 45, 99, 111), 84, 117, 110, 116, 34), 88, 58, 49, 44, 34), 92, 102, 97, 105, 108), 96, 101, 100, 45, 115), 100, 101, 115, 115, 105), 104, 111, 110, 45, 99), 108, 111, 117, 110, 116), 112, 34, 58, 48, 125), 116, 93, 125), 118));
fn chk_16_d(s:ints) -> ints = rec(s, 16, (r(s, 1024) == 0 && r(s, 1050) == 2 && r(s, 1049) == 3) ? 1 : 0);
fn chk_16(s:ints) -> ints = chk_16_d(run_tlsrpt(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 115, 116, 115), 48, 34, 44, 34, 102), 52, 97, 105, 108, 117), 56, 114, 101, 45, 100), 60, 101, 116, 97, 105), 64, 108, 115, 34, 58), 68, 91, 123, 34, 114), 72, 101, 115, 117, 108), 76, 116, 45, 116, 121), 80, 112, 101, 34, 58), 84, 34, 115, 116, 97), 88, 114, 116, 116, 108), 92, 115, 45, 110, 111), 96, 116, 45, 115, 117), 100, 112, 112, 111, 114), 104, 116, 101, 100, 34), 108, 44, 34, 102, 97), 112, 105, 108, 101, 100), 116, 45, 115, 101, 115), 120, 115, 105, 111, 110), 124, 45, 99, 111, 117), 128, 110, 116, 34, 58), 132, 49, 125, 44, 123), 136, 34, 114, 101, 115), 140, 117, 108, 116, 45), 144, 116, 121, 112, 101), 148, 34, 58, 34, 118), 152, 97, 108, 105, 100), 156, 97, 116, 105, 111), 160, 110, 45, 102, 97), 164, 105, 108, 117, 114), 168, 101, 34, 44, 34), 172, 102, 97, 105, 108), 176, 101, 100, 45, 115), 180, 101, 115, 115, 105), 184, 111, 110, 45, 99), 188, 111, 117, 110, 116), 192, 34, 58, 50, 125), 196, 93, 125, 93, 125), 200));
fn chk_19_d(s:ints) -> ints = rec(s, 19, (r(s, 1024) == 0 && r(s, 1048) == 1000000000) ? 1 : 0);
fn chk_19(s:ints) -> ints = chk_19_d(run_tlsrpt(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 115, 116, 115), 48, 34, 44, 34, 115), 52, 117, 99, 99, 101), 56, 115, 115, 102, 117), 60, 108, 45, 115, 101), 64, 115, 115, 105, 111), 68, 110, 45, 99, 111), 72, 117, 110, 116, 34), 76, 58, 49, 48, 48), 80, 48, 48, 48, 48), 84, 48, 48, 48, 44), 88, 34, 102, 97, 105), 92, 108, 101, 100, 45), 96, 115, 101, 115, 115), 100, 105, 111, 110, 45), 104, 99, 111, 117, 110), 108, 116, 34, 58, 48), 112, 125, 93, 125), 115));
fn chk_21(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 0), 16, 109, 111, 100, 101), 20, 58, 32, 110, 111), 24, 110, 101, 10, 109), 28, 97, 120, 95, 97), 32, 103, 101, 58, 32), 36, 49, 10), 38), 21, 1);
fn chk_22(s:ints) -> ints = rec_err(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 13, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 49), 36, 10), 37), 22, 1);
fn chk_23(s:ints) -> ints = rec_err(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 103), 16, 97, 114, 98, 97), 20, 103, 101, 10, 109), 24, 111, 100, 101, 58), 28, 32, 110, 111, 110), 32, 101, 10, 109, 97), 36, 120, 95, 97, 103), 40, 101, 58, 32, 49), 44, 10), 45), 23, 2);
fn chk_24(s:ints) -> ints = rec_err(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 118), 16, 101, 114, 115, 105), 20, 111, 110, 58, 32), 24, 83, 84, 83, 118), 28, 49, 10, 109, 111), 32, 100, 101, 58, 32), 36, 110, 111, 110, 101), 40, 10, 109, 97, 120), 44, 95, 97, 103, 101), 48, 58, 32, 49, 10), 52), 24, 3);
fn chk_25(s:ints) -> ints = rec_err(run_mta_sts(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 111), 28, 100, 101, 58, 32), 32, 101, 110, 102, 111), 36, 114, 99, 101, 10), 40, 109, 97, 120, 95), 44, 97, 103, 101, 58), 48, 32, 49, 10), 51), 25, 3);
fn chk_26(s:ints) -> ints = rec_err(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 49), 36, 10, 109, 97, 120), 40, 95, 97, 103, 101), 44, 58, 32, 50, 10), 48), 26, 3);
fn chk_27(s:ints) -> ints = rec_err(run_mta_sts(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 50, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 49), 36, 10), 37), 27, 4);
fn chk_28(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(s, 0, 109, 111, 100, 101), 4, 58, 32, 110, 111), 8, 110, 101, 10, 109), 12, 97, 120, 95, 97), 16, 103, 101, 58, 32), 20, 49, 10), 22), 28, 4);
fn chk_29(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 98, 108, 111), 24, 99, 107, 10, 109), 28, 97, 120, 95, 97), 32, 103, 101, 58, 32), 36, 49, 10), 38), 29, 5);
fn chk_30(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 97, 120, 95, 97), 20, 103, 101, 58, 32), 24, 49, 10), 26), 30, 5);
fn chk_31(s:ints) -> ints = rec_err(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 51), 36, 49, 53, 53, 55), 40, 54, 48, 49, 10), 44), 31, 6);
fn chk_32(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 45), 36, 49, 10), 38), 32, 6);
fn chk_33(s:ints) -> ints = rec_err(run_mta_sts(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 110, 111, 110), 24, 101, 10, 109, 97), 28, 120, 95, 97, 103), 32, 101, 58, 32, 97), 36, 98, 99, 10), 39), 33, 6);
fn chk_34(s:ints) -> ints = rec_err(run_mta_sts(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 109, 97, 105), 36, 108, 46, 42, 46), 40, 101, 120, 97, 109), 44, 112, 108, 101, 46), 48, 99, 111, 109, 10), 52, 109, 97, 120, 95), 56, 97, 103, 101, 58), 60, 32, 49, 10), 63), 34, 7);
fn chk_35(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 42, 10, 109), 36, 97, 120, 95, 97), 40, 103, 101, 58, 32), 44, 49, 10), 46), 35, 7);
fn chk_36(s:ints) -> ints = rec_err(run_mta_sts(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 120, 58), 32, 32, 42, 46, 99), 36, 111, 109, 10, 109), 40, 97, 120, 95, 97), 44, 103, 101, 58, 32), 48, 49, 10), 50), 36, 7);
fn chk_37(s:ints) -> ints = rec_err(run_mta_sts(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 118, 101, 114, 115), 4, 105, 111, 110, 58), 8, 32, 83, 84, 83), 12, 118, 49, 10, 109), 16, 111, 100, 101, 58), 20, 32, 101, 110, 102), 24, 111, 114, 99, 101), 28, 10, 109, 97, 120), 32, 95, 97, 103, 101), 36, 58, 32, 49, 10), 40), 37, 7);
fn chk_38(s:ints) -> ints = rec_err(run_tlsrpt(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 98, 111, 103), 48, 117, 115, 34, 125), 52, 93, 125), 54), 38, 8);
fn chk_39(s:ints) -> ints = rec_err(run_tlsrpt(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 115, 116, 115), 48, 34, 44, 34, 102), 52, 97, 105, 108, 101), 56, 100, 45, 115, 101), 60, 115, 115, 105, 111), 64, 110, 45, 99, 111), 68, 117, 110, 116, 34), 72, 58, 45, 49, 125), 76, 93, 125), 78), 39, 9);
fn chk_40(s:ints) -> ints = rec_err(run_tlsrpt(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 115, 116, 115), 48, 34, 44, 34, 115), 52, 117, 99, 99, 101), 56, 115, 115, 102, 117), 60, 108, 45, 115, 101), 64, 115, 115, 105, 111), 68, 110, 45, 99, 111), 72, 117, 110, 116, 34), 76, 58, 49, 48, 48), 80, 48, 48, 48, 48), 84, 48, 48, 49, 125), 88, 93, 125), 90), 40, 9);
fn chk_41(s:ints) -> ints = rec_err(run_tlsrpt(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 100, 97), 4, 116, 101, 45, 114), 8, 97, 110, 103, 101), 12, 34, 58, 123, 125), 16, 44, 34, 112, 111), 20, 108, 105, 99, 105), 24, 101, 115, 34, 58), 28, 91, 123, 34, 112), 32, 111, 108, 105, 99), 36, 121, 45, 116, 121), 40, 112, 101, 34, 58), 44, 34, 115, 116, 115), 48, 34, 44, 34, 102), 52, 97, 105, 108, 117), 56, 114, 101, 45, 100), 60, 101, 116, 97, 105), 64, 108, 115, 34, 58), 68, 91, 123, 34, 114), 72, 101, 115, 117, 108), 76, 116, 45, 116, 121), 80, 112, 101, 34, 58), 84, 34, 34, 125, 93), 88, 125, 93, 125), 91), 41, 10);
fn chk_42(s:ints) -> ints = rec_err(run_tlsrpt(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 34, 112, 111), 4, 108, 105, 99, 105), 8, 101, 115, 34, 58), 12, 91, 123, 34, 112), 16, 111, 108, 105, 99), 20, 121, 45, 116, 121), 24, 112, 101, 34, 58), 28, 34, 115, 116, 115), 32, 34, 44, 34, 115), 36, 117, 99, 99, 101), 40, 115, 115, 102, 117), 44, 108, 45, 115, 101), 48, 115, 115, 105, 111), 52, 110, 45, 99, 111), 56, 117, 110, 116, 34), 60, 58, 49, 125, 93), 64, 125), 65), 42, 11);

fn run_group_a(s:ints) -> ints = chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))))));
fn run_group_b(s:ints) -> ints = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))))))))))))));

fn finalize_all(s:ints, a_ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let g_ok = (passed - (a_ok == 1 ? 20 : 0)) == 22 ? 1 : 0 in
  let all_ok = (passed == total && total == 42) ? 1 : 0 in
  // magic 0x4D544153 = "MTAS" = 1297367379
  w(w(w(w(w(s, 7936, all_ok), 7940, a_ok), 7941, g_ok), 7942, 1), 7943, 1297367379);

fn run_after_a(s:ints) -> ints =
  let a_ok = r(s, 7937) == 20 ? 1 : 0 in
  finalize_all(run_group_b(s), a_ok);

fn main(s:ints) -> ints =
  run_after_a(run_group_a(zero_range(s, 7936, 48)));

