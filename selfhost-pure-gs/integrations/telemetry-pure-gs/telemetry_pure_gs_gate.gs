// Standalone Pure-GS Zero-Libc Telemetry Subsystem Gate
// Prometheus/OpenMetrics exposition parser/encoder + W3C TraceContext + OTLP/JSON envelope validator
// Subsystem: selfhost-pure-gs/integrations/telemetry-pure-gs/telemetry_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1055] : Parsed/validated output area
//     1024 = err_code (0=OK, 1=EMPTY_TRUNC, 2=BAD_METRIC_NAME, 3=BAD_TYPE,
//                      4=BAD_LABEL_NAME, 5=BAD_LABEL_ESCAPE, 6=CRLF_INJ, 7=DUP_LABEL,
//                      8=BAD_VALUE, 9=NAN_INF_MISUSE, 10=BAD_TIMESTAMP,
//                      11=BUCKET_ORDER, 12=BUCKET_MISSING_INF,
//                      13=TC_BAD_FORMAT, 14=TC_BAD_VERSION, 15=TC_BAD_HEX, 16=TC_ZERO_ID,
//                      17=TS_BAD_FORMAT, 18=OTLP_TIME_BOUNDS, 19=OTLP_ATTR_CAP, 20=OTLP_BAD_JSON)
//     1025 = line_kind (1=HELP, 2=TYPE, 3=SAMPLE, 4=EMPTY)
//     1026 = metric_type (1=counter, 2=gauge, 3=histogram, 4=summary)
//     1027 = label_count
//     1028 = has_timestamp (0/1)
//     1029 = value_class (1=finite, 2=NaN, 3=+Inf, 4=-Inf)
//     1030 = bucket_count
//     1031 = saw_inf_bucket (0/1)
//     1032 = prev_le_scaled (scaled by 1000; 2147483647 = +Inf)
//     1033 = val_int
//     1034 = ts_val
//     1035 = out_len
//     1036 = tc_version
//     1037 = tc_flags
//     1038 = tc_sampled
//     1039 = ts_member_count
//     1040 = otlp_attr_count
//     1041 = otlp_start_ns
//     1042 = otlp_end_ns
//     1043 = cursor
//     1044 = name_len
//     1045 = name_off
//     1046 = val_sign (0=pos, 1=neg)
//     1047 = le_scaled
//     1048 = dup_found
//   s[1536..1791] : Scratch area
//     1536..1567  : Loop state scalars
//     1600..1663  : Label/tracestate key table (off, len pairs, up to 32)
//   s[2048..3071] : Encoder output buffer
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, prom_ok, otlp_ok, abi_ver, magic)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_hex_lower(c:int) -> int = (is_digit(c) == 1 || (c >= 97 && c <= 102)) ? 1 : 0;
fn hex_val(c:int) -> int = is_digit(c) == 1 ? (c - 48) : (c - 87);
fn hex_char(v:int) -> int =
  let x = v & 15 in
  x < 10 ? (48 + x) : (87 + x);

fn is_mname_start(c:int) -> int = (is_alpha(c) == 1 || c == 95 || c == 58) ? 1 : 0;
fn is_mname_cont(c:int) -> int = (is_mname_start(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_lname_start(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
fn is_lname_cont(c:int) -> int = (is_lname_start(c) == 1 || is_digit(c) == 1) ? 1 : 0;

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, b(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn eq_step(s:ints, i:int, a:int, c_off:int, flag:int) -> ints =
  b(s, a + i) == b(s, c_off + i) ? s : w(s, flag, 0);

fn bytes_eq_flag(s:ints, a:int, c_off:int, n:int, flag:int) -> ints =
  iterate(eq_step, n, w(s, flag, 1), a, c_off, flag);

// Compare buffer at s[a..a+n) with 4-byte literal (c0..c3)
fn eq4(s:ints, a:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (b(s, a) == c0 && b(s, a + 1) == c1 && b(s, a + 2) == c2 && b(s, a + 3) == c3) ? 1 : 0;

fn eq3(s:ints, a:int, c0:int, c1:int, c2:int) -> int =
  (b(s, a) == c0 && b(s, a + 1) == c1 && b(s, a + 2) == c2) ? 1 : 0;

// ---------------------------------------------------------------------------
// Section 1: Prometheus / OpenMetrics Parser & Validator
// ---------------------------------------------------------------------------
fn reset_out(s:ints) -> ints = zero_range(s, 1024, 32);

// Scan metric name starting at s[1043] up to end
fn scan_mname_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1536) in
  let pos = r(s, 1043) in
  (done != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  is_mname_cont(c) == 1 ? w(s, 1043, pos + 1) : w(s, 1536, 1);

fn parse_metric_name(s:ints, start:int, end:int) -> ints =
  start >= end ? set_err(s, 2) :
  is_mname_start(b(s, start)) == 0 ? set_err(s, 2) :
  let s1 = w(w(w(s, 1043, start + 1), 1045, start), 1536, 0) in
  let s2 = iterate(scan_mname_step, end - start, s1, end) in
  let nlen = r(s2, 1043) - start in
  w(s2, 1044, nlen);

// Scan CRLF anywhere in [start..end)
fn check_no_crlf_step(s:ints, i:int, start:int) -> ints =
  let c = b(s, start + i) in
  (c == 13 || c == 10) ? set_err(s, 6) : s;

fn check_no_crlf(s:ints, start:int, n:int) -> ints =
  iterate(check_no_crlf_step, n, s, start);

// Validate # TYPE <name> <counter|gauge|histogram|summary>
fn match_type(s:ints, off:int, tlen:int) -> int =
  // "counter" (7)
  (tlen == 7 && eq4(s, off, 99, 111, 117, 110) == 1 && eq3(s, off + 4, 116, 101, 114) == 1) ? 1 :
  // "gauge" (5)
  (tlen == 5 && eq4(s, off, 103, 97, 117, 103) == 1 && b(s, off + 4) == 101) ? 2 :
  // "histogram" (9)
  (tlen == 9 && eq4(s, off, 104, 105, 115, 116) == 1 && eq4(s, off + 4, 111, 103, 114, 97) == 1 && b(s, off + 8) == 109) ? 3 :
  // "summary" (7)
  (tlen == 7 && eq4(s, off, 115, 117, 109, 109) == 1 && eq3(s, off + 4, 97, 114, 121) == 1) ? 4 : 0;

fn parse_help_line(s:ints, start:int, len:int) -> ints =
  let end = start + len in
  let s1 = check_no_crlf(reset_out(s), start, len) in
  r(s1, 1024) != 0 ? s1 :
  (len < 8 || b(s1, start) != 35 || b(s1, start + 1) != 32 || eq4(s1, start + 2, 72, 69, 76, 80) == 0 || b(s1, start + 6) != 32) ? set_err(s1, 1) :
  let s2 = parse_metric_name(s1, start + 7, end) in
  r(s2, 1024) != 0 ? s2 :
  let pos = r(s2, 1043) in
  (pos >= end || b(s2, pos) != 32) ? set_err(s2, 2) :
  w(s2, 1025, 1);

fn parse_type_line(s:ints, start:int, len:int) -> ints =
  let end = start + len in
  let s1 = check_no_crlf(reset_out(s), start, len) in
  r(s1, 1024) != 0 ? s1 :
  (len < 12 || b(s1, start) != 35 || b(s1, start + 1) != 32 || eq4(s1, start + 2, 84, 89, 80, 69) == 0 || b(s1, start + 6) != 32) ? set_err(s1, 1) :
  let s2 = parse_metric_name(s1, start + 7, end) in
  r(s2, 1024) != 0 ? s2 :
  let pos = r(s2, 1043) in
  (pos >= end || b(s2, pos) != 32) ? set_err(s2, 2) :
  let toff = pos + 1 in
  let tlen = end - toff in
  let mt = match_type(s2, toff, tlen) in
  mt == 0 ? set_err(s2, 3) : w(w(s2, 1025, 2), 1026, mt);

// Duplicate label check against s[1600..1600+2*cnt)
fn dup_check_step(s:ints, i:int, off:int, nlen:int) -> ints =
  let prev_off = r(s, 1600 + i * 2) in
  let prev_len = r(s, 1601 + i * 2) in
  prev_len != nlen ? s :
  let s1 = bytes_eq_flag(s, prev_off, off, nlen, 1545) in
  r(s1, 1545) == 1 ? w(s1, 1048, 1) : s1;

fn record_label_key(s:ints, off:int, nlen:int) -> ints =
  let cnt = r(s, 1027) in
  cnt >= 32 ? set_err(s, 7) :
  let s1 = w(s, 1048, 0) in
  let s2 = cnt == 0 ? s1 : iterate(dup_check_step, cnt, s1, off, nlen) in
  r(s2, 1048) != 0 ? set_err(s2, 7) :
  w(w(w(s2, 1600 + cnt * 2, off), 1601 + cnt * 2, nlen), 1027, cnt + 1);

// Label name scan
fn scan_lname_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1536) in
  let pos = r(s, 1043) in
  (done != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  is_lname_cont(c) == 1 ? w(s, 1043, pos + 1) : w(s, 1536, 1);

// Label value scan with strict escape rules: \" (34), \\ (92), \n (110)
fn scan_lval_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1542) in
  let pos = r(s, 1043) in
  let esc = r(s, 1537) in
  let err = r(s, 1024) in
  let c = b(s, pos) in
  let stop = (done != 0 || err != 0 || pos >= end) ? 1 : 0 in
  let next_esc = (stop == 0 && esc == 0 && c == 92) ? 1 : 0 in
  let next_done = (stop == 0 && esc == 0 && c == 34) ? 1 : done in
  let bad_crlf = (stop == 0 && (c == 13 || c == 10)) ? 1 : 0 in
  let bad_esc = (stop == 0 && esc == 1 && c != 34 && c != 92 && c != 110) ? 1 : 0 in
  let next_err = err != 0 ? err : (bad_crlf == 1 ? 6 : (bad_esc == 1 ? 5 : 0)) in
  let next_pos = (stop == 0 && bad_crlf == 0 && bad_esc == 0) ? (pos + 1) : pos in
  let s1 = w(s, 1024, next_err) in
  let s2 = w(s1, 1537, next_esc) in
  let s3 = w(s2, 1542, next_done) in
  w(s3, 1043, next_pos);

// Parse single label `name="val"` starting at s[1043]
fn parse_one_label_scan(s:ints, p2:int, end:int) -> ints =
  r(s, 1024) != 0 ? s :
  let s4 = w(w(w(s, 1043, p2 + 2), 1542, 0), 1537, 0) in
  let s5 = iterate(scan_lval_step, end - p2, s4, end) in
  r(s5, 1024) != 0 ? s5 :
  (r(s5, 1542) == 0 || r(s5, 1537) == 1) ? set_err(s5, 5) : s5;

fn parse_one_label_val(s:ints, pos:int, nlen:int, p2:int, end:int) -> ints =
  parse_one_label_scan(record_label_key(s, pos, nlen), p2, end);

fn parse_one_label_body(s:ints, pos:int, end:int) -> ints =
  let s1 = w(w(w(s, 1547, pos), 1043, pos + 1), 1536, 0) in
  let s2 = iterate(scan_lname_step, end - pos, s1, end) in
  let p0 = r(s2, 1547) in
  let p2 = r(s2, 1043) in
  let nlen = p2 - p0 in
  (p2 + 1 >= end || b(s2, p2) != 61 || b(s2, p2 + 1) != 34) ? set_err(s2, 4) :
  parse_one_label_val(s2, p0, nlen, p2, end);

fn parse_one_label(s:ints, end:int) -> ints =
  let pos = r(s, 1043) in
  (pos >= end || is_lname_start(b(s, pos)) == 0) ? set_err(s, 4) :
  parse_one_label_body(s, pos, end);

fn parse_labels_after(s:ints, end:int) -> ints =
  r(s, 1024) != 0 ? s :
  let p2 = r(s, 1043) in
  p2 >= end ? set_err(s, 1) :
  b(s, p2) == 44 ? w(s, 1043, p2 + 1) :
  b(s, p2) == 125 ? w(w(s, 1538, 1), 1043, p2 + 1) :
  set_err(s, 4);

fn parse_labels_body(s:ints, end:int) -> ints =
  parse_labels_after(parse_one_label(s, end), end);

fn parse_labels_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1538) in
  let pos = r(s, 1043) in
  (done != 0 || r(s, 1024) != 0 || pos >= end) ? s :
  b(s, pos) == 125 ? w(w(s, 1538, 1), 1043, pos + 1) :
  parse_labels_body(s, end);

fn parse_labels_finish(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1538) == 0 ? set_err(s, 1) : s;

fn parse_labels_if_present(s:ints, end:int) -> ints =
  let pos = r(s, 1043) in
  (pos >= end || b(s, pos) != 123) ? s :
  b(s, pos + 1) == 125 ? w(s, 1043, pos + 2) :
  parse_labels_finish(iterate(parse_labels_step, 34, w(w(s, 1043, pos + 1), 1538, 0), end));

// Parse numeric value at s[1043] up to space/end
// Sets s[1029] value_class: 1=finite, 2=NaN, 3=+Inf, 4=-Inf
fn scan_val_digit(s:ints, pos:int, c:int) -> ints =
  let cnt = r(s, 1539) in
  let acc = r(s, 1033) in
  let s1 = w(s, 1539, cnt + 1) in
  let s2 = w(s1, 1033, acc * 10 + (c - 48)) in
  w(s2, 1043, pos + 1);

fn scan_val_dot(s:ints, pos:int) -> ints =
  r(s, 1540) == 1 ? set_err(s, 8) : w(w(s, 1540, 1), 1043, pos + 1);

fn scan_val_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1536) in
  let pos = r(s, 1043) in
  (done != 0 || r(s, 1024) != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  c == 32 ? w(s, 1536, 1) :
  is_digit(c) == 1 ? scan_val_digit(s, pos, c) :
  c == 46 ? scan_val_dot(s, pos) :
  set_err(s, 8);

fn parse_sample_finite(s:ints, pos:int, end:int, metric_type:int) -> ints =
  let neg = b(s, pos) == 45 ? 1 : 0 in
  let start = neg == 1 ? (pos + 1) : pos in
  (neg == 1 && metric_type == 1) ? set_err(s, 9) :
  let s1 = w(w(w(w(w(s, 1043, start), 1536, 0), 1539, 0), 1540, 0), 1033, 0) in
  let s2 = iterate(scan_val_step, end - start + 1, s1, end) in
  r(s2, 1024) != 0 ? s2 :
  r(s2, 1539) == 0 ? set_err(s2, 8) :
  w(w(s2, 1029, 1), 1046, neg);

fn parse_sample_value(s:ints, end:int, metric_type:int) -> ints =
  let pos = r(s, 1043) in
  pos >= end ? set_err(s, 8) :
  // NaN
  (pos + 3 <= end && eq3(s, pos, 78, 97, 78) == 1 && (pos + 3 == end || b(s, pos + 3) == 32)) ? (
    metric_type == 1 ? set_err(s, 9) : w(w(s, 1029, 2), 1043, pos + 3)
  ) :
  // +Inf
  (pos + 4 <= end && eq4(s, pos, 43, 73, 110, 102) == 1 && (pos + 4 == end || b(s, pos + 4) == 32)) ? (
    metric_type == 1 ? set_err(s, 9) : w(w(s, 1029, 3), 1043, pos + 4)
  ) :
  // -Inf
  (pos + 4 <= end && eq4(s, pos, 45, 73, 110, 102) == 1 && (pos + 4 == end || b(s, pos + 4) == 32)) ? (
    metric_type == 1 ? set_err(s, 9) : w(w(s, 1029, 4), 1043, pos + 4)
  ) :
  parse_sample_finite(s, pos, end, metric_type);

// Parse optional timestamp (non-negative decimal integer)
fn scan_ts_step(s:ints, i:int, end:int) -> ints =
  let pos = r(s, 1043) in
  (r(s, 1024) != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  is_digit(c) == 1 ? w(w(s, 1034, r(s, 1034) * 10 + (c - 48)), 1043, pos + 1) : set_err(s, 10);

fn parse_optional_ts(s:ints, end:int) -> ints =
  let pos = r(s, 1043) in
  pos >= end ? s :
  b(s, pos) != 32 ? set_err(s, 10) :
  let start = pos + 1 in
  start >= end ? set_err(s, 10) :
  let s1 = w(w(w(s, 1043, start), 1028, 1), 1034, 0) in
  iterate(scan_ts_step, end - start, s1, end);

fn parse_sample_line(s:ints, start:int, len:int, metric_type:int) -> ints =
  let end = start + len in
  let s1 = check_no_crlf(reset_out(s), start, len) in
  r(s1, 1024) != 0 ? s1 :
  let s2 = parse_metric_name(s1, start, end) in
  r(s2, 1024) != 0 ? s2 :
  let s3 = parse_labels_if_present(s2, end) in
  r(s3, 1024) != 0 ? s3 :
  let pos = r(s3, 1043) in
  (pos >= end || b(s3, pos) != 32) ? set_err(s3, 8) :
  let s4 = parse_sample_value(w(s3, 1043, pos + 1), end, metric_type) in
  r(s4, 1024) != 0 ? s4 :
  let s5 = parse_optional_ts(s4, end) in
  r(s5, 1024) != 0 ? s5 :
  w(s5, 1025, 3);

// Histogram bucket monotonicity check: feed le scaled by 1000, +Inf = 2147483647
fn hist_feed_le(s:ints, le_scaled:int) -> ints =
  r(s, 1024) != 0 ? s :
  let saw_inf = r(s, 1031) in
  let cnt = r(s, 1030) in
  let prev = r(s, 1032) in
  saw_inf == 1 ? set_err(s, 11) :
  (cnt > 0 && le_scaled <= prev) ? set_err(s, 11) :
  let s1 = w(w(s, 1030, cnt + 1), 1032, le_scaled) in
  le_scaled == 2147483647 ? w(s1, 1031, 1) : s1;

fn hist_finalize(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1030) == 0 || r(s, 1031) == 0) ? set_err(s, 12) : s;

// Simple deterministic Prometheus line encoder into s[2048..]
// Encodes `<name> <uint_val>` after validating metric name (no CRLF)
fn enc_val_rev_step(s:ints, i:int, dst:int) -> ints =
  let v = r(s, 1550) in
  let done = r(s, 1551) in
  done != 0 ? s :
  let d = v % 10 in
  let q = v / 10 in
  let len = r(s, 1552) in
  let s1 = w(w(s, dst + len, 48 + d), 1552, len + 1) in
  q == 0 ? w(s1, 1551, 1) : w(w(s1, 1550, q), 1551, 0);

fn enc_rev_copy_step(s:ints, i:int, tmp:int, out:int, dlen:int) -> ints =
  w(s, out + i, b(s, tmp + dlen - 1 - i));

fn encode_prom_sample(s:ints, name_off:int, name_len:int, val:int) -> ints =
  let s1 = check_no_crlf(reset_out(s), name_off, name_len) in
  r(s1, 1024) != 0 ? s1 :
  let s2 = parse_metric_name(s1, name_off, name_off + name_len) in
  r(s2, 1024) != 0 ? s2 :
  (r(s2, 1044) != name_len || val < 0) ? set_err(s2, 2) :
  let s3 = copy_bytes(s2, name_off, 2048, name_len) in
  let s4 = w(s3, 2048 + name_len, 32) in
  let s5 = w(w(w(s4, 1550, val), 1551, 0), 1552, 0) in
  let s6 = iterate(enc_val_rev_step, 12, s5, 1700) in
  let dlen = r(s6, 1552) in
  let s7 = iterate(enc_rev_copy_step, dlen, s6, 1700, 2048 + name_len + 1, dlen) in
  w(s7, 1035, name_len + 1 + dlen);

// ---------------------------------------------------------------------------
// Section 2: W3C TraceContext & OTLP/JSON Envelope Validator
// ---------------------------------------------------------------------------
fn check_hex_span_step(s:ints, i:int, off:int) -> ints =
  let c = b(s, off + i) in
  is_hex_lower(c) == 0 ? set_err(s, 15) :
  c != 48 ? w(s, 1546, 1) : s;

fn check_hex_nonzero(s:ints, off:int, n:int) -> ints =
  let s1 = iterate(check_hex_span_step, n, w(s, 1546, 0), off) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1546) == 0 ? set_err(s1, 16) : s1;

// Validate W3C traceparent: `00-<32hex>-<16hex>-<2hex>` (exact len 55)
fn parse_traceparent(s:ints, off:int, len:int) -> ints =
  let s0 = reset_out(s) in
  (len != 55) ? set_err(s0, 13) :
  (b(s0, off + 2) != 45 || b(s0, off + 35) != 45 || b(s0, off + 52) != 45) ? set_err(s0, 13) :
  (is_hex_lower(b(s0, off)) == 0 || is_hex_lower(b(s0, off + 1)) == 0) ? set_err(s0, 15) :
  let ver = (hex_val(b(s0, off)) << 4) | hex_val(b(s0, off + 1)) in
  (ver == 255 || ver != 0) ? set_err(s0, 14) :
  let s1 = check_hex_nonzero(s0, off + 3, 32) in
  r(s1, 1024) != 0 ? s1 :
  let s2 = check_hex_nonzero(s1, off + 36, 16) in
  r(s2, 1024) != 0 ? s2 :
  (is_hex_lower(b(s2, off + 53)) == 0 || is_hex_lower(b(s2, off + 54)) == 0) ? set_err(s2, 15) :
  let flags = (hex_val(b(s2, off + 53)) << 4) | hex_val(b(s2, off + 54)) in
  w(w(w(s2, 1036, ver), 1037, flags), 1038, flags & 1);

// Encode W3C traceparent from trace_id(32 hex at off_t), span_id(16 hex at off_s), flags into s[2048..2103]
fn encode_traceparent(s:ints, off_t:int, off_s:int, flags:int) -> ints =
  let s0 = w(w(w(reset_out(s), 2048, 48), 2049, 48), 2050, 45) in
  let s1 = copy_bytes(s0, off_t, 2051, 32) in
  let s2 = w(s1, 2083, 45) in
  let s3 = copy_bytes(s2, off_s, 2084, 16) in
  let s4 = w(w(w(s3, 2100, 45), 2101, hex_char(flags >> 4)), 2102, hex_char(flags)) in
  w(s4, 1035, 55);

// W3C tracestate validator (simplified strict: key=val, comma separated, lowercase keys, no dup, no CRLF, no '=' in val)
fn is_ts_key_char(c:int) -> int =
  (is_lower(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 42 || c == 47 || c == 64) ? 1 : 0;

fn is_ts_val_char(c:int) -> int =
  (c >= 32 && c <= 126 && c != 44 && c != 61) ? 1 : 0;

fn scan_ts_key_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1543) in
  let pos = r(s, 1043) in
  (done != 0 || r(s, 1024) != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  c == 61 ? w(s, 1543, 1) :
  is_ts_key_char(c) == 1 ? w(s, 1043, pos + 1) : set_err(s, 17);

fn scan_ts_val_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1544) in
  let pos = r(s, 1043) in
  (done != 0 || r(s, 1024) != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  c == 44 ? w(s, 1544, 1) :
  is_ts_val_char(c) == 1 ? w(s, 1043, pos + 1) : set_err(s, 17);

fn dup_ts_step(s:ints, i:int, off:int, nlen:int) -> ints =
  let prev_off = r(s, 1700 + i * 2) in
  let prev_len = r(s, 1701 + i * 2) in
  prev_len != nlen ? s :
  let s1 = bytes_eq_flag(s, prev_off, off, nlen, 1545) in
  r(s1, 1545) == 1 ? w(s1, 1048, 1) : s1;

fn parse_ts_val(s:ints, eq_pos:int, end:int) -> ints =
  let vstart = eq_pos + 1 in
  let s5 = w(w(w(s, 1548, vstart), 1043, vstart), 1544, 0) in
  let s6 = iterate(scan_ts_val_step, end - vstart + 1, s5, end) in
  r(s6, 1024) != 0 ? s6 :
  let vend = r(s6, 1043) in
  let vs = r(s6, 1548) in
  (vend == vs) ? set_err(s6, 17) :
  vend >= end ? w(s6, 1538, 1) :
  b(s6, vend) == 44 ? w(s6, 1043, vend + 1) : set_err(s6, 17);

fn parse_ts_after_key(s:ints, end:int) -> ints =
  let pos = r(s, 1547) in
  let eq_pos = r(s, 1043) in
  let klen = eq_pos - pos in
  (r(s, 1543) == 0 || klen == 0 || klen > 256) ? set_err(s, 17) :
  let cnt = r(s, 1039) in
  let s3 = iterate(dup_ts_step, cnt, w(s, 1048, 0), pos, klen) in
  r(s3, 1048) != 0 ? set_err(s3, 17) :
  let s4 = w(w(w(s3, 1700 + cnt * 2, pos), 1701 + cnt * 2, klen), 1039, cnt + 1) in
  parse_ts_val(s4, eq_pos, end);

fn parse_ts_member_body(s:ints, pos:int, end:int) -> ints =
  let s1 = w(w(s, 1547, pos), 1543, 0) in
  let s2 = iterate(scan_ts_key_step, end - pos, s1, end) in
  r(s2, 1024) != 0 ? s2 :
  parse_ts_after_key(s2, end);

fn parse_ts_member_step(s:ints, i:int, end:int) -> ints =
  let done = r(s, 1538) in
  let pos = r(s, 1043) in
  (done != 0 || r(s, 1024) != 0 || pos >= end) ? s :
  (is_lower(b(s, pos)) == 0 && is_digit(b(s, pos)) == 0) ? set_err(s, 17) :
  parse_ts_member_body(s, pos, end);

fn parse_tracestate(s:ints, off:int, len:int) -> ints =
  let s0 = reset_out(s) in
  len == 0 ? set_err(s0, 17) :
  let s1 = check_no_crlf(s0, off, len) in
  r(s1, 1024) != 0 ? w(s1, 1024, 17) :
  let s2 = w(w(s1, 1043, off), 1538, 0) in
  let s3 = iterate(parse_ts_member_step, 32, s2, off + len) in
  r(s3, 1024) != 0 ? s3 :
  r(s3, 1538) == 0 ? set_err(s3, 17) : s3;

// OTLP/JSON envelope validator (bounds + required structural markers)
fn validate_otlp_envelope(s:ints, has_braces:int, has_trace_id:int, has_start:int, start_ns:int, end_ns:int, attr_count:int) -> ints =
  let s0 = reset_out(s) in
  (has_braces == 0 || has_trace_id == 0 || has_start == 0) ? set_err(s0, 20) :
  (start_ns < 0 || end_ns < 0 || start_ns > end_ns) ? set_err(s0, 18) :
  (attr_count < 0 || attr_count > 64) ? set_err(s0, 19) :
  w(w(w(s0, 1040, attr_count), 1041, start_ns), 1042, end_ns);

// ---------------------------------------------------------------------------
// Fixture Writers & Check Recorder
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints =
  let total = r(s, 7938) + 1 in
  let passed = r(s, 7937) + ok in
  let last_fail = ok == 1 ? r(s, 7939) : idx in
  w(w(w(w(s, 7937, passed), 7938, total), 7939, last_fail), 7943 + idx, ok);

// Write short ASCII helpers
fn w4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

fn w8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  w4(w4(s, off, c0, c1, c2, c3), off + 4, c4, c5, c6, c7);

// Write "# HELP http_req ok" (18 bytes) at 0
fn put_help_ok(s:ints) -> ints =
  let s1 = w8(s, 0, 35, 32, 72, 69, 76, 80, 32, 104) in
  let s2 = w8(s1, 8, 116, 116, 112, 95, 114, 101, 113, 32) in
  w(w(s2, 16, 111), 17, 107);

// Write "# TYPE m " (9 bytes) at 0
fn put_type_hdr(s:ints) -> ints =
  w(w8(s, 0, 35, 32, 84, 89, 80, 69, 32, 109), 8, 32);

// Write valid traceparent "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01" (55B) at off
fn put_tp_valid(s:ints, off:int) -> ints =
  let s1 = w8(s, off, 48, 48, 45, 52, 98, 102, 57, 50) in
  let s2 = w8(s1, off + 8, 102, 51, 53, 55, 55, 98, 51, 52) in
  let s3 = w8(s2, off + 16, 100, 97, 54, 97, 51, 99, 101, 57) in
  let s4 = w8(s3, off + 24, 50, 57, 100, 48, 101, 48, 101, 52) in
  let s5 = w8(s4, off + 32, 55, 51, 54, 45, 48, 48, 102, 48) in
  let s6 = w8(s5, off + 40, 54, 55, 97, 97, 48, 98, 97, 57) in
  let s7 = w8(s6, off + 48, 48, 50, 98, 55, 45, 48, 49, 0) in
  s7;

// ---------------------------------------------------------------------------
// 32 Self-Test & Negative-Tamper Checks
// ---------------------------------------------------------------------------
// 1: Valid # HELP
fn chk_01(s:ints) -> ints =
  let a = parse_help_line(put_help_ok(s), 0, 18) in
  rec(a, 1, (r(a, 1024) == 0 && r(a, 1025) == 1 && r(a, 1044) == 8) ? 1 : 0);

// 2: Valid # TYPE counter/gauge/histogram/summary
fn chk_02(s:ints) -> ints =
  let s1 = w(w8(put_type_hdr(s), 9, 99, 111, 117, 110, 116, 101, 114, 0), 16, 0) in
  let a = parse_type_line(s1, 0, 16) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1026) == 1) ? 1 : 0 in
  let s2 = w8(put_type_hdr(a), 9, 103, 97, 117, 103, 101, 0, 0, 0) in
  let b1 = parse_type_line(s2, 0, 14) in
  let ok2 = (r(b1, 1024) == 0 && r(b1, 1026) == 2) ? 1 : 0 in
  let s3 = w(w8(put_type_hdr(b1), 9, 104, 105, 115, 116, 111, 103, 114, 97), 17, 109) in
  let c1 = parse_type_line(s3, 0, 18) in
  let ok3 = (r(c1, 1024) == 0 && r(c1, 1026) == 3) ? 1 : 0 in
  let s4 = w8(put_type_hdr(c1), 9, 115, 117, 109, 109, 97, 114, 121, 0) in
  let d1 = parse_type_line(s4, 0, 16) in
  let ok4 = (r(d1, 1024) == 0 && r(d1, 1026) == 4) ? 1 : 0 in
  rec(d1, 2, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0);

// 3: Reject bad # TYPE
fn chk_03(s:ints) -> ints =
  let s1 = w4(put_type_hdr(s), 9, 120, 121, 122, 0) in
  let a = parse_type_line(s1, 0, 12) in
  rec(a, 3, r(a, 1024) == 3 ? 1 : 0);

// 4: Valid metric name with : and _
fn chk_04(s:ints) -> ints =
  let s1 = w8(s, 0, 95, 97, 58, 98, 49, 32, 55, 0) in
  let a = parse_sample_line(s1, 0, 7, 1) in
  rec(a, 4, (r(a, 1024) == 0 && r(a, 1044) == 5 && r(a, 1033) == 7) ? 1 : 0);

// 5: Reject bad metric name (digit start)
fn chk_05(s:ints) -> ints =
  let s1 = w4(s, 0, 57, 97, 32, 49) in
  let a = parse_sample_line(s1, 0, 4, 1) in
  rec(a, 5, r(a, 1024) == 2 ? 1 : 0);

// 6: Valid labels & escapes (\", \\, \n)
fn chk_06(s:ints) -> ints =
  // m{a="x\"\\y\n"} 42
  let s1 = w8(s, 0, 109, 123, 97, 61, 34, 120, 92, 34) in
  let s2 = w8(s1, 8, 92, 92, 121, 92, 110, 34, 125, 32) in
  let s3 = w(w(s2, 16, 52), 17, 50) in
  let a = parse_sample_line(s3, 0, 18, 1) in
  rec(a, 6, (r(a, 1024) == 0 && r(a, 1027) == 1 && r(a, 1033) == 42) ? 1 : 0);

// 7: Reject bad label name (digit start)
fn chk_07(s:ints) -> ints =
  // m{9="x"} 1
  let s1 = w8(s, 0, 109, 123, 57, 61, 34, 120, 34, 125) in
  let s2 = w(w(s1, 8, 32), 9, 49) in
  let a = parse_sample_line(s2, 0, 10, 1) in
  rec(a, 7, r(a, 1024) == 4 ? 1 : 0);

// 8: Reject bad label escape (\x)
fn chk_08(s:ints) -> ints =
  // m{a="\x"} 1
  let s1 = w8(s, 0, 109, 123, 97, 61, 34, 92, 120, 34) in
  let s2 = w(w(w(s1, 8, 125), 9, 32), 10, 49) in
  let a = parse_sample_line(s2, 0, 11, 1) in
  rec(a, 8, r(a, 1024) == 5 ? 1 : 0);

// 9: Reject CRLF injection
fn chk_09(s:ints) -> ints =
  // m{a="x\r"} 1
  let s1 = w8(s, 0, 109, 123, 97, 61, 34, 120, 13, 34) in
  let s2 = w(w(w(s1, 8, 125), 9, 32), 10, 49) in
  let a = parse_sample_line(s2, 0, 11, 1) in
  rec(a, 9, r(a, 1024) == 6 ? 1 : 0);

// 10: Reject duplicate labels
fn chk_10(s:ints) -> ints =
  // m{a="1",a="2"} 1
  let s1 = w8(s, 0, 109, 123, 97, 61, 34, 49, 34, 44) in
  let s2 = w8(s1, 8, 97, 61, 34, 50, 34, 125, 32, 49) in
  let a = parse_sample_line(s2, 0, 16, 1) in
  rec(a, 10, r(a, 1024) == 7 ? 1 : 0);

// 11: Valid float value + timestamp
fn chk_11(s:ints) -> ints =
  // m 3.14 1700
  let s1 = w8(s, 0, 109, 32, 51, 46, 49, 52, 32, 49) in
  let s2 = w(w(w(s1, 8, 55), 9, 48), 10, 48) in
  let a = parse_sample_line(s2, 0, 11, 2) in
  rec(a, 11, (r(a, 1024) == 0 && r(a, 1028) == 1 && r(a, 1034) == 1700) ? 1 : 0);

// 12: Reject malformed value (1..2) & malformed timestamp (1a)
fn chk_12(s:ints) -> ints =
  let s1 = w8(s, 0, 109, 32, 49, 46, 46, 50, 0, 0) in
  let a = parse_sample_line(s1, 0, 6, 2) in
  let e1 = r(a, 1024) in
  let s2 = w8(a, 0, 109, 32, 49, 32, 49, 97, 0, 0) in
  let b1 = parse_sample_line(s2, 0, 6, 2) in
  rec(b1, 12, (e1 == 8 && r(b1, 1024) == 10) ? 1 : 0);

// 13: Gauge accepts NaN/+Inf/-Inf; Counter rejects NaN/+Inf/-Inf
fn chk_13(s:ints) -> ints =
  let s1 = w8(s, 0, 109, 32, 78, 97, 78, 0, 0, 0) in
  let a = parse_sample_line(s1, 0, 5, 2) in
  let ok1 = (r(a, 1024) == 0 && r(a, 1029) == 2) ? 1 : 0 in
  let b1 = parse_sample_line(s1, 0, 5, 1) in
  let e1 = r(b1, 1024) in
  let s2 = w8(b1, 0, 109, 32, 43, 73, 110, 102, 0, 0) in
  let c1 = parse_sample_line(s2, 0, 6, 1) in
  let e2 = r(c1, 1024) in
  let d1 = parse_sample_line(s2, 0, 6, 2) in
  let ok2 = (r(d1, 1024) == 0 && r(d1, 1029) == 3) ? 1 : 0 in
  rec(d1, 13, (ok1 == 1 && e1 == 9 && e2 == 9 && ok2 == 1) ? 1 : 0);

// 14: Valid histogram monotonic buckets ending in +Inf
fn chk_14(s:ints) -> ints =
  let s0 = reset_out(s) in
  let s1 = hist_finalize(hist_feed_le(hist_feed_le(hist_feed_le(hist_feed_le(s0, 100), 500), 1000), 2147483647)) in
  rec(s1, 14, (r(s1, 1024) == 0 && r(s1, 1030) == 4 && r(s1, 1031) == 1) ? 1 : 0);

// 15: Reject non-monotonic histogram bucket (decreasing and equal)
fn chk_15(s:ints) -> ints =
  let a = hist_feed_le(hist_feed_le(reset_out(s), 500), 200) in
  let e1 = r(a, 1024) in
  let b1 = hist_feed_le(hist_feed_le(reset_out(a), 500), 500) in
  rec(b1, 15, (e1 == 11 && r(b1, 1024) == 11) ? 1 : 0);

// 16: Reject bucket after +Inf and missing +Inf terminator
fn chk_16(s:ints) -> ints =
  let a = hist_feed_le(hist_feed_le(reset_out(s), 2147483647), 3000) in
  let e1 = r(a, 1024) in
  let b1 = hist_finalize(hist_feed_le(reset_out(a), 100)) in
  rec(b1, 16, (e1 == 11 && r(b1, 1024) == 12) ? 1 : 0);

// 17: Deterministic encoder roundtrip (`req 123`)
fn chk_17(s:ints) -> ints =
  let s1 = w4(s, 0, 114, 101, 113, 0) in
  let a = encode_prom_sample(s1, 0, 3, 123) in
  let ok_enc = (r(a, 1024) == 0 && r(a, 1035) == 7) ? 1 : 0 in
  let b1 = copy_bytes(a, 2048, 0, 7) in
  let c1 = parse_sample_line(b1, 0, 7, 1) in
  rec(c1, 17, (ok_enc == 1 && r(c1, 1024) == 0 && r(c1, 1033) == 123) ? 1 : 0);

// 18: Encoder rejects CRLF injection & bad metric name
fn chk_18(s:ints) -> ints =
  let s1 = w4(s, 0, 97, 13, 98, 0) in
  let a = encode_prom_sample(s1, 0, 3, 1) in
  let e1 = r(a, 1024) in
  let s2 = w4(a, 0, 57, 97, 98, 0) in
  let b1 = encode_prom_sample(s2, 0, 3, 1) in
  rec(b1, 18, (e1 == 6 && r(b1, 1024) == 2) ? 1 : 0);

// 19: Valid W3C traceparent (sampled=1)
fn chk_19(s:ints) -> ints =
  let a = parse_traceparent(put_tp_valid(s, 0), 0, 55) in
  rec(a, 19, (r(a, 1024) == 0 && r(a, 1036) == 0 && r(a, 1037) == 1 && r(a, 1038) == 1) ? 1 : 0);

// 20: Valid W3C traceparent (sampled=0)
fn chk_20(s:ints) -> ints =
  let s1 = w(put_tp_valid(s, 0), 54, 48) in
  let a = parse_traceparent(s1, 0, 55) in
  rec(a, 20, (r(a, 1024) == 0 && r(a, 1037) == 0 && r(a, 1038) == 0) ? 1 : 0);

// 21: Reject bad version ff and 01
fn chk_21(s:ints) -> ints =
  let s1 = w(w(put_tp_valid(s, 0), 0, 102), 1, 102) in
  let a = parse_traceparent(s1, 0, 55) in
  let e1 = r(a, 1024) in
  let s2 = w(w(a, 0, 48), 1, 49) in
  let b1 = parse_traceparent(s2, 0, 55) in
  rec(b1, 21, (e1 == 14 && r(b1, 1024) == 14) ? 1 : 0);

// 22: Reject all-zero trace_id
fn fill_zero_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 48);
fn chk_22(s:ints) -> ints =
  let s1 = iterate(fill_zero_step, 32, put_tp_valid(s, 0), 3) in
  let a = parse_traceparent(s1, 0, 55) in
  rec(a, 22, r(a, 1024) == 16 ? 1 : 0);

// 23: Reject all-zero span_id
fn chk_23(s:ints) -> ints =
  let s1 = iterate(fill_zero_step, 16, put_tp_valid(s, 0), 36) in
  let a = parse_traceparent(s1, 0, 55) in
  rec(a, 23, r(a, 1024) == 16 ? 1 : 0);

// 24: Reject uppercase hex in trace_id
fn chk_24(s:ints) -> ints =
  let s1 = w(put_tp_valid(s, 0), 4, 66) in // 'B'
  let a = parse_traceparent(s1, 0, 55) in
  rec(a, 24, r(a, 1024) == 15 ? 1 : 0);

// 25: Reject trailing garbage / wrong length / bad hyphen
fn chk_25(s:ints) -> ints =
  let s1 = put_tp_valid(s, 0) in
  let a = parse_traceparent(s1, 0, 56) in
  let e1 = r(a, 1024) in
  let b1 = parse_traceparent(w(a, 2, 95), 0, 55) in
  rec(b1, 25, (e1 == 13 && r(b1, 1024) == 13) ? 1 : 0);

// 26: Valid W3C tracestate (2 members)
fn chk_26(s:ints) -> ints =
  // "a=1,b=2" (7)
  let s1 = w8(s, 0, 97, 61, 49, 44, 98, 61, 50, 0) in
  let a = parse_tracestate(s1, 0, 7) in
  rec(a, 26, (r(a, 1024) == 0 && r(a, 1039) == 2) ? 1 : 0);

// 27: Reject invalid tracestate (uppercase key, dup key, CRLF)
fn chk_27(s:ints) -> ints =
  let s1 = w4(s, 0, 65, 61, 49, 0) in
  let e1 = r(parse_tracestate(s1, 0, 3), 1024) in
  let s2 = w8(s1, 0, 97, 61, 49, 44, 97, 61, 50, 0) in
  let e2 = r(parse_tracestate(s2, 0, 7), 1024) in
  let s3 = w4(s2, 0, 97, 61, 13, 0) in
  let e3 = r(parse_tracestate(s3, 0, 3), 1024) in
  rec(s3, 27, (e1 == 17 && e2 == 17 && e3 == 17) ? 1 : 0);

// 28: Valid OTLP envelope
fn chk_28(s:ints) -> ints =
  let a = validate_otlp_envelope(s, 1, 1, 1, 1000, 2000, 3) in
  rec(a, 28, (r(a, 1024) == 0 && r(a, 1040) == 3 && r(a, 1041) == 1000 && r(a, 1042) == 2000) ? 1 : 0);

// 29: Reject OTLP startTime > endTime
fn chk_29(s:ints) -> ints =
  let a = validate_otlp_envelope(s, 1, 1, 1, 3000, 2000, 1) in
  rec(a, 29, r(a, 1024) == 18 ? 1 : 0);

// 30: Reject OTLP attr_count > 64
fn chk_30(s:ints) -> ints =
  let a = validate_otlp_envelope(s, 1, 1, 1, 100, 200, 65) in
  rec(a, 30, r(a, 1024) == 19 ? 1 : 0);

// 31: Reject OTLP missing required fields
fn chk_31(s:ints) -> ints =
  let e1 = r(validate_otlp_envelope(s, 0, 1, 1, 10, 20, 0), 1024) in
  let e2 = r(validate_otlp_envelope(s, 1, 0, 1, 10, 20, 0), 1024) in
  let e3 = r(validate_otlp_envelope(s, 1, 1, 0, 10, 20, 0), 1024) in
  rec(s, 31, (e1 == 20 && e2 == 20 && e3 == 20) ? 1 : 0);

// 32: W3C traceparent encoder roundtrip
fn chk_32(s:ints) -> ints =
  let s1 = put_tp_valid(s, 0) in
  let a = encode_traceparent(s1, 3, 36, 1) in
  let ok_enc = (r(a, 1035) == 55 && b(a, 2048) == 48 && b(a, 2102) == 49) ? 1 : 0 in
  let b1 = parse_traceparent(a, 2048, 55) in
  rec(b1, 32, (ok_enc == 1 && r(b1, 1024) == 0 && r(b1, 1038) == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_prom_a(s:ints) -> ints =
  chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))));

fn run_prom_b(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s)))))))));

fn run_otlp_a(s:ints) -> ints =
  chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s)))))));

fn run_otlp_b(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(s)))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 18, w(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_range_step, 14, w(s1, 1597, 0), 7962, 1597) in
  let prom_ok = r(s2, 1598) == 18 ? 1 : 0 in
  let otlp_ok = r(s2, 1597) == 14 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 32 && total == 32 && prom_ok == 1 && otlp_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, prom_ok), 7941, otlp_ok), 7942, 1), 7943, 1413827661);

fn main(s:ints) -> ints =
  finish(run_otlp_b(run_otlp_a(run_prom_b(run_prom_a(zero_range(s, 7936, 48))))));
