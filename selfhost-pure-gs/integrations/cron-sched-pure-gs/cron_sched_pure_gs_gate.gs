// Standalone Pure-GS Zero-Libc Cron Expression Parser & Scheduler Gate
// Subsystem: selfhost-pure-gs/integrations/cron-sched-pure-gs/cron_sched_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Features:
//   - 5-field (min hour dom month dow) and 6-field (sec min hour dom month dow) cron expressions
//   - Wildcard `*`, ranges `a-b`, lists `a,b`, steps `*/k` and `a-b/k`
//   - Case-insensitive month names (JAN..DEC) and day-of-week names (SUN..SAT)
//   - Day-of-week `7` normalized to Sunday `0`
//   - Leap years (divisible by 4, except 100 unless 400) including Feb 29 handling
//   - Exact POSIX OR-rule when both DOM and DOW are restricted
//   - Deterministic next-run timestamp calculation with fast field-skipping
//   - Missed-run window detection with configurable grace period
//   - Scheduler overlap guard (single-flight active run tracking)
//   - Fail-closed rejection for out-of-range, step=0, reversed range, malformed tokens, impossible dates
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[512..571]   : seconds bitmask (60 words, 0/1)
//   s[572..631]   : minutes bitmask (60 words, 0/1)
//   s[640..663]   : hours bitmask (24 words, 0/1)
//   s[672..702]   : dom bitmask (31 words, index dom-1, 0/1)
//   s[704..715]   : month bitmask (12 words, index month-1, 0/1)
//   s[720..726]   : dow bitmask (7 words, 0=Sun..6=Sat, 0/1)
//   s[1024..1071] : Parsed fields, scheduler state & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=FIELD_COUNT, 3=BAD_TOKEN, 4=OUT_OF_RANGE,
//                      5=BAD_RANGE, 6=BAD_STEP, 7=IMPOSSIBLE_DATE, 8=OVERLAP_ACTIVE, 9=BAD_WINDOW)
//     1025 = field_count (5 or 6)
//     1026 = dom_is_star (0/1)
//     1027 = dow_is_star (0/1)
//     1028..1033 = next_year, next_month, next_day, next_hour, next_min, next_sec
//     1034 = next_ts (epoch seconds, fits in signed i32 for 1970..2037)
//     1035 = missed_count
//     1036 = missed_due (0/1)
//     1037 = overlap_allowed (0/1)
//     1038 = active_run_count (0/1)
//     1039 = active_start_ts
//     1040 = active_end_ts
//     1041 = dow_result
//     1042 = is_leap_res
//     1062 = missed_first_ts
//     1063 = missed_last_ts
//     1064 = missed_within_grace (0/1)
//     1066 = overlap_skipped
//     1067 = overlap_started
//   s[1536..1791] : Scratch slots
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, parser_ok, sched_ok, abi_ver, magic)
//     magic = 1129467726 (0x43524F4E "CRON"), abi_ver = 1
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags for checks 1..36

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
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn to_upper(c:int) -> int = (c >= 97 && c <= 122) ? (c - 32) : c;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

// ---------------------------------------------------------------------------
// Calendar & Epoch math (pure integer, valid for 1970..2037)
// ---------------------------------------------------------------------------
fn is_leap(y:int) -> int =
  ((y % 400) == 0) ? 1 : (((y % 100) == 0) ? 0 : (((y % 4) == 0) ? 1 : 0));

fn days_in_month(y:int, m:int) -> int =
  (m == 2) ? (is_leap(y) == 1 ? 29 : 28) :
  ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 : 31);

fn validate_date(s:ints, y:int, m:int, d:int) -> ints =
  (y < 1 || m < 1 || m > 12) ? set_err(w(s, 1024, 0), 7) :
  let dim = days_in_month(y, m) in
  (d < 1 || d > dim) ? set_err(w(s, 1024, 0), 7) :
  w(w(s, 1024, 0), 1042, is_leap(y));

// Tomohiko Sakamoto day-of-week: 0=Sun, 1=Mon, ..., 6=Sat
fn sakamoto_t(m:int) -> int =
  m == 1 ? 0 : m == 2 ? 3 : m == 3 ? 2 : m == 4 ? 5 :
  m == 5 ? 0 : m == 6 ? 3 : m == 7 ? 5 : m == 8 ? 1 :
  m == 9 ? 4 : m == 10 ? 6 : m == 11 ? 2 : 4;

fn dow_from_ymd(y:int, m:int, d:int) -> int =
  let y2 = m < 3 ? (y - 1) : y in
  let v = (y2 + y2 / 4 - y2 / 100 + y2 / 400 + sakamoto_t(m) + d) % 7 in
  v < 0 ? (v + 7) : v;

// Howard Hinnant days since 1970-01-01
fn days_from_civil(y:int, m:int, d:int) -> int =
  let y2 = m <= 2 ? (y - 1) : y in
  let era = y2 / 400 in
  let yoe = y2 - era * 400 in
  let mp = m > 2 ? (m - 3) : (m + 9) in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

fn epoch_from_ymdhms(y:int, m:int, d:int, h:int, mi:int, se:int) -> int =
  days_from_civil(y, m, d) * 86400 + h * 3600 + mi * 60 + se;

// Inverse: civil date from epoch seconds into s[1028..1033] (using 1565..1570 scratch)
fn civil_from_days_to_search(s:ints, days:int) -> ints =
  let z = days + 719468 in
  let era = z / 146097 in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - (153 * mp + 2) / 5 + 1 in
  let m = mp < 10 ? (mp + 3) : (mp - 9) in
  let y_fin = m <= 2 ? (y + 1) : y in
  w(w(w(s, 1056, y_fin), 1057, m), 1058, d);

fn epoch_to_search(s:ints, ts:int) -> ints =
  let days = ts / 86400 in
  let rem = ts - days * 86400 in
  let h = rem / 3600 in
  let rem2 = rem - h * 3600 in
  let mi = rem2 / 60 in
  let se = rem2 - mi * 60 in
  let s1 = civil_from_days_to_search(s, days) in
  w(w(w(s1, 1059, h), 1060, mi), 1061, se);

// ---------------------------------------------------------------------------
// Name matching helpers (case-insensitive 3-letter names)
// ---------------------------------------------------------------------------
fn eq3i(s:ints, p:int, c0:int, c1:int, c2:int) -> int =
  (to_upper(b(s, p)) == c0 && to_upper(b(s, p + 1)) == c1 && to_upper(b(s, p + 2)) == c2) ? 1 : 0;

fn match_month_name(s:ints, p:int) -> int =
  eq3i(s, p, 74, 65, 78) == 1 ? 1 :   // JAN
  eq3i(s, p, 70, 69, 66) == 1 ? 2 :   // FEB
  eq3i(s, p, 77, 65, 82) == 1 ? 3 :   // MAR
  eq3i(s, p, 65, 80, 82) == 1 ? 4 :   // APR
  eq3i(s, p, 77, 65, 89) == 1 ? 5 :   // MAY
  eq3i(s, p, 74, 85, 78) == 1 ? 6 :   // JUN
  eq3i(s, p, 74, 85, 76) == 1 ? 7 :   // JUL
  eq3i(s, p, 65, 85, 71) == 1 ? 8 :   // AUG
  eq3i(s, p, 83, 69, 80) == 1 ? 9 :   // SEP
  eq3i(s, p, 79, 67, 84) == 1 ? 10 :  // OCT
  eq3i(s, p, 78, 79, 86) == 1 ? 11 :  // NOV
  eq3i(s, p, 68, 69, 67) == 1 ? 12 :  // DEC
  0;

fn match_dow_name(s:ints, p:int) -> int =
  eq3i(s, p, 83, 85, 78) == 1 ? 0 :   // SUN
  eq3i(s, p, 77, 79, 78) == 1 ? 1 :   // MON
  eq3i(s, p, 84, 85, 69) == 1 ? 2 :   // TUE
  eq3i(s, p, 87, 69, 68) == 1 ? 3 :   // WED
  eq3i(s, p, 84, 72, 85) == 1 ? 4 :   // THU
  eq3i(s, p, 70, 82, 73) == 1 ? 5 :   // FRI
  eq3i(s, p, 83, 65, 84) == 1 ? 6 :   // SAT
  -1;

// ---------------------------------------------------------------------------
// Cron Expression Parser (strict linear s:ints, zero recursion)
// ---------------------------------------------------------------------------
fn reset_cron(s:ints) -> ints =
  let s1 = zero_range(s, 512, 224) in
  let s2 = zero_range(s1, 1024, 48) in
  zero_range(s2, 1536, 64);

// Split input [0..len) on whitespace into up to 6 fields at s[1536 + 2*k] (start, end)
fn split_fields_step(s:ints, i:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = b(s, i) in
  let in_f = r(s, 1561) in
  let nf = r(s, 1560) in
  is_ws(c) == 1 ?
    (in_f == 1 ?
      w(w(s, 1537 + (nf - 1) * 2, i), 1561, 0) :
      s) :
    (in_f == 0 ?
      (nf >= 6 ? set_err(s, 2) :
        let s1 = w(s, 1536 + nf * 2, i) in
        w(w(w(s1, 1537 + nf * 2, len), 1560, nf + 1), 1561, 1)) :
      s);

fn split_fields(s:ints, len:int) -> ints =
  let s1 = w(w(s, 1560, 0), 1561, 0) in
  let s2 = iterate(split_fields_step, len, s1, len) in
  r(s2, 1024) != 0 ? s2 :
  let nf = r(s2, 1560) in
  nf == 0 ? set_err(s2, 1) :
  (nf != 5 && nf != 6) ? set_err(s2, 2) :
  w(s2, 1025, nf);

// Parse unsigned integer starting at s[1043] up to end; stores value in s[1045], has_digits in s[1068]
fn scan_uint_step(s:ints, i:int, end:int) -> ints =
  let stop = r(s, 1562) in
  let pos = r(s, 1043) in
  (stop != 0 || pos >= end) ? s :
  let c = b(s, pos) in
  is_digit(c) == 1 ?
    let cur = r(s, 1045) in
    let nxt = cur > 100000 ? 100001 : (cur * 10 + (c - 48)) in
    w(w(w(s, 1045, nxt), 1043, pos + 1), 1068, 1) :
    w(s, 1562, 1);

fn parse_uint_run(s:ints, end:int) -> ints =
  end - r(s, 1043) <= 0 ? s : iterate(scan_uint_step, end - r(s, 1043), s, end);

fn parse_uint(s:ints, end:int) -> ints =
  parse_uint_run(w(w(w(s, 1045, 0), 1068, 0), 1562, 0), end);

fn finish_atom_uint(s:ints) -> ints =
  r(s, 1068) == 0 ? set_err(s, 3) : s;

fn parse_atom_alpha(s:ints, pos:int, end:int) -> ints =
  (pos + 3 > end) ? set_err(s, 3) :
  r(s, 1050) == 4 ?
    (match_month_name(s, pos) == 0 ? set_err(s, 3) :
      w(w(w(s, 1045, match_month_name(s, pos)), 1043, pos + 3), 1068, 1)) :
  r(s, 1050) == 5 ?
    (match_dow_name(s, pos) < 0 ? set_err(s, 3) :
      w(w(w(s, 1045, match_dow_name(s, pos)), 1043, pos + 3), 1068, 1)) :
  set_err(s, 3);

// Parse atom (number or 3-letter month/dow name) at s[1043] up to end
fn parse_atom(s:ints, end:int) -> ints =
  r(s, 1043) >= end ? set_err(s, 3) :
  is_digit(b(s, r(s, 1043))) == 1 ? finish_atom_uint(parse_uint(s, end)) :
  is_alpha(b(s, r(s, 1043))) == 1 ? parse_atom_alpha(s, r(s, 1043), end) :
  set_err(s, 3);

// Validate atom value against field bounds [fmin, fmax_in] (dow allows 0..7)
fn validate_atom_val(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let v = r(s, 1045) in
  let fidx = r(s, 1050) in
  let fmin = r(s, 1051) in
  let fmax_in = fidx == 5 ? 7 : r(s, 1052) in
  (v < fmin || v > fmax_in) ? set_err(s, 4) : s;

// Set a bit in the current field's bitmask (normalizing dow 7->0 and subtracting fmin for dom/month)
fn set_field_bit(s:ints, raw_v:int) -> ints =
  let fidx = r(s, 1050) in
  let fmin = r(s, 1051) in
  let fbase = r(s, 1053) in
  let v = (fidx == 5 && raw_v == 7) ? 0 : raw_v in
  w(s, fbase + (v - fmin), 1);

fn fill_bits_step(s:ints, i:int, start:int, end_v:int, step:int) -> ints =
  let v = start + i * step in
  v > end_v ? s : set_field_bit(s, v);

fn fill_bits(s:ints, start:int, end_v:int, step:int) -> ints =
  let count = (end_v - start) / step + 1 in
  iterate(fill_bits_step, count, s, start, end_v, step);

// Parse single comma-separated item in [item_start, item_end)
fn finish_range_end(s:ints, a:int) -> ints =
  r(s, 1024) != 0 ? s :
  a > r(s, 1045) ? set_err(s, 5) : w(w(s, 1047, r(s, 1045)), 1049, 2);

fn parse_item_range_end(s:ints, item_end:int, a:int) -> ints =
  (r(s, 1043) < item_end && b(s, r(s, 1043)) == 45) ?
    finish_range_end(validate_atom_val(parse_atom(w(s, 1043, r(s, 1043) + 1), item_end)), a) :
  w(s, 1049, 2);

fn finish_item_atom(s:ints, item_end:int) -> ints =
  r(s, 1024) != 0 ? s :
  parse_item_range_end(w(w(s, 1046, r(s, 1045)), 1047, r(s, 1045)), item_end, r(s, 1045));

fn parse_item_body(s:ints, item_start:int, item_end:int) -> ints =
  b(s, item_start) == 42 ?
    w(w(w(w(s, 1046, r(s, 1051)), 1047, r(s, 1052)), 1043, item_start + 1), 1049, 1) :
  finish_item_atom(validate_atom_val(parse_atom(s, item_end)), item_end);

fn finish_step_val(s:ints) -> ints =
  r(s, 1068) == 0 ? set_err(s, 3) :
  (r(s, 1045) <= 0 ? set_err(s, 6) : w(s, 1048, r(s, 1045)));

fn parse_item_step(s:ints, item_end:int) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1043) < item_end && b(s, r(s, 1043)) == 47) ?
    finish_step_val(parse_uint(w(s, 1043, r(s, 1043) + 1), item_end)) :
  s;

fn finish_item(s:ints, item_end:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1043) != item_end ? set_err(s, 3) :
  fill_bits(s, r(s, 1046), r(s, 1047), r(s, 1048));

fn parse_item(s:ints, item_start:int, item_end:int) -> ints =
  r(s, 1024) != 0 ? s :
  item_start >= item_end ? set_err(s, 3) :
  finish_item(parse_item_step(parse_item_body(w(w(w(s, 1043, item_start), 1048, 1), 1049, 0), item_start, item_end), item_end), item_end);

// Parse comma-separated list in [fstart, fend)
fn parse_list_step(s:ints, i:int, fstart:int, fend:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1581) != 0 ? s :
  let cur = r(s, 1574) in
  let scan = fstart + i in
  scan < cur ? s :
  scan == fend ?
    w(parse_item(s, cur, fend), 1581, 1) :
    (b(s, scan) == 44 ?
      w(parse_item(s, cur, scan), 1574, scan + 1) :
      s);

fn parse_field(s:ints, fidx:int, fstart:int, fend:int, fmin:int, fmax:int, fbase:int) -> ints =
  r(s, 1024) != 0 ? s :
  fstart >= fend ? set_err(s, 3) :
  let is_raw_star = (fend - fstart == 1 && b(s, fstart) == 42) ? 1 : 0 in
  let s1 = w(w(w(w(w(w(s, 1050, fidx), 1051, fmin), 1052, fmax), 1053, fbase), 1574, fstart), 1581, 0) in
  let s2 = fidx == 3 ? w(s1, 1026, is_raw_star) : (fidx == 5 ? w(s1, 1027, is_raw_star) : s1) in
  iterate(parse_list_step, fend - fstart + 1, s2, fstart, fend);

fn parse_cron_expr(s:ints, len:int) -> ints =
  let s1 = split_fields(reset_cron(s), len) in
  r(s1, 1024) != 0 ? s1 :
  let nf = r(s1, 1025) in
  let off = nf == 6 ? 1 : 0 in
  // Seconds: either field 0 (when 6-field) or fixed 0 (when 5-field)
  let s2 = nf == 6 ?
    parse_field(s1, 0, r(s1, 1536), r(s1, 1537), 0, 59, 512) :
    w(s1, 512, 1) in
  let s3 = parse_field(s2, 1, r(s2, 1536 + off * 2), r(s2, 1537 + off * 2), 0, 59, 572) in
  let s4 = parse_field(s3, 2, r(s3, 1536 + (off + 1) * 2), r(s3, 1537 + (off + 1) * 2), 0, 23, 640) in
  let s5 = parse_field(s4, 3, r(s4, 1536 + (off + 2) * 2), r(s4, 1537 + (off + 2) * 2), 1, 31, 672) in
  let s6 = parse_field(s5, 4, r(s5, 1536 + (off + 3) * 2), r(s5, 1537 + (off + 3) * 2), 1, 12, 704) in
  parse_field(s6, 5, r(s6, 1536 + (off + 4) * 2), r(s6, 1537 + (off + 4) * 2), 0, 6, 720);

// ---------------------------------------------------------------------------
// Next-run timestamp calculation (exact POSIX DOM/DOW OR-rule)
// ---------------------------------------------------------------------------
fn day_matches_posix(s:ints, y:int, m:int, d:int) -> int =
  let dim = days_in_month(y, m) in
  d > dim ? 0 :
  let dom_star = r(s, 1026) in
  let dow_star = r(s, 1027) in
  let dom_hit = r(s, 672 + d - 1) in
  let dow = dow_from_ymd(y, m, d) in
  let dow_hit = r(s, 720 + dow) in
  (dom_star == 1 && dow_star == 1) ? 1 :
  (dom_star == 1 && dow_star == 0) ? dow_hit :
  (dom_star == 0 && dow_star == 1) ? dom_hit :
  ((dom_hit == 1 || dow_hit == 1) ? 1 : 0);

fn adv_month(s:ints, y:int, m:int) -> ints =
  m == 12 ?
    w(w(w(w(w(w(s, 1056, y + 1), 1057, 1), 1058, 1), 1059, 0), 1060, 0), 1061, 0) :
    w(w(w(w(w(s, 1057, m + 1), 1058, 1), 1059, 0), 1060, 0), 1061, 0);

fn adv_day(s:ints, y:int, m:int, d:int) -> ints =
  let dim = days_in_month(y, m) in
  d >= dim ? adv_month(s, y, m) :
  w(w(w(w(s, 1058, d + 1), 1059, 0), 1060, 0), 1061, 0);

fn adv_hour(s:ints, y:int, m:int, d:int, h:int) -> ints =
  h >= 23 ? adv_day(s, y, m, d) :
  w(w(w(s, 1059, h + 1), 1060, 0), 1061, 0);

fn adv_min(s:ints, y:int, m:int, d:int, h:int, mi:int) -> ints =
  mi >= 59 ? adv_hour(s, y, m, d, h) :
  w(w(s, 1060, mi + 1), 1061, 0);

fn adv_sec(s:ints, y:int, m:int, d:int, h:int, mi:int, se:int) -> ints =
  se >= 59 ? adv_min(s, y, m, d, h, mi) :
  w(s, 1061, se + 1);

fn next_run_step(s:ints, i:int, max_year:int) -> ints =
  r(s, 1055) != 0 ? s :
  let y = r(s, 1056) in
  y > max_year ? s :
  let m = r(s, 1057) in
  r(s, 704 + m - 1) == 0 ? adv_month(s, y, m) :
  let d = r(s, 1058) in
  day_matches_posix(s, y, m, d) == 0 ? adv_day(s, y, m, d) :
  let h = r(s, 1059) in
  r(s, 640 + h) == 0 ? adv_hour(s, y, m, d, h) :
  let mi = r(s, 1060) in
  r(s, 572 + mi) == 0 ? adv_min(s, y, m, d, h, mi) :
  let se = r(s, 1061) in
  r(s, 512 + se) == 0 ? adv_sec(s, y, m, d, h, mi, se) :
  let ts = epoch_from_ymdhms(y, m, d, h, mi, se) in
  w(w(w(w(w(w(w(w(s, 1055, 1), 1028, y), 1029, m), 1030, d), 1031, h), 1032, mi), 1033, se), 1034, ts);

fn cron_next_run(s:ints, from_ts:int) -> ints =
  r(s, 1024) != 0 ? s :
  let s1 = epoch_to_search(w(s, 1055, 0), from_ts + 1) in
  let max_y = r(s1, 1056) + 12 in
  let s2 = iterate(next_run_step, 4096, s1, max_y) in
  r(s2, 1055) == 0 ? set_err(s2, 7) : s2;

// ---------------------------------------------------------------------------
// Missed-run window checker
// ---------------------------------------------------------------------------
fn missed_step(s:ints, i:int, now_ts:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1576) != 0 ? s :
  let cur = r(s, 1065) in
  let s1 = cron_next_run(s, cur) in
  r(s1, 1024) != 0 ? s1 :
  let nxt = r(s1, 1034) in
  nxt > now_ts ? w(s1, 1576, 1) :
  let cnt = r(s1, 1035) in
  let s2 = cnt == 0 ? w(s1, 1062, nxt) : s1 in
  w(w(w(s2, 1035, cnt + 1), 1063, nxt), 1065, nxt);

fn check_missed_window(s:ints, last_run_ts:int, now_ts:int, grace_sec:int) -> ints =
  r(s, 1024) != 0 ? s :
  (now_ts < last_run_ts || grace_sec < 0) ? set_err(s, 9) :
  let s1 = w(w(w(w(w(w(s, 1035, 0), 1036, 0), 1062, 0), 1063, 0), 1064, 0), 1576, 0) in
  let s2 = w(s1, 1065, last_run_ts) in
  let s3 = iterate(missed_step, 64, s2, now_ts) in
  r(s3, 1024) != 0 ? s3 :
  let cnt = r(s3, 1035) in
  let due = cnt > 0 ? 1 : 0 in
  let in_grace = (cnt > 0 && (now_ts - r(s3, 1063)) <= grace_sec) ? 1 : 0 in
  w(w(s3, 1036, due), 1064, in_grace);

// ---------------------------------------------------------------------------
// Overlap Guard (single-flight scheduler state)
// ---------------------------------------------------------------------------
fn sched_reset_guard(s:ints) -> ints =
  w(w(w(w(w(w(s, 1037, 0), 1038, 0), 1039, 0), 1040, 0), 1066, 0), 1067, 0);

fn sched_try_start(s:ints, now_ts:int) -> ints =
  r(s, 1038) != 0 ?
    w(w(w(s, 1037, 0), 1066, r(s, 1066) + 1), 1024, 8) :
    w(w(w(w(w(s, 1037, 1), 1038, 1), 1039, now_ts), 1067, r(s, 1067) + 1), 1024, 0);

fn sched_finish_run(s:ints, end_ts:int) -> ints =
  r(s, 1038) == 0 ? s :
  w(w(w(s, 1038, 0), 1040, end_ts), 1024, 0);

// ---------------------------------------------------------------------------
// Helper to write short ASCII strings into s[0..]
// ---------------------------------------------------------------------------
fn put1(s:ints, p:int, c0:int) -> ints = w(s, p, c0);
fn put2(s:ints, p:int, c0:int, c1:int) -> ints = w(w(s, p, c0), p + 1, c1);
fn put3(s:ints, p:int, c0:int, c1:int, c2:int) -> ints = w(w(w(s, p, c0), p + 1, c1), p + 2, c2);
fn put4(s:ints, p:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  put2(put2(s, p, c0, c1), p + 2, c2, c3);
fn put5(s:ints, p:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  put1(put4(s, p, c0, c1, c2, c3), p + 4, c4);

// Record check result (idx = 1..36) - strictly linear single-use s:ints
fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? w(s, 7937, r(s, 7937) + 1) : w(s, 7939, idx);

fn rec(s:ints, idx:int, ok:int) -> ints =
  rec_ok(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

// ---------------------------------------------------------------------------
// Parser checks 1..20
// ---------------------------------------------------------------------------
// 01: "* * * * *" (9 bytes)
fn chk_01(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 42, 32, 42, 32, 42), 5, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 9) in
  let ok = (r(a, 1024) == 0 && r(a, 1025) == 5 && r(a, 1026) == 1 && r(a, 1027) == 1 &&
            r(a, 512) == 1 && r(a, 513) == 0 && r(a, 572) == 1 && r(a, 631) == 1 &&
            r(a, 640) == 1 && r(a, 663) == 1 && r(a, 672) == 1 && r(a, 702) == 1 &&
            r(a, 704) == 1 && r(a, 715) == 1 && r(a, 720) == 1 && r(a, 726) == 1) ? 1 : 0 in
  rec(a, 1, ok);

// 02: "*/15 0 12 * * *" (15 bytes)
fn chk_02(s:ints) -> ints =
  let s1 = put5(put5(put5(s, 0, 42, 47, 49, 53, 32), 5, 48, 32, 49, 50, 32), 10, 42, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 15) in
  let ok = (r(a, 1024) == 0 && r(a, 1025) == 6 &&
            r(a, 512) == 1 && r(a, 527) == 1 && r(a, 542) == 1 && r(a, 557) == 1 && r(a, 513) == 0 &&
            r(a, 572) == 1 && r(a, 573) == 0 && r(a, 652) == 1 && r(a, 651) == 0) ? 1 : 0 in
  rec(a, 2, ok);

// 03: "5-10 8-17 1-5 1-6 1-5" (21 bytes)
fn chk_03(s:ints) -> ints =
  let s1 = put5(put5(put5(put5(put1(s, 20, 53), 0, 53, 45, 49, 48, 32), 5, 56, 45, 49, 55, 32), 10, 49, 45, 53, 32, 49), 15, 45, 54, 32, 49, 45) in
  let a = parse_cron_expr(s1, 21) in
  let ok = (r(a, 1024) == 0 &&
            r(a, 576) == 0 && r(a, 577) == 1 && r(a, 582) == 1 && r(a, 583) == 0 &&
            r(a, 648) == 1 && r(a, 657) == 1 && r(a, 658) == 0 &&
            r(a, 672) == 1 && r(a, 676) == 1 && r(a, 677) == 0 &&
            r(a, 704) == 1 && r(a, 709) == 1 && r(a, 710) == 0 &&
            r(a, 720) == 0 && r(a, 721) == 1 && r(a, 725) == 1 && r(a, 726) == 0) ? 1 : 0 in
  rec(a, 3, ok);

// 04: "0,15,30 9,17 1,15 1,7 1,5" (25 bytes)
fn chk_04(s:ints) -> ints =
  let s1 = put5(put5(put5(put5(put5(s, 0, 48, 44, 49, 53, 44), 5, 51, 48, 32, 57, 44), 10, 49, 55, 32, 49, 44), 15, 49, 53, 32, 49, 44), 20, 55, 32, 49, 44, 53) in
  let a = parse_cron_expr(s1, 25) in
  let ok = (r(a, 1024) == 0 &&
            r(a, 572) == 1 && r(a, 587) == 1 && r(a, 602) == 1 && r(a, 573) == 0 &&
            r(a, 649) == 1 && r(a, 657) == 1 && r(a, 650) == 0 &&
            r(a, 672) == 1 && r(a, 686) == 1 && r(a, 673) == 0 &&
            r(a, 704) == 1 && r(a, 710) == 1 && r(a, 705) == 0 &&
            r(a, 721) == 1 && r(a, 725) == 1 && r(a, 722) == 0) ? 1 : 0 in
  rec(a, 4, ok);

// 05: "*/10 */6 */5 */3 */2" (20 bytes)
fn chk_05(s:ints) -> ints =
  let s1 = put5(put5(put5(put5(s, 0, 42, 47, 49, 48, 32), 5, 42, 47, 54, 32, 42), 10, 47, 53, 32, 42, 47), 15, 51, 32, 42, 47, 50) in
  let a = parse_cron_expr(s1, 20) in
  let ok = (r(a, 1024) == 0 && r(a, 1026) == 0 && r(a, 1027) == 0 &&
            r(a, 572) == 1 && r(a, 582) == 1 && r(a, 622) == 1 && r(a, 573) == 0 &&
            r(a, 640) == 1 && r(a, 646) == 1 && r(a, 658) == 1 &&
            r(a, 672) == 1 && r(a, 677) == 1 && r(a, 702) == 1 &&
            r(a, 704) == 1 && r(a, 707) == 1 && r(a, 713) == 1 &&
            r(a, 720) == 1 && r(a, 722) == 1 && r(a, 726) == 1) ? 1 : 0 in
  rec(a, 5, ok);

// 06: "10-25/5 2-10/3 * * *" (20 bytes)
fn chk_06(s:ints) -> ints =
  let s1 = put5(put5(put5(put5(s, 0, 49, 48, 45, 50, 53), 5, 47, 53, 32, 50, 45), 10, 49, 48, 47, 51, 32), 15, 42, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 20) in
  let ok = (r(a, 1024) == 0 &&
            r(a, 582) == 1 && r(a, 587) == 1 && r(a, 592) == 1 && r(a, 597) == 1 && r(a, 583) == 0 &&
            r(a, 642) == 1 && r(a, 645) == 1 && r(a, 648) == 1 && r(a, 649) == 0) ? 1 : 0 in
  rec(a, 6, ok);

// 07: "0 9 1 JAN,mar,DeC *" (19 bytes)
fn chk_07(s:ints) -> ints =
  let s1 = put4(put5(put5(put5(s, 0, 48, 32, 57, 32, 49), 5, 32, 74, 65, 78, 44), 10, 109, 97, 114, 44, 68), 15, 101, 67, 32, 42) in
  let a = parse_cron_expr(s1, 19) in
  let ok = (r(a, 1024) == 0 && r(a, 704) == 1 && r(a, 706) == 1 && r(a, 715) == 1 && r(a, 705) == 0 && r(a, 714) == 0) ? 1 : 0 in
  rec(a, 7, ok);

// 08: "0 9 * * MON-FRI" (15 bytes)
fn chk_08(s:ints) -> ints =
  let s1 = put5(put5(put5(s, 0, 48, 32, 57, 32, 42), 5, 32, 42, 32, 77, 79), 10, 78, 45, 70, 82, 73) in
  let a = parse_cron_expr(s1, 15) in
  let ok = (r(a, 1024) == 0 && r(a, 720) == 0 && r(a, 721) == 1 && r(a, 725) == 1 && r(a, 726) == 0) ? 1 : 0 in
  rec(a, 8, ok);

// 09: "0 0 * * 7" (9 bytes) -> dow 7 normalized to Sunday 0
fn chk_09(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 48, 32, 48, 32, 42), 5, 32, 42, 32, 55) in
  let a = parse_cron_expr(s1, 9) in
  let ok = (r(a, 1024) == 0 && r(a, 720) == 1 && r(a, 721) == 0 && r(a, 726) == 0) ? 1 : 0 in
  rec(a, 9, ok);

// 10: Leap year math
fn chk_10(s:ints) -> ints =
  let ok = (is_leap(2000) == 1 && is_leap(1900) == 0 && is_leap(2024) == 1 && is_leap(2025) == 0 &&
            days_in_month(2024, 2) == 29 && days_in_month(2025, 2) == 28 &&
            days_in_month(2026, 4) == 30 && days_in_month(2026, 1) == 31) ? 1 : 0 in
  rec(s, 10, ok);

// 11: Reject empty expression -> err=1
fn chk_11(s:ints) -> ints =
  let a = parse_cron_expr(s, 0) in
  rec(a, 11, r(a, 1024) == 1 ? 1 : 0);

// 12: Reject 4 fields and 7 fields -> err=2
fn chk_12(s:ints) -> ints =
  let s1 = put2(put5(s, 0, 42, 32, 42, 32, 42), 5, 32, 42) in
  let a = parse_cron_expr(s1, 7) in
  let e1 = r(a, 1024) in
  let s2 = put3(put5(put5(a, 0, 42, 32, 42, 32, 42), 5, 32, 42, 32, 42, 32), 10, 42, 32, 42) in
  let b1 = parse_cron_expr(s2, 13) in
  rec(b1, 12, (e1 == 2 && r(b1, 1024) == 2) ? 1 : 0);

// 13: Reject min=60 -> err=4
fn chk_13(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 54, 48, 32, 42, 32), 5, 42, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 10) in
  rec(a, 13, r(a, 1024) == 4 ? 1 : 0);

// 14: Reject hour=24 -> err=4
fn chk_14(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 42, 32, 50, 52, 32), 5, 42, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 10) in
  rec(a, 14, r(a, 1024) == 4 ? 1 : 0);

// 15: Reject dom=0 and dom=32 -> err=4
fn chk_15(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 42, 32, 42, 32, 48), 5, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 9) in
  let e1 = r(a, 1024) in
  let s2 = put5(put5(a, 0, 42, 32, 42, 32, 51), 5, 50, 32, 42, 32, 42) in
  let b1 = parse_cron_expr(s2, 10) in
  rec(b1, 15, (e1 == 4 && r(b1, 1024) == 4) ? 1 : 0);

// 16: Reject month=0 and month=13 -> err=4
fn chk_16(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 42, 32, 42, 32, 42), 5, 32, 48, 32, 42) in
  let a = parse_cron_expr(s1, 9) in
  let e1 = r(a, 1024) in
  let s2 = put5(put5(a, 0, 42, 32, 42, 32, 42), 5, 32, 49, 51, 32, 42) in
  let b1 = parse_cron_expr(s2, 10) in
  rec(b1, 16, (e1 == 4 && r(b1, 1024) == 4) ? 1 : 0);

// 17: Reject dow=8 -> err=4
fn chk_17(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 42, 32, 42, 32, 42), 5, 32, 42, 32, 56) in
  let a = parse_cron_expr(s1, 9) in
  rec(a, 17, r(a, 1024) == 4 ? 1 : 0);

// 18: Reject step=0 ("*/0 * * * *" and "1-10/0 * * * *") -> err=6
fn chk_18(s:ints) -> ints =
  let s1 = put5(put5(put1(s, 10, 42), 0, 42, 47, 48, 32, 42), 5, 32, 42, 32, 42, 32) in
  let a = parse_cron_expr(s1, 11) in
  let e1 = r(a, 1024) in
  let s2 = put4(put5(put5(a, 0, 49, 45, 49, 48, 47), 5, 48, 32, 42, 32, 42), 10, 32, 42, 32, 42) in
  let b1 = parse_cron_expr(s2, 14) in
  rec(b1, 18, (e1 == 6 && r(b1, 1024) == 6) ? 1 : 0);

// 19: Reject reversed range "10-5 * * * *" -> err=5
fn chk_19(s:ints) -> ints =
  let s1 = put5(put5(put2(s, 10, 32, 42), 0, 49, 48, 45, 53, 32), 5, 42, 32, 42, 32, 42) in
  let a = parse_cron_expr(s1, 12) in
  rec(a, 19, r(a, 1024) == 5 ? 1 : 0);

// 20: Reject malformed tokens ("abc * * * *", "1, * * * *", "*/ * * * *") -> err=3
fn chk_20(s:ints) -> ints =
  let s1 = put5(put5(put1(s, 10, 42), 0, 97, 98, 99, 32, 42), 5, 32, 42, 32, 42, 32) in
  let a = parse_cron_expr(s1, 11) in
  let e1 = r(a, 1024) in
  let s2 = put5(put5(a, 0, 49, 44, 32, 42, 32), 5, 42, 32, 42, 32, 42) in
  let b1 = parse_cron_expr(s2, 10) in
  let e2 = r(b1, 1024) in
  let s3 = put5(put5(b1, 0, 42, 47, 32, 42, 32), 5, 42, 32, 42, 32, 42) in
  let c1 = parse_cron_expr(s3, 10) in
  rec(c1, 20, (e1 == 3 && e2 == 3 && r(c1, 1024) == 3) ? 1 : 0);

// ---------------------------------------------------------------------------
// Scheduler checks 21..36
// ---------------------------------------------------------------------------
// 21: Next-run 5-field "*/15 * * * *" from 2026-01-01 00:00:00 -> 2026-01-01 00:15:00
fn chk_21(s:ints) -> ints =
  let s1 = put5(put5(put2(s, 10, 32, 42), 0, 42, 47, 49, 53, 32), 5, 42, 32, 42, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 12), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2026, 1, 1, 0, 15, 0) in
  rec(a, 21, (r(a, 1024) == 0 && r(a, 1034) == exp) ? 1 : 0);

// 22: Next-run 6-field "*/20 * * * * *" from 2026-01-01 00:00:05 -> 2026-01-01 00:00:20
fn chk_22(s:ints) -> ints =
  let s1 = put4(put5(put5(s, 0, 42, 47, 50, 48, 32), 5, 42, 32, 42, 32, 42), 10, 32, 42, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 14), epoch_from_ymdhms(2026, 1, 1, 0, 0, 5)) in
  let exp = epoch_from_ymdhms(2026, 1, 1, 0, 0, 20) in
  rec(a, 22, (r(a, 1024) == 0 && r(a, 1034) == exp) ? 1 : 0);

// 23: Rollover "0 0 1 1 *" from 2026-12-31 23:59:00 -> 2027-01-01 00:00:00
fn chk_23(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 48, 32, 48, 32, 49), 5, 32, 49, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 9), epoch_from_ymdhms(2026, 12, 31, 23, 59, 0)) in
  let exp = epoch_from_ymdhms(2027, 1, 1, 0, 0, 0) in
  rec(a, 23, (r(a, 1024) == 0 && r(a, 1034) == exp && r(a, 1028) == 2027) ? 1 : 0);

// 24: Leap year Feb 29 "0 0 29 2 *" from 2024-02-28 12:00:00 -> 2024-02-29 00:00:00
fn chk_24(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 48, 32, 48, 32, 50), 5, 57, 32, 50, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 10), epoch_from_ymdhms(2024, 2, 28, 12, 0, 0)) in
  let exp = epoch_from_ymdhms(2024, 2, 29, 0, 0, 0) in
  rec(a, 24, (r(a, 1024) == 0 && r(a, 1034) == exp && r(a, 1030) == 29) ? 1 : 0);

// 25: Feb 29 across non-leap years "0 0 29 2 *" from 2024-03-01 00:00:00 -> 2028-02-29 00:00:00
fn chk_25(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 48, 32, 48, 32, 50), 5, 57, 32, 50, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 10), epoch_from_ymdhms(2024, 3, 1, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2028, 2, 29, 0, 0, 0) in
  rec(a, 25, (r(a, 1024) == 0 && r(a, 1034) == exp && r(a, 1028) == 2028) ? 1 : 0);

// 26: Impossible cron date "0 0 30 2 *" -> err=7
fn chk_26(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 48, 32, 48, 32, 51), 5, 48, 32, 50, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 10), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  rec(a, 26, r(a, 1024) == 7 ? 1 : 0);

// 27: Impossible cron date "0 0 31 4 *" -> err=7
fn chk_27(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 48, 32, 48, 32, 51), 5, 49, 32, 52, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 10), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  rec(a, 27, r(a, 1024) == 7 ? 1 : 0);

// 28: validate_date rejects impossible dates, accepts 2024-02-29
fn chk_28(s:ints) -> ints =
  let a = validate_date(s, 2025, 2, 29) in
  let e1 = r(a, 1024) in
  let b1 = validate_date(a, 2026, 4, 31) in
  let e2 = r(b1, 1024) in
  let c1 = validate_date(b1, 2026, 13, 1) in
  let e3 = r(c1, 1024) in
  let d1 = validate_date(c1, 2024, 2, 29) in
  rec(d1, 28, (e1 == 7 && e2 == 7 && e3 == 7 && r(d1, 1024) == 0 && r(d1, 1042) == 1) ? 1 : 0);

// 29: POSIX OR-rule "0 0 15 * FRI" from 2026-01-01 (Thu) -> 2026-01-02 (Fri, OR match!)
fn chk_29(s:ints) -> ints =
  let s1 = put2(put5(put5(s, 0, 48, 32, 48, 32, 49), 5, 53, 32, 42, 32, 70), 10, 82, 73) in
  let a = cron_next_run(parse_cron_expr(s1, 12), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2026, 1, 2, 0, 0, 0) in
  rec(a, 29, (r(a, 1024) == 0 && r(a, 1026) == 0 && r(a, 1027) == 0 && r(a, 1034) == exp) ? 1 : 0);

// 30: POSIX OR-rule "0 0 15 * FRI" from 2026-01-09 (Fri) -> 2026-01-15 (Thu, dom=15 OR match!)
fn chk_30(s:ints) -> ints =
  let s1 = put2(put5(put5(s, 0, 48, 32, 48, 32, 49), 5, 53, 32, 42, 32, 70), 10, 82, 73) in
  let a = cron_next_run(parse_cron_expr(s1, 12), epoch_from_ymdhms(2026, 1, 9, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2026, 1, 15, 0, 0, 0) in
  rec(a, 30, (r(a, 1024) == 0 && r(a, 1034) == exp) ? 1 : 0);

// 31: POSIX DOM-only "0 0 15 * *" from 2026-01-01 -> 2026-01-15
fn chk_31(s:ints) -> ints =
  let s1 = put5(put5(s, 0, 48, 32, 48, 32, 49), 5, 53, 32, 42, 32, 42) in
  let a = cron_next_run(parse_cron_expr(s1, 10), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2026, 1, 15, 0, 0, 0) in
  rec(a, 31, (r(a, 1024) == 0 && r(a, 1026) == 0 && r(a, 1027) == 1 && r(a, 1034) == exp) ? 1 : 0);

// 32: POSIX DOW-only "0 0 * * MON" from 2026-01-01 (Thu) -> 2026-01-05 (Mon)
fn chk_32(s:ints) -> ints =
  let s1 = put1(put5(put5(s, 0, 48, 32, 48, 32, 42), 5, 32, 42, 32, 77, 79), 10, 78) in
  let a = cron_next_run(parse_cron_expr(s1, 11), epoch_from_ymdhms(2026, 1, 1, 0, 0, 0)) in
  let exp = epoch_from_ymdhms(2026, 1, 5, 0, 0, 0) in
  rec(a, 32, (r(a, 1024) == 0 && r(a, 1026) == 1 && r(a, 1027) == 0 && r(a, 1034) == exp) ? 1 : 0);

// 33: Missed-window inside grace: "0 * * * *", last=00:00, now=03:30, grace=2400 -> count=3, due=1, within=1
fn chk_33(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 48, 32, 42, 32, 42), 5, 32, 42, 32, 42) in
  let last_ts = epoch_from_ymdhms(2026, 1, 1, 0, 0, 0) in
  let now_ts = epoch_from_ymdhms(2026, 1, 1, 3, 30, 0) in
  let a = check_missed_window(parse_cron_expr(s1, 9), last_ts, now_ts, 2400) in
  let ok = (r(a, 1024) == 0 && r(a, 1035) == 3 && r(a, 1036) == 1 && r(a, 1064) == 1 &&
            r(a, 1062) == epoch_from_ymdhms(2026, 1, 1, 1, 0, 0) &&
            r(a, 1063) == epoch_from_ymdhms(2026, 1, 1, 3, 0, 0)) ? 1 : 0 in
  rec(a, 33, ok);

// 34: Missed-window outside grace: grace=600 -> count=3, due=1, within=0
fn chk_34(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 48, 32, 42, 32, 42), 5, 32, 42, 32, 42) in
  let last_ts = epoch_from_ymdhms(2026, 1, 1, 0, 0, 0) in
  let now_ts = epoch_from_ymdhms(2026, 1, 1, 3, 30, 0) in
  let a = check_missed_window(parse_cron_expr(s1, 9), last_ts, now_ts, 600) in
  let ok = (r(a, 1024) == 0 && r(a, 1035) == 3 && r(a, 1036) == 1 && r(a, 1064) == 0) ? 1 : 0 in
  rec(a, 34, ok);

// 35: Missed-window invalid timestamps -> err=9
fn chk_35(s:ints) -> ints =
  let s1 = put4(put5(s, 0, 48, 32, 42, 32, 42), 5, 32, 42, 32, 42) in
  let p = parse_cron_expr(s1, 9) in
  let a = check_missed_window(p, 2000, 1000, 60) in
  let e1 = r(a, 1024) in
  let b1 = check_missed_window(w(a, 1024, 0), 1000, 2000, -1) in
  rec(b1, 35, (e1 == 9 && r(b1, 1024) == 9) ? 1 : 0);

// 36: Overlap guard lifecycle
fn chk_36(s:ints) -> ints =
  let s1 = sched_try_start(sched_reset_guard(s), 100) in
  let ok1 = (r(s1, 1024) == 0 && r(s1, 1037) == 1 && r(s1, 1038) == 1) ? 1 : 0 in
  let s2 = sched_try_start(s1, 120) in
  let ok2 = (r(s2, 1024) == 8 && r(s2, 1037) == 0 && r(s2, 1066) == 1) ? 1 : 0 in
  let s3 = sched_finish_run(s2, 150) in
  let ok3 = (r(s3, 1024) == 0 && r(s3, 1038) == 0 && r(s3, 1040) == 150) ? 1 : 0 in
  let s4 = sched_try_start(s3, 200) in
  let ok4 = (r(s4, 1024) == 0 && r(s4, 1037) == 1 && r(s4, 1038) == 1 && r(s4, 1067) == 2) ? 1 : 0 in
  rec(s4, 36, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_p1(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_p2(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))));

fn run_s1(s:ints) -> ints =
  chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))));

fn run_s2(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 20, w(s, 1571, 0), 7944, 1571) in
  let s2 = iterate(sum_range_step, 16, w(s1, 1572, 0), 7964, 1572) in
  let parser_ok = r(s2, 1571) == 20 ? 1 : 0 in
  let sched_ok = r(s2, 1572) == 16 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 36 && total == 36 && parser_ok == 1 && sched_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, parser_ok), 7941, sched_ok), 7942, 1), 7943, 1129467726);

fn main(s:ints) -> ints =
  finish(run_s2(run_s1(run_p2(run_p1(zero_range(s, 7936, 48))))));
