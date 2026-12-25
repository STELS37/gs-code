// Standalone Pure-GS Zero-Libc RFC 3339 / ISO 8601 Datetime & Duration Gate
// Subsystem: selfhost-pure-gs/integrations/datetime-rfc3339-pure-gs/datetime_rfc3339_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Features:
//   - Strict RFC 3339 parser/validator: YYYY-MM-DD[Tt]HH:MM:SS(.frac)?([Zz]|±HH:MM)
//   - Leap year math (2000, 2024 leap; 1900, 2100 non-leap) & impossible date rejection
//   - Exact Howard Hinnant civil <-> Unix days/epoch conversion (overflow-free for 0001..9999)
//   - Timezone offset normalization to UTC (+HH:MM / -HH:MM / Z)
//   - Deterministic RFC 3339 UTC formatter (YYYY-MM-DDTHH:MM:SSZ)
//   - ISO 8601 duration parser/validator/arithmetic: P[n]Y[n]M[n]DT[n]H[n]M[n]S
//   - Fail-closed rejection on malformed, negative, duplicate/out-of-order, and overflow inputs
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..255]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1071] : Output metadata & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_FORMAT, 3=IMPOSSIBLE_DATE, 4=OUT_OF_RANGE,
//                      5=NEGATIVE_DUR, 6=OVERFLOW, 7=DUP_OR_ORDER, 8=EMPTY_DUR)
//     1025..1030 = year, month, day, hour, min, sec
//     1031 = frac_ns, 1032 = frac_digits, 1033 = tz_offset_sec
//     1034 = utc_days (since 1970-01-01), 1035 = utc_sod (0..86399)
//     1036 = epoch_sec (when epoch_fits==1), 1037 = epoch_fits (0/1), 1038 = is_leap_res
//     1039 = out_len
//     1040..1045 = utc_year, utc_month, utc_day, utc_hour, utc_min, utc_sec
//     1046..1051 = dur_years, dur_months, dur_days, dur_hours, dur_mins, dur_secs
//     1052 = dur_total_sec (fixed D/H/M/S durations)
//   s[2048..2175] : Formatter output buffer (1 byte per i32 word)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, rfc_ok, dur_ok, abi_ver, magic)
//     magic = 1380332345 (0x52464339 "RFC9"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn dig(s:ints, p:int) -> int = b(s, p) - 48;

fn parse_d2_ok(s:ints, p:int) -> int =
  (is_digit(b(s, p)) == 1 && is_digit(b(s, p + 1)) == 1) ? 1 : 0;

fn parse_d4_ok(s:ints, p:int) -> int =
  (parse_d2_ok(s, p) == 1 && parse_d2_ok(s, p + 2) == 1) ? 1 : 0;

fn d2(s:ints, p:int) -> int = dig(s, p) * 10 + dig(s, p + 1);
fn d4(s:ints, p:int) -> int = d2(s, p) * 100 + d2(s, p + 2);

// ---------------------------------------------------------------------------
// Gregorian calendar & Howard Hinnant civil <-> days/epoch
// ---------------------------------------------------------------------------
fn is_leap(y:int) -> int =
  (y % 400) == 0 ? 1 : ((y % 100) == 0 ? 0 : ((y % 4) == 0 ? 1 : 0));

fn days_in_month(y:int, m:int) -> int =
  m == 2 ? (is_leap(y) == 1 ? 29 : 28) :
  (m == 4 || m == 6 || m == 9 || m == 11) ? 30 : 31;

// Howard Hinnant days_from_civil: exact for all Gregorian dates 0001..9999
fn days_from_civil(y:int, m:int, d:int) -> int =
  let y2 = m <= 2 ? (y - 1) : y in
  let era = y2 >= 0 ? (y2 / 400) : ((y2 - 399) / 400) in
  let yoe = y2 - era * 400 in
  let mp = m > 2 ? (m - 3) : (m + 9) in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

// Howard Hinnant civil_from_days -> writes year, month, day into (yo, mo, do)
fn civil_from_days_at(s:ints, days:int, base:int) -> ints =
  let z = days + 719468 in
  let era = z >= 0 ? (z / 146097) : ((z - 146096) / 146097) in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - (153 * mp + 2) / 5 + 1 in
  let m = mp < 10 ? (mp + 3) : (mp - 9) in
  let yf = m <= 2 ? (y + 1) : y in
  w(w(w(s, base, yf), base + 1, m), base + 2, d);

fn sod_from_hms(h:int, mi:int, se:int) -> int = h * 3600 + mi * 60 + se;

// Non-recursive normalization (at most 1 day shift for valid ±23:59 TZ offset)
fn norm_utc_once(s:ints, days:int, raw_sod:int) -> ints =
  raw_sod < 0 ?
    w(w(s, 1034, days - 1), 1035, raw_sod + 86400) :
  raw_sod >= 86400 ?
    w(w(s, 1034, days + 1), 1035, raw_sod - 86400) :
    w(w(s, 1034, days), 1035, raw_sod);

fn fill_utc_civil_and_epoch(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let d = r(s, 1034) in
  let sod = r(s, 1035) in
  let h = sod / 3600 in
  let rem = sod - h * 3600 in
  let mi = rem / 60 in
  let se = rem - mi * 60 in
  let fits = (d >= -24854 && d <= 24854) ? 1 : 0 in
  let ep = fits == 1 ? (d * 86400 + sod) : 0 in
  civil_from_days_at(
    w(w(w(w(w(s, 1043, h), 1044, mi), 1045, se), 1037, fits), 1036, ep),
    d, 1040);

// ---------------------------------------------------------------------------
// RFC 3339 Parser & Validator (zero recursion, strict linear s:ints)
// ---------------------------------------------------------------------------
fn reset_out(s:ints) -> ints = zero_range(s, 1024, 48);

fn frac_scan_step(s:ints, i:int, len:int) -> ints =
  r(s, 1059) != 0 ? s :
  r(s, 1056) >= len ? w(s, 1059, 1) :
  is_digit(b(s, r(s, 1056))) == 0 ? w(s, 1059, 1) :
  let ns = r(s, 1031) in
  let fd = r(s, 1032) in
  let ns2 = fd < 9 ? (ns * 10 + dig(s, r(s, 1056))) : ns in
  let fd2 = fd < 9 ? (fd + 1) : fd in
  w(w(w(s, 1031, ns2), 1032, fd2), 1056, r(s, 1056) + 1);

fn scale_ns_step(s:ints, i:int) -> ints =
  w(s, 1031, r(s, 1031) * 10);

fn scale_ns_finish(s:ints) -> ints =
  r(s, 1032) == 0 ? set_err(s, 2) :
  r(s, 1032) >= 9 ? s :
  iterate(scale_ns_step, 9 - r(s, 1032), s);

fn parse_rfc3339_frac(s:ints, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1056) >= len ? set_err(s, 2) :
  b(s, r(s, 1056)) != 46 ? s :
  scale_ns_finish(
    iterate(frac_scan_step, len - r(s, 1056),
      w(w(w(w(s, 1056, r(s, 1056) + 1), 1031, 0), 1032, 0), 1059, 0), len));

fn parse_tz_offset_nums(s:ints, p:int, sign:int, len:int) -> ints =
  (p + 5 != len) ? set_err(s, 2) :
  (parse_d2_ok(s, p) == 0 || b(s, p + 2) != 58 || parse_d2_ok(s, p + 3) == 0) ? set_err(s, 2) :
  (d2(s, p) >= 24 || d2(s, p + 3) >= 60) ? set_err(s, 4) :
  w(w(s, 1033, sign * (d2(s, p) * 3600 + d2(s, p + 3) * 60)), 1056, len);

fn parse_rfc3339_tz(s:ints, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1056) >= len ? set_err(s, 2) :
  (b(s, r(s, 1056)) == 90 || b(s, r(s, 1056)) == 122) ?
    (r(s, 1056) + 1 != len ? set_err(s, 2) : w(w(s, 1033, 0), 1056, len)) :
  b(s, r(s, 1056)) == 43 ? parse_tz_offset_nums(s, r(s, 1056) + 1, 1, len) :
  b(s, r(s, 1056)) == 45 ? parse_tz_offset_nums(s, r(s, 1056) + 1, -1, len) :
  set_err(s, 2);

fn validate_rfc3339_fields(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1025) < 1 || r(s, 1026) < 1 || r(s, 1026) > 12) ? set_err(s, 3) :
  (r(s, 1027) < 1 || r(s, 1027) > days_in_month(r(s, 1025), r(s, 1026))) ? set_err(s, 3) :
  (r(s, 1028) >= 24 || r(s, 1029) >= 60 || r(s, 1030) >= 60) ? set_err(s, 4) :
  w(s, 1038, is_leap(r(s, 1025)));

fn finalize_rfc3339_utc(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  fill_utc_civil_and_epoch(
    norm_utc_once(
      s,
      days_from_civil(r(s, 1025), r(s, 1026), r(s, 1027)),
      sod_from_hms(r(s, 1028), r(s, 1029), r(s, 1030)) - r(s, 1033)));

fn parse_rfc3339_fixed(s:ints, len:int) -> ints =
  len == 0 ? set_err(s, 1) :
  len < 20 ? set_err(s, 2) :
  (parse_d4_ok(s, 0) == 0 || b(s, 4) != 45 ||
   parse_d2_ok(s, 5) == 0 || b(s, 7) != 45 ||
   parse_d2_ok(s, 8) == 0 || (b(s, 10) != 84 && b(s, 10) != 116) ||
   parse_d2_ok(s, 11) == 0 || b(s, 13) != 58 ||
   parse_d2_ok(s, 14) == 0 || b(s, 16) != 58 ||
   parse_d2_ok(s, 17) == 0) ? set_err(s, 2) :
  w(w(w(w(w(w(w(s,
    1025, d4(s, 0)),
    1026, d2(s, 5)),
    1027, d2(s, 8)),
    1028, d2(s, 11)),
    1029, d2(s, 14)),
    1030, d2(s, 17)),
    1056, 19);

fn parse_rfc3339(s:ints, len:int) -> ints =
  finalize_rfc3339_utc(
    parse_rfc3339_tz(
      parse_rfc3339_frac(
        validate_rfc3339_fields(
          parse_rfc3339_fixed(reset_out(s), len)),
        len),
      len));

// Format UTC (s[1040..1045]) as "YYYY-MM-DDTHH:MM:SSZ" (20 bytes) into s[2048..2067]
fn put_d2_buf(s:ints, dst:int, v:int) -> ints =
  w(w(s, dst, 48 + (v / 10) % 10), dst + 1, 48 + v % 10);

fn put_d4_buf(s:ints, dst:int, v:int) -> ints =
  put_d2_buf(put_d2_buf(s, dst, v / 100), dst + 2, v % 100);

fn format_rfc3339_utc(s:ints) -> ints =
  w(w(put_d2_buf(w(put_d2_buf(w(put_d2_buf(w(put_d2_buf(w(put_d2_buf(w(put_d4_buf(s, 2048, r(s, 1040)),
    2052, 45), 2053, r(s, 1041)),
    2055, 45), 2056, r(s, 1042)),
    2058, 84), 2059, r(s, 1043)),
    2061, 58), 2062, r(s, 1044)),
    2064, 58), 2065, r(s, 1045)),
    2067, 90), 1039, 20);

// ---------------------------------------------------------------------------
// ISO 8601 Duration Parser: P[n]Y[n]M[n]DT[n]H[n]M[n]S
// ---------------------------------------------------------------------------
fn dur_apply_comp(s:ints, ch:int, v:int, in_t:int, mask:int) -> ints =
  v > 1000000 ? set_err(s, 6) :
  (in_t == 0 && ch == 89) ?
    ((mask & 1) != 0 ? set_err(s, 7) : w(w(w(w(w(s, 1046, v), 1054, mask | 1), 1055, 1), 1057, 0), 1058, 0)) :
  (in_t == 0 && ch == 77) ?
    (((mask & 2) != 0 || (mask & 4) != 0) ? set_err(s, 7) : w(w(w(w(w(s, 1047, v), 1054, mask | 2), 1055, 1), 1057, 0), 1058, 0)) :
  (in_t == 0 && ch == 68) ?
    ((mask & 4) != 0 ? set_err(s, 7) : w(w(w(w(w(s, 1048, v), 1054, mask | 4), 1055, 1), 1057, 0), 1058, 0)) :
  (in_t == 1 && ch == 72) ?
    ((mask & 8) != 0 ? set_err(s, 7) : w(w(w(w(w(w(s, 1049, v), 1054, mask | 8), 1055, 1), 1057, 0), 1058, 0), 1060, 0)) :
  (in_t == 1 && ch == 77) ?
    (((mask & 16) != 0 || (mask & 32) != 0) ? set_err(s, 7) : w(w(w(w(w(w(s, 1050, v), 1054, mask | 16), 1055, 1), 1057, 0), 1058, 0), 1060, 0)) :
  (in_t == 1 && ch == 83) ?
    ((mask & 32) != 0 ? set_err(s, 7) : w(w(w(w(w(w(s, 1051, v), 1054, mask | 32), 1055, 1), 1057, 0), 1058, 0), 1060, 0)) :
  set_err(s, 2);

fn dur_step_char(s:ints, c:int) -> ints =
  c == 45 ? set_err(s, 5) :
  is_digit(c) == 1 ?
    (r(s, 1057) > 1000000 ? set_err(s, 6) :
      w(w(s, 1057, r(s, 1057) * 10 + (c - 48)), 1058, 1)) :
  c == 84 ?
    ((r(s, 1053) == 1 || r(s, 1058) == 1) ? set_err(s, 2) : w(w(s, 1053, 1), 1060, 1)) :
  r(s, 1058) == 0 ? set_err(s, 2) :
  dur_apply_comp(s, c, r(s, 1057), r(s, 1053), r(s, 1054));

fn dur_scan_step(s:ints, i:int) -> ints =
  r(s, 1024) != 0 ? s : dur_step_char(s, b(s, 1 + i));

fn finalize_duration(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1058) != 0 ? set_err(s, 2) :
  r(s, 1055) == 0 ? set_err(s, 8) :
  r(s, 1060) != 0 ? set_err(s, 2) :
  let d = r(s, 1048) in
  let h = r(s, 1049) in
  let mi = r(s, 1050) in
  let se = r(s, 1051) in
  (d > 20000 || h > 500000 || mi > 1000000 || se > 1000000) ? set_err(s, 6) :
  w(s, 1052, d * 86400 + h * 3600 + mi * 60 + se);

fn parse_duration(s:ints, len:int) -> ints =
  let s0 = reset_out(s) in
  len == 0 ? set_err(s0, 1) :
  b(s0, 0) == 45 ? set_err(s0, 5) :
  b(s0, 0) != 80 ? set_err(s0, 2) :
  len == 1 ? set_err(s0, 8) :
  finalize_duration(iterate(dur_scan_step, len - 1, s0));

// Add parsed duration (Y/M with month-end clamp, then D/H/M/S) to UTC civil in s[1040..1045]
fn add_ym_clamp(s:ints, y:int, m:int, d:int, add_y:int, add_m:int) -> ints =
  let total_m = (y + add_y) * 12 + (m - 1) + add_m in
  let ny = total_m / 12 in
  let nm = total_m % 12 + 1 in
  let dim = days_in_month(ny, nm) in
  let nd = d > dim ? dim : d in
  w(w(w(s, 1040, ny), 1041, nm), 1042, nd);

fn add_fixed_sec_to_utc(s:ints, delta_sec:int) -> ints =
  let cur_d = days_from_civil(r(s, 1040), r(s, 1041), r(s, 1042)) in
  let cur_sod = sod_from_hms(r(s, 1043), r(s, 1044), r(s, 1045)) in
  let add_d = delta_sec / 86400 in
  let rem_s = delta_sec - add_d * 86400 in
  let nsod = cur_sod + rem_s in
  let carry = nsod >= 86400 ? 1 : (nsod < 0 ? -1 : 0) in
  let fd = cur_d + add_d + carry in
  let fs = nsod - carry * 86400 in
  fill_utc_civil_and_epoch(w(w(s, 1034, fd), 1035, fs));

fn add_duration_to_utc(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  add_fixed_sec_to_utc(
    add_ym_clamp(s, r(s, 1040), r(s, 1041), r(s, 1042), r(s, 1046), r(s, 1047)),
    r(s, 1052));

// ---------------------------------------------------------------------------
// Buffer putters & linear check recorder
// ---------------------------------------------------------------------------
fn p1(s:ints, p:int, c0:int) -> ints = w(s, p, c0);
fn p2(s:ints, p:int, c0:int, c1:int) -> ints = w(w(s, p, c0), p + 1, c1);
fn p4(s:ints, p:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  p2(p2(s, p, c0, c1), p + 2, c2, c3);
fn p5(s:ints, p:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  p1(p4(s, p, c0, c1, c2, c3), p + 4, c4);

// Write "YYYY-MM-DDTHH:MM:SSZ" template helper
fn put_ymd_hms(s:ints, y0:int, y1:int, y2:int, y3:int, m0:int, m1:int, d0:int, d1:int,
               h0:int, h1:int, mi0:int, mi1:int, se0:int, se1:int) -> ints =
  p4(p5(p5(p5(s, 0, y0, y1, y2, y3, 45), 5, m0, m1, 45, d0, d1), 10, 84, h0, h1, 58, mi0), 15, mi1, 58, se0, se1);

fn put_rfc_z(s:ints, y0:int, y1:int, y2:int, y3:int, m0:int, m1:int, d0:int, d1:int,
             h0:int, h1:int, mi0:int, mi1:int, se0:int, se1:int) -> ints =
  w(put_ymd_hms(s, y0, y1, y2, y3, m0, m1, d0, d1, h0, h1, mi0, mi1, se0, se1), 19, 90);

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? w(s, 7937, r(s, 7937) + 1) : w(s, 7939, idx);

fn rec(s:ints, idx:int, ok:int) -> ints =
  rec_ok(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

// ---------------------------------------------------------------------------
// Checks 1..20: RFC 3339 Parsing, Validation & Formatting
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 49, 50, 50, 53, 50, 51, 51, 48, 52, 53), 20) in
  let ok = (r(a, 1024) == 0 && r(a, 1025) == 2026 && r(a, 1026) == 12 && r(a, 1027) == 25 &&
            r(a, 1028) == 23 && r(a, 1029) == 30 && r(a, 1030) == 45 && r(a, 1033) == 0) ? 1 : 0 in
  rec(a, 1, ok);

fn chk_02(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 49, 57, 55, 48, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 20) in
  let ok = (r(a, 1024) == 0 && r(a, 1034) == 0 && r(a, 1035) == 0 && r(a, 1036) == 0 && r(a, 1037) == 1) ? 1 : 0 in
  rec(a, 2, ok);

fn chk_03(s:ints) -> ints =
  let s1 = p5(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 50, 48, 51, 48, 52, 48, 53), 19, 46, 49, 50, 51, 90) in
  let a = parse_rfc3339(s1, 24) in
  let ok = (r(a, 1024) == 0 && r(a, 1031) == 123000000 && r(a, 1032) == 3) ? 1 : 0 in
  rec(a, 3, ok);

fn chk_04(s:ints) -> ints =
  let s1 = p1(p5(p5(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 19, 46, 49, 50, 51, 52), 24, 53, 54, 55, 56, 57), 29, 90) in
  let a = parse_rfc3339(s1, 30) in
  let ok = (r(a, 1024) == 0 && r(a, 1031) == 123456789 && r(a, 1032) == 9) ? 1 : 0 in
  rec(a, 4, ok);

fn chk_05(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 50, 48, 48, 48, 48), 19, 43, 48, 51, 58), 23, 48, 48) in
  let a = parse_rfc3339(s1, 25) in
  let ok = (r(a, 1024) == 0 && r(a, 1033) == 10800 &&
            r(a, 1040) == 2025 && r(a, 1041) == 12 && r(a, 1042) == 31 && r(a, 1043) == 23) ? 1 : 0 in
  rec(a, 5, ok);

fn chk_06(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 50, 48, 48, 48, 48, 48), 19, 45, 48, 53, 58), 23, 51, 48) in
  let a = parse_rfc3339(s1, 25) in
  let ok = (r(a, 1024) == 0 && r(a, 1033) == -19800 &&
            r(a, 1040) == 2026 && r(a, 1041) == 1 && r(a, 1042) == 2 && r(a, 1043) == 1 && r(a, 1044) == 30) ? 1 : 0 in
  rec(a, 6, ok);

fn chk_07(s:ints) -> ints =
  let s1 = w(w(put_rfc_z(s, 50, 48, 50, 54, 48, 54, 49, 53, 49, 50, 48, 48, 48, 48), 10, 116), 19, 122) in
  let a = parse_rfc3339(s1, 20) in
  rec(a, 7, (r(a, 1024) == 0 && r(a, 1041) == 6 && r(a, 1042) == 15) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 48, 48, 48, 50, 50, 57, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 8, (r(a, 1024) == 0 && r(a, 1038) == 1 && r(a, 1036) == 951782400) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 52, 48, 50, 50, 57, 49, 50, 48, 48, 48, 48), 20) in
  rec(a, 9, (r(a, 1024) == 0 && r(a, 1038) == 1 && r(a, 1036) == 1709208000) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 49, 57, 48, 48, 48, 50, 50, 57, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 10, r(a, 1024) == 3 ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 49, 48, 48, 48, 50, 50, 57, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 11, r(a, 1024) == 3 ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 53, 48, 50, 50, 57, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 12, r(a, 1024) == 3 ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 48, 52, 51, 49, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 13, r(a, 1024) == 3 ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 49, 51, 48, 49, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 14, r(a, 1024) == 3 ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 48, 49, 48, 49, 50, 52, 48, 48, 48, 48), 20) in
  rec(a, 15, r(a, 1024) == 4 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 54, 48, 48, 48), 20) in
  let e1 = r(a, 1024) in
  let b1 = parse_rfc3339(put_rfc_z(a, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 54, 48), 20) in
  rec(b1, 16, (e1 == 4 && r(b1, 1024) == 4) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 19, 43, 50, 52, 58), 23, 48, 48) in
  let a = parse_rfc3339(s1, 25) in
  let e1 = r(a, 1024) in
  let s2 = p2(p4(put_ymd_hms(a, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 19, 45, 50, 52, 58), 23, 48, 48) in
  let b1 = parse_rfc3339(s2, 25) in
  rec(b1, 17, (e1 == 4 && r(b1, 1024) == 4) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = parse_rfc3339(s, 0) in
  let e1 = r(a, 1024) in
  let b1 = parse_rfc3339(a, 10) in
  rec(b1, 18, (e1 == 1 && r(b1, 1024) == 2) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = w(put_rfc_z(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 20, 88) in
  let a = parse_rfc3339(s1, 21) in
  rec(a, 19, r(a, 1024) == 2 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let a = format_rfc3339_utc(parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 49, 50, 50, 53, 50, 51, 51, 48, 52, 53), 20)) in
  let ok = (r(a, 1039) == 20 && b(a, 2048) == 50 && b(a, 2051) == 54 && b(a, 2052) == 45 &&
            b(a, 2058) == 84 && b(a, 2067) == 90) ? 1 : 0 in
  rec(a, 20, ok);

// ---------------------------------------------------------------------------
// Checks 21..30: Howard Hinnant Civil <-> Epoch & TZ Boundary Normalization
// ---------------------------------------------------------------------------
fn chk_21(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 49, 57, 54, 57, 49, 50, 51, 49, 50, 51, 53, 57, 53, 57), 20) in
  rec(a, 21, (r(a, 1024) == 0 && r(a, 1034) == -1 && r(a, 1035) == 86399 && r(a, 1036) == -1) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 52, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 22, (r(a, 1024) == 0 && r(a, 1036) == 1704067200) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 48, 48, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 23, (r(a, 1024) == 0 && r(a, 1036) == 946684800) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 53, 48, 48, 54, 49, 53, 49, 50, 48, 48, 48, 48), 20) in
  rec(a, 24, (r(a, 1024) == 0 && r(a, 1037) == 0 && r(a, 1034) == 29385 && r(a, 1035) == 43200) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 57, 57, 57, 57, 49, 50, 51, 49, 50, 51, 53, 57, 53, 57), 20) in
  rec(a, 25, (r(a, 1024) == 0 && r(a, 1037) == 0 && r(a, 1040) == 9999 && r(a, 1041) == 12 && r(a, 1042) == 31) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let a = civil_from_days_at(s, days_from_civil(2026, 3, 1), 1040) in
  rec(a, 26, (r(a, 1040) == 2026 && r(a, 1041) == 3 && r(a, 1042) == 1) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 48, 48, 48, 49, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 20) in
  rec(a, 27, (r(a, 1024) == 0 && r(a, 1034) == -719162 && r(a, 1040) == 1 && r(a, 1041) == 1 && r(a, 1042) == 1) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 52, 48, 50, 50, 57, 48, 48, 48, 48, 48, 48), 19, 43, 48, 53, 58), 23, 48, 48) in
  let a = parse_rfc3339(s1, 25) in
  rec(a, 28, (r(a, 1024) == 0 && r(a, 1040) == 2024 && r(a, 1041) == 2 && r(a, 1042) == 28 && r(a, 1043) == 19) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 50, 51, 53, 57, 48, 48), 19, 43, 50, 51, 58), 23, 53, 57) in
  let a = parse_rfc3339(s1, 25) in
  rec(a, 29, (r(a, 1024) == 0 && r(a, 1033) == 86340 && r(a, 1043) == 0 && r(a, 1044) == 0) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s1 = p2(p4(put_ymd_hms(s, 50, 48, 50, 54, 48, 49, 48, 49, 48, 48, 48, 48, 48, 48), 19, 43, 48, 50, 58), 23, 54, 48) in
  let a = parse_rfc3339(s1, 25) in
  rec(a, 30, r(a, 1024) == 4 ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 31..40: ISO 8601 Durations & Datetime Arithmetic
// ---------------------------------------------------------------------------
fn chk_31(s:ints) -> ints =
  let s1 = p4(p5(p5(s, 0, 80, 49, 89, 50, 77), 5, 51, 68, 84, 52, 72), 10, 53, 77, 54, 83) in
  let a = parse_duration(s1, 14) in
  let ok = (r(a, 1024) == 0 && r(a, 1046) == 1 && r(a, 1047) == 2 && r(a, 1048) == 3 &&
            r(a, 1049) == 4 && r(a, 1050) == 5 && r(a, 1051) == 6 &&
            r(a, 1052) == 3 * 86400 + 4 * 3600 + 5 * 60 + 6) ? 1 : 0 in
  rec(a, 31, ok);

fn chk_32(s:ints) -> ints =
  let s1 = p2(p5(s, 0, 80, 84, 49, 72, 51), 5, 48, 77) in
  let a = parse_duration(s1, 7) in
  rec(a, 32, (r(a, 1024) == 0 && r(a, 1052) == 5400) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let a = parse_duration(p2(p1(s, 0, 80), 1, 50, 68), 3) in
  rec(a, 33, (r(a, 1024) == 0 && r(a, 1048) == 2 && r(a, 1052) == 172800) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let a = parse_duration(p1(s, 0, 80), 1) in
  let e1 = r(a, 1024) in
  let b1 = parse_duration(p2(a, 0, 80, 84), 2) in
  rec(b1, 34, (e1 == 8 && r(b1, 1024) == 8) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let a = parse_duration(p4(s, 0, 45, 80, 49, 68), 4) in
  rec(a, 35, r(a, 1024) == 5 ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let a = parse_duration(p2(s, 0, 49, 68), 2) in
  let e1 = r(a, 1024) in
  let b1 = parse_duration(p2(p1(a, 0, 80), 1, 49, 72), 3) in
  let e2 = r(b1, 1024) in
  let c1 = parse_duration(p4(b1, 0, 80, 49, 68, 84), 4) in
  rec(c1, 36, (e1 == 2 && e2 == 2 && r(c1, 1024) == 2) ? 1 : 0);

fn chk_37(s:ints) -> ints =
  let a = parse_duration(p5(s, 0, 80, 49, 68, 50, 77), 5) in
  rec(a, 37, r(a, 1024) == 7 ? 1 : 0);

fn chk_38(s:ints) -> ints =
  let s1 = p4(p5(s, 0, 80, 50, 48, 48, 48), 5, 48, 48, 48, 68) in
  let a = parse_duration(s1, 9) in
  rec(a, 38, r(a, 1024) == 6 ? 1 : 0);

fn chk_39(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 52, 48, 49, 51, 49, 48, 48, 48, 48, 48, 48), 20) in
  let b1 = add_ym_clamp(a, r(a, 1040), r(a, 1041), r(a, 1042), 0, 1) in
  rec(b1, 39, (r(b1, 1040) == 2024 && r(b1, 1041) == 2 && r(b1, 1042) == 29) ? 1 : 0);

fn chk_40(s:ints) -> ints =
  let a = parse_rfc3339(put_rfc_z(s, 50, 48, 50, 54, 49, 50, 51, 49, 50, 51, 48, 48, 48, 48), 20) in
  let b1 = add_fixed_sec_to_utc(a, 7200) in
  rec(b1, 40, (r(b1, 1040) == 2027 && r(b1, 1041) == 1 && r(b1, 1042) == 1 && r(b1, 1043) == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_r1(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_r2(s:ints) -> ints =
  chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))))));

fn run_r3(s:ints) -> ints =
  chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))));

fn run_d1(s:ints) -> ints =
  chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 30, w(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_range_step, 10, w(s1, 1597, 0), 7974, 1597) in
  let rfc_ok = r(s2, 1598) == 30 ? 1 : 0 in
  let dur_ok = r(s2, 1597) == 10 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 40 && total == 40 && rfc_ok == 1 && dur_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, rfc_ok), 7941, dur_ok), 7942, 1), 7943, 1380332345);

fn main(s:ints) -> ints =
  finish(run_d1(run_r3(run_r2(run_r1(zero_range(s, 7936, 48))))));
