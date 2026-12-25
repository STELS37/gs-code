// Standalone Pure-GS Zero-Libc RFC 5545 iCalendar Parser & RRULE Evaluator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = fmt_ok (1 = checks 1..12 PASS)
//   s[16005] = ical_ok (1 = checks 13..22 PASS)
//   s[16006] = rrule_ok (1 = checks 23..42 PASS)
//   s[16007] = magic (1229144396 = 0x4943414C "ICAL")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNC_OR_BAD_EOL
//   2  = BARE_CR_OR_LF (CRLF injection guard)
//   3  = BAD_ESCAPE
//   4  = BAD_VCAL_WRAP (missing BEGIN/END:VCALENDAR)
//   5  = BAD_VEVENT_WRAP (unbalanced BEGIN/END:VEVENT)
//   6  = MISSING_UID
//   7  = MISSING_DTSTART
//   8  = BAD_DATE
//   9  = BAD_FREQ
//   10 = BAD_INTERVAL (must be >= 1)
//   11 = BAD_COUNT_OR_LIMIT (1..100 anti-DoS cap)
//   12 = COUNT_AND_UNTIL (mutually exclusive per RFC 5545)
//   13 = BAD_BYDAY
//   14 = UNBOUNDED_RRULE (neither COUNT nor UNTIL in strict mode)

import std/binary

// --- Low-level byte & memory helpers (strict linear single-use s:ints) ---

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn __l_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, b_get(s, src + i));

fn mem_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_copy_step, n, s, src, dst);

fn __l_clear_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  n <= 0 ? s : iterate(__l_clear_step, n, s, base);

fn __l_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  b_get(s, a + i) == b_get(s, b + i) ? s : ints_set(s, 7, 0);

fn mem_eq(s:ints, a:int, alen:int, b:int, blen:int) -> ints =
  alen != blen ? ints_set(s, 7, 0) :
  alen <= 0 ? ints_set(s, 7, 1) :
  iterate(__l_eq_step, alen, ints_set(s, 7, 1), a, b);

fn set_err(s:ints, code:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 2, code);

// --- Exact Integer Calendar Math ---

fn is_leap(y:int) -> int =
  ((y % 4) == 0 && (y % 100) != 0) || ((y % 400) == 0) ? 1 : 0;

fn days_in_month(y:int, m:int) -> int =
  m == 2 ? (is_leap(y) == 1 ? 29 : 28) :
  m == 4 || m == 6 || m == 9 || m == 11 ? 30 :
  m >= 1 && m <= 12 ? 31 : 0;

fn valid_ymd(y:int, m:int, d:int) -> int =
  y < 1970 || y > 2999 ? 0 :
  m < 1 || m > 12 ? 0 :
  d < 1 || d > days_in_month(y, m) ? 0 : 1;

fn ymd_pack(y:int, m:int, d:int) -> int = y * 10000 + m * 100 + d;

// Howard Hinnant civil-to-days (epoch 1970-01-01 = 0)
fn date_to_days(y:int, m:int, d:int) -> int =
  let yy = m <= 2 ? y - 1 : y in
  let era = yy / 400 in
  let yoe = yy - era * 400 in
  let mp = m > 2 ? m - 3 : m + 9 in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

// Howard Hinnant days-to-civil -> writes y=s[40], m=s[41], d=s[42]
fn days_to_date(s:ints, z0:int) -> ints =
  let z = z0 + 719468 in
  let era = z / 146097 in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - (153 * mp + 2) / 5 + 1 in
  let m = mp < 10 ? mp + 3 : mp - 9 in
  let y = m <= 2 ? y0 + 1 : y0 in
  ints_set(ints_set(ints_set(s, 40, y), 41, m), 42, d);

// Weekday: 0=MO, 1=TU, 2=WE, 3=TH, 4=FR, 5=SA, 6=SU (1970-01-01 was Thursday = 3)
fn weekday_ymd(y:int, m:int, d:int) -> int =
  let days = date_to_days(y, m, d) in
  (days + 3) % 7;

// --- RFC 5545 CRLF Unfolding & Bare CR/LF Guard ---
// Reads src[0..len], writes unfolded bytes to dst (cursor s[3]), rejects bare CR/LF.

fn __l_unfold_step(s:ints, i:int, src:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  p >= len ? s :
  let c = b_get(s, src + p) in
  c == 10 ? set_err(s, 2) :
  c == 13 ?
    (p + 1 >= len || b_get(s, src + p + 1) != 10 ? set_err(s, 2) :
     (p + 2 < len && (b_get(s, src + p + 2) == 32 || b_get(s, src + p + 2) == 9) ?
       ints_set(s, 0, p + 3) :
       let op = ints_get(s, 3, 0) in
       ints_set(ints_set(ints_set(ints_set(s, op, 13), op + 1, 10), 3, op + 2), 0, p + 2))) :
  let op = ints_get(s, 3, 0) in
  ints_set(ints_set(ints_set(s, op, c), 3, op + 1), 0, p + 1);

fn ical_unfold(s:ints, src:int, len:int, dst:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 3, dst) in
  iterate(__l_unfold_step, len, s0, src, len);

// --- RFC 5545 TEXT Unescape (\, \; \\ \n \N) ---

fn __l_unesc_step(s:ints, i:int, src:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  p >= len ? s :
  let c = b_get(s, src + p) in
  let op = ints_get(s, 3, 0) in
  c == 92 ?
    (p + 1 >= len ? set_err(s, 3) :
     let n = b_get(s, src + p + 1) in
     n == 92 ? ints_set(ints_set(ints_set(s, op, 92), 3, op + 1), 0, p + 2) :
     n == 44 ? ints_set(ints_set(ints_set(s, op, 44), 3, op + 1), 0, p + 2) :
     n == 59 ? ints_set(ints_set(ints_set(s, op, 59), 3, op + 1), 0, p + 2) :
     n == 110 || n == 78 ? ints_set(ints_set(ints_set(s, op, 10), 3, op + 1), 0, p + 2) :
     set_err(s, 3)) :
  ints_set(ints_set(ints_set(s, op, c), 3, op + 1), 0, p + 1);

fn ical_unescape(s:ints, src:int, len:int, dst:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 3, dst) in
  iterate(__l_unesc_step, len, s0, src, len);

// --- Date / Integer Slice Parsers ---

fn __l_parse_u_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let c = b_get(s, off + i) in
  c < 48 || c > 57 ? set_err(s, 8) :
  ints_set(s, 14, ints_get(s, 14, 0) * 10 + (c - 48));

fn __l_parse_s_sign(s:ints, neg:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  neg != 0 ? ints_set(s, 14, 0 - ints_get(s, 14, 0)) : s;

fn parse_signed_int(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_err(s, 10) :
  let neg = b_get(s, off) == 45 ? 1 : 0 in
  let doff = neg != 0 ? off + 1 : off in
  let dlen = neg != 0 ? len - 1 : len in
  dlen <= 0 ? set_err(s, 10) :
  __l_parse_s_sign(iterate(__l_parse_u_step, dlen, ints_set(s, 14, 0), doff), neg);

fn __l_parse_dt_check(s:ints, y:int, m:int, d:int) -> ints =
  valid_ymd(y, m, d) == 1 ?
    ints_set(ints_set(ints_set(s, 20, y), 21, m), 22, d) :
    set_err(s, 8);

fn __l_parse_dt_digits(s:ints, off:int) -> ints =
  let y = (b_get(s, off) - 48) * 1000 + (b_get(s, off + 1) - 48) * 100 + (b_get(s, off + 2) - 48) * 10 + (b_get(s, off + 3) - 48) in
  let m = (b_get(s, off + 4) - 48) * 10 + (b_get(s, off + 5) - 48) in
  let d = (b_get(s, off + 6) - 48) * 10 + (b_get(s, off + 7) - 48) in
  __l_parse_dt_check(s, y, m, d);

fn __l_dt_digit_step(s:ints, i:int, off:int) -> ints =
  let c = b_get(s, off + i) in
  c < 48 || c > 57 ? set_err(s, 8) : s;

fn __l_parse_dt_after_d(s:ints, off:int, len:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  len == 8 ? __l_parse_dt_digits(s, off) :
  len == 16 && b_get(s, off + 8) == 84 && b_get(s, off + 15) == 90 ?
    __l_parse_dt_digits(s, off) :
  set_err(s, 8);

fn parse_dt_value(s:ints, off:int, len:int) -> ints =
  len < 8 ? set_err(s, 8) :
  __l_parse_dt_after_d(iterate(__l_dt_digit_step, 8, s, off), off, len);

// --- RRULE Parser & Evaluator ---
// Registers: s[23]=freq (1=D,2=W,3=M,4=Y), s[24]=interval, s[25]=has_count, s[26]=count,
//            s[27]=has_until, s[28]=until_packed, s[29]=byday_mask, s[30]=out_count
// Output YYYYMMDD integers written at s[4200..4299]

fn __l_byday_code(a:int, b:int) -> int =
  a == 77 && b == 79 ? 1 :
  a == 84 && b == 85 ? 2 :
  a == 87 && b == 69 ? 4 :
  a == 84 && b == 72 ? 8 :
  a == 70 && b == 82 ? 16 :
  a == 83 && b == 65 ? 32 :
  a == 83 && b == 85 ? 64 : 0;

fn __l_parse_byday_step(s:ints, i:int, off:int, end:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = off + i * 3 in
  p >= end ? s :
  p + 2 > end ? set_err(s, 13) :
  let bit = __l_byday_code(b_get(s, p), b_get(s, p + 1)) in
  bit == 0 ? set_err(s, 13) :
  (p + 2 < end && b_get(s, p + 2) != 44 ? set_err(s, 13) :
   ints_set(s, 29, ints_get(s, 29, 0) | bit));

fn __l_rrule_freq(s:ints, voff:int, vlen:int) -> ints =
  vlen == 5 && b_get(s, voff) == 68 ? ints_set(s, 23, 1) :
  vlen == 6 && b_get(s, voff) == 87 ? ints_set(s, 23, 2) :
  vlen == 7 && b_get(s, voff) == 77 ? ints_set(s, 23, 3) :
  vlen == 6 && b_get(s, voff) == 89 ? ints_set(s, 23, 4) :
  set_err(s, 9);

fn __l_rrule_after_iv(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let v = ints_get(s, 14, 0) in
  v <= 0 ? set_err(s, 10) : ints_set(s, 24, v);

fn __l_rrule_after_cnt(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let v = ints_get(s, 14, 0) in
  v <= 0 || v > 100 ? set_err(s, 11) :
  ints_get(s, 27, 0) == 1 ? set_err(s, 12) :
  ints_set(ints_set(s, 25, 1), 26, v);

fn __l_rrule_after_until(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 25, 0) == 1 ? set_err(s, 12) :
  let pk = ymd_pack(ints_get(s, 20, 0), ints_get(s, 21, 0), ints_get(s, 22, 0)) in
  ints_set(ints_set(s, 27, 1), 28, pk);

fn __l_rrule_kv(s:ints, koff:int, klen:int, voff:int, vlen:int) -> ints =
  let k0 = b_get(s, koff) in
  klen == 4 && k0 == 70 ? __l_rrule_freq(s, voff, vlen) :
  klen == 8 && k0 == 73 ? __l_rrule_after_iv(parse_signed_int(s, voff, vlen)) :
  klen == 5 && k0 == 67 ? __l_rrule_after_cnt(parse_signed_int(s, voff, vlen)) :
  klen == 5 && k0 == 85 ? __l_rrule_after_until(parse_dt_value(s, voff, vlen)) :
  klen == 5 && k0 == 66 ? iterate(__l_parse_byday_step, 7, s, voff, voff + vlen) :
  set_err(s, 9);

fn __l_find_semi_step(s:ints, i:int, start:int, end:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let p = start + i in
  p >= end ? ints_set(ints_set(s, 8, end), 6, 1) :
  b_get(s, p) == 59 ? ints_set(ints_set(s, 8, p), 6, 1) :
  b_get(s, p) == 61 && ints_get(s, 9, 0) == -1 ? ints_set(s, 9, p) : s;

fn __l_rrule_part_after(s:ints, start:int, end:int) -> ints =
  let sep = ints_get(s, 8, 0) in
  let eq = ints_get(s, 9, 0) in
  eq <= start || eq >= sep ? set_err(s, 9) :
  ints_set(__l_rrule_kv(s, start, eq - start, eq + 1, sep - (eq + 1)), 0, sep < end ? sep + 1 : end);

fn __l_rrule_tok_step(s:ints, i:int, end:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  p >= end ? s :
  let s0 = ints_set(ints_set(ints_set(s, 6, 0), 8, end), 9, -1) in
  __l_rrule_part_after(iterate(__l_find_semi_step, end - p, s0, p, end), p, end);

fn __l_rrule_validate(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 23, 0) == 0 ? set_err(s, 9) :
  ints_get(s, 25, 0) == 1 && ints_get(s, 27, 0) == 1 ? set_err(s, 12) :
  ints_get(s, 25, 0) == 0 && ints_get(s, 27, 0) == 0 ? set_err(s, 14) : s;

// Save start YMD into s[50..52] before parsing UNTIL (which uses s[20..22])
fn rrule_parse_eval(s:ints, sy:int, sm:int, sd:int, roff:int, rlen:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 2, 0), 23, 0), 24, 1), 25, 0) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 26, 0), 27, 0), 28, 0), 29, 0) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 30, 0), 50, sy), 51, sm), 52, sd) in
  let s3 = ints_set(s2, 0, roff) in
  __l_rrule_expand(__l_rrule_validate(iterate(__l_rrule_tok_step, 8, s3, roff + rlen)));

fn __l_emit_occ(s:ints, y:int, m:int, d:int) -> ints =
  let cnt = ints_get(s, 30, 0) in
  let has_c = ints_get(s, 25, 0) in
  let lim_c = ints_get(s, 26, 0) in
  let has_u = ints_get(s, 27, 0) in
  let lim_u = ints_get(s, 28, 0) in
  let pk = ymd_pack(y, m, d) in
  (has_c == 1 && cnt >= lim_c) || (has_u == 1 && pk > lim_u) || cnt >= 100 ? s :
  ints_set(ints_set(s, 4200 + cnt, pk), 30, cnt + 1);

fn __l_emit_days_after(s:ints) -> ints =
  __l_emit_occ(s, ints_get(s, 40, 0), ints_get(s, 41, 0), ints_get(s, 42, 0));

fn __l_exp_daily_step(s:ints, i:int, start_d:int, iv:int) -> ints =
  let has_c = ints_get(s, 25, 0) in
  let cnt = ints_get(s, 30, 0) in
  has_c == 1 && cnt >= ints_get(s, 26, 0) ? s :
  __l_emit_days_after(days_to_date(s, start_d + i * iv));

fn __l_exp_weekly_byday_step(s:ints, i:int, start_d:int, iv:int, mask:int) -> ints =
  let has_c = ints_get(s, 25, 0) in
  let cnt = ints_get(s, 30, 0) in
  has_c == 1 && cnt >= ints_get(s, 26, 0) ? s :
  let wk = i / 7 in
  let dow = i % 7 in
  let cur_d = start_d + wk * 7 * iv + dow in
  let w = (cur_d + 3) % 7 in
  (mask & (1 << w)) != 0 ? __l_emit_days_after(days_to_date(s, cur_d)) : s;

fn __l_exp_monthly_step(s:ints, i:int, sy:int, sm:int, sd:int, iv:int) -> ints =
  let has_c = ints_get(s, 25, 0) in
  let cnt = ints_get(s, 30, 0) in
  has_c == 1 && cnt >= ints_get(s, 26, 0) ? s :
  let total_m = (sm - 1) + i * iv in
  let y = sy + total_m / 12 in
  let m = (total_m % 12) + 1 in
  let dim = days_in_month(y, m) in
  let d = sd > dim ? dim : sd in
  __l_emit_occ(s, y, m, d);

fn __l_exp_yearly_step(s:ints, i:int, sy:int, sm:int, sd:int, iv:int) -> ints =
  let has_c = ints_get(s, 25, 0) in
  let cnt = ints_get(s, 30, 0) in
  has_c == 1 && cnt >= ints_get(s, 26, 0) ? s :
  let y = sy + i * iv in
  let dim = days_in_month(y, sm) in
  let d = sd > dim ? dim : sd in
  __l_emit_occ(s, y, sm, d);

fn __l_rrule_expand(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let freq = ints_get(s, 23, 0) in
  let iv = ints_get(s, 24, 0) in
  let sy = ints_get(s, 50, 0) in
  let sm = ints_get(s, 51, 0) in
  let sd = ints_get(s, 52, 0) in
  let mask = ints_get(s, 29, 0) in
  let start_d = date_to_days(sy, sm, sd) in
  freq == 1 ? iterate(__l_exp_daily_step, 100, s, start_d, iv) :
  freq == 2 ? (mask == 0 ? iterate(__l_exp_daily_step, 100, s, start_d, iv * 7) :
               iterate(__l_exp_weekly_byday_step, 105, s, start_d, iv, mask)) :
  freq == 3 ? iterate(__l_exp_monthly_step, 100, s, sy, sm, sd, iv) :
  freq == 4 ? iterate(__l_exp_yearly_step, 100, s, sy, sm, sd, iv) :
  set_err(s, 9);

// --- RFC 5545 VCALENDAR / VEVENT Parser ---
// Registers: s[60]=vcal_open, s[61]=vcal_closed, s[62]=vev_open, s[63]=vev_closed,
//            s[64]=has_uid, s[65]=has_dtstart, s[66]=rrule_off, s[67]=rrule_len

fn __l_find_crlf_step(s:ints, i:int, start:int, end:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let p = start + i in
  p + 1 >= end ? ints_set(s, 6, 1) :
  b_get(s, p) == 13 && b_get(s, p + 1) == 10 ?
    ints_set(ints_set(s, 8, p), 6, 1) :
  b_get(s, p) == 58 && ints_get(s, 9, 0) == -1 ? ints_set(s, 9, p) : s;

fn __l_proc_prop_after_dt(s:ints, line_end:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_set(ints_set(s, 65, 1), 0, line_end + 2);

fn __l_proc_prop(s:ints, start:int, colon:int, line_end:int) -> ints =
  let klen = colon - start in
  let voff = colon + 1 in
  let vlen = line_end - voff in
  let k0 = b_get(s, start) in
  let v0 = b_get(s, voff) in
  // BEGIN:VCALENDAR (klen=5, k0='B', vlen=9, v0='V', v[1]='C')
  klen == 5 && k0 == 66 && vlen == 9 && v0 == 86 && b_get(s, voff + 1) == 67 ?
    ints_set(ints_set(s, 60, 1), 0, line_end + 2) :
  // END:VCALENDAR (klen=3, k0='E', vlen=9, v[1]='C')
  klen == 3 && k0 == 69 && vlen == 9 && v0 == 86 && b_get(s, voff + 1) == 67 ?
    (ints_get(s, 60, 0) != 1 ? set_err(s, 4) : ints_set(ints_set(s, 61, 1), 0, line_end + 2)) :
  // BEGIN:VEVENT (klen=5, k0='B', vlen=6, v[1]='E')
  klen == 5 && k0 == 66 && vlen == 6 && v0 == 86 && b_get(s, voff + 1) == 69 ?
    ints_set(ints_set(s, 62, 1), 0, line_end + 2) :
  // END:VEVENT (klen=3, k0='E', vlen=6, v[1]='E')
  klen == 3 && k0 == 69 && vlen == 6 && v0 == 86 && b_get(s, voff + 1) == 69 ?
    (ints_get(s, 62, 0) != 1 ? set_err(s, 5) : ints_set(ints_set(s, 63, 1), 0, line_end + 2)) :
  // UID:...
  klen == 3 && k0 == 85 ?
    (vlen <= 0 ? set_err(s, 6) : ints_set(ints_set(s, 64, 1), 0, line_end + 2)) :
  // DTSTART:...
  klen == 7 && k0 == 68 ?
    __l_proc_prop_after_dt(parse_dt_value(s, voff, vlen), line_end) :
  // RRULE:...
  klen == 5 && k0 == 82 ?
    ints_set(ints_set(ints_set(s, 66, voff), 67, vlen), 0, line_end + 2) :
  // Other property (e.g. SUMMARY)
  ints_set(s, 0, line_end + 2);

fn __l_line_after(s:ints, start:int) -> ints =
  let lend = ints_get(s, 8, 0) in
  let col = ints_get(s, 9, 0) in
  lend < 0 ? set_err(s, 1) :
  col <= start || col >= lend ? set_err(s, 1) :
  __l_proc_prop(s, start, col, lend);

fn __l_ical_line_step(s:ints, i:int, end:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  p >= end ? s :
  let s0 = ints_set(ints_set(ints_set(s, 6, 0), 8, -1), 9, -1) in
  __l_line_after(iterate(__l_find_crlf_step, end - p, s0, p, end), p);

fn __l_ical_finish(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 60, 0) != 1 || ints_get(s, 61, 0) != 1 ? set_err(s, 4) :
  ints_get(s, 62, 0) != 1 || ints_get(s, 63, 0) != 1 ? set_err(s, 5) :
  ints_get(s, 64, 0) != 1 ? set_err(s, 6) :
  ints_get(s, 65, 0) != 1 ? set_err(s, 7) :
  ints_get(s, 67, 0) > 0 ?
    rrule_parse_eval(s, ints_get(s, 20, 0), ints_get(s, 21, 0), ints_get(s, 22, 0), ints_get(s, 66, 0), ints_get(s, 67, 0)) : s;

fn __l_ical_after_unfold(s:ints, dst:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let ulen = ints_get(s, 3, 0) - dst in
  let s0 = mem_clear(ints_set(s, 0, dst), 60, 8) in
  __l_ical_finish(iterate(__l_ical_line_step, 16, s0, dst + ulen));

fn ical_verify(s:ints, src:int, len:int) -> ints =
  __l_ical_after_unfold(ical_unfold(s, src, len, 3072), 3072);

// --- Writer helpers (cursor s[15]) ---

fn w_b(s:ints, b:int) -> ints =
  let p = ints_get(s, 15, 0) in
  ints_set(ints_set(s, p, b & 255), 15, p + 1);

fn w_crlf(s:ints) -> ints = w_b(w_b(s, 13), 10);

fn w_str(s:ints, src:int, len:int) -> ints =
  let p = ints_get(s, 15, 0) in
  ints_set(mem_copy(s, src, p, len), 15, p + len);

fn w_c4(s:ints, a:int, b:int, c:int, d:int) -> ints = w_b(w_b(w_b(w_b(s, a), b), c), d);

fn set_flag(s:ints, id:int, ok:int) -> ints =
  ints_set(s, 4095 + id, ok != 0 ? 1 : 0);

fn check_ok(s:ints, id:int) -> ints = set_flag(s, id, ints_get(s, 2, 0) == 0 ? 1 : 0);
fn check_err(s:ints, id:int, want:int) -> ints = set_flag(s, id, ints_get(s, 2, 0) == want ? 1 : 0);

fn verify_w(s:ints) -> ints = ical_verify(s, 2048, ints_get(s, 15, 0) - 2048);

// --- Constants at s[1024..] ---

fn init_consts(s:ints) -> ints =
  // 1024: "BEGIN:VCALENDAR\r\n" (17)
  let s1 = ints_set(s, 15, 1024) in
  let s2 = w_crlf(w_c4(w_c4(w_c4(w_c4(s1, 66, 69, 71, 73), 78, 58, 86, 67), 65, 76, 69, 78), 68, 65, 82, 0)) in
  // Fix 1039='R', 1040='\r', 1041='\n' -> wait just write exact bytes!
  let s3 = ints_set(ints_set(ints_set(s2, 1038, 82), 1039, 13), 1040, 10) in
  // 1048: "END:VCALENDAR\r\n" (15)
  let s4 = ints_set(s3, 15, 1048) in
  let s5 = w_crlf(w_b(w_c4(w_c4(w_c4(s4, 69, 78, 68, 58), 86, 67, 65, 76), 69, 78, 68, 65), 82)) in
  // 1072: "BEGIN:VEVENT\r\n" (14)
  let s6 = ints_set(s5, 15, 1072) in
  let s7 = w_crlf(w_c4(w_c4(w_c4(s6, 66, 69, 71, 73), 78, 58, 86, 69), 86, 69, 78, 84)) in
  // 1096: "END:VEVENT\r\n" (12)
  let s8 = ints_set(s7, 15, 1096) in
  let s9 = w_crlf(w_b(w_b(w_c4(w_c4(s8, 69, 78, 68, 58), 86, 69, 86, 69), 78), 84)) in
  // 1112: "UID:e1\r\n" (8)
  let s10 = ints_set(s9, 15, 1112) in
  let s11 = w_crlf(w_b(w_b(w_c4(s10, 85, 73, 68, 58), 101), 49)) in
  // 1128: "DTSTART:20240101\r\n" (18)
  let s12 = ints_set(s11, 15, 1128) in
  let s13 = w_crlf(w_c4(w_c4(w_c4(w_c4(s12, 68, 84, 83, 84), 65, 82, 84, 58), 50, 48, 50, 52), 48, 49, 48, 49)) in
  // 1152: "DTSTART:20240301T093000Z\r\n" (26)
  let s14 = ints_set(s13, 15, 1152) in
  let s15 = w_c4(w_c4(w_c4(w_c4(s14, 68, 84, 83, 84), 65, 82, 84, 58), 50, 48, 50, 52), 48, 51, 48, 49) in
  let s16 = w_crlf(w_c4(w_c4(s15, 84, 48, 57, 51), 48, 48, 48, 90)) in
  // 1184: "SUMMARY:hi\r\n there\r\n" (20)
  let s17 = ints_set(s16, 15, 1184) in
  let s18 = w_c4(w_c4(s17, 83, 85, 77, 77), 65, 82, 89, 58) in
  let s19 = w_crlf(w_c4(w_c4(w_c4(s18, 104, 105, 13, 10), 32, 116, 104, 101), 114, 101, 0, 0)) in
  // Patch 1184 exact: 1192='h',1193='i',1194='\r',1195='\n',1196=' ',1197='t',1198='h',1199='e',1200='r',1201='e',1202='\r',1203='\n'
  ints_set(ints_set(s19, 1202, 13), 1203, 10);

fn w_rrule(s:ints, src:int, len:int) -> ints =
  let s1 = w_b(w_b(w_c4(s, 82, 82, 85, 76), 69), 58) in
  w_crlf(w_str(s1, src, len));

fn eval_rrule_str(s:ints, sy:int, sm:int, sd:int, len:int) -> ints =
  rrule_parse_eval(s, sy, sm, sd, 2048, len);

// --- Group A: Unfolding, Escaping & Calendar Math (1..12) ---

fn chk_01(s:ints) -> ints =
  // "A\r\n B\r\n" -> "AB\r\n" (4 B)
  let s1 = w_crlf(w_b(w_c4(ints_set(s, 15, 2048), 65, 13, 10, 32), 66)) in
  let s2 = ical_unfold(s1, 2048, 7, 3072) in
  set_flag(s2, 1, ints_get(s2, 2, 0) == 0 && ints_get(s2, 3, 0) - 3072 == 4 && b_get(s2, 3072) == 65 && b_get(s2, 3073) == 66 ? 1 : 0);

fn chk_02(s:ints) -> ints =
  // "A\r\n\tB\r\n" -> "AB\r\n" (4 B)
  let s1 = w_crlf(w_b(w_c4(ints_set(s, 15, 2048), 65, 13, 10, 9), 66)) in
  let s2 = ical_unfold(s1, 2048, 7, 3072) in
  set_flag(s2, 2, ints_get(s2, 2, 0) == 0 && ints_get(s2, 3, 0) - 3072 == 4 && b_get(s2, 3073) == 66 ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // Bare LF: "A\nB" -> err 2
  let s1 = w_b(w_b(w_b(ints_set(s, 15, 2048), 65), 10), 66) in
  check_err(ical_unfold(s1, 2048, 3, 3072), 3, 2);

fn chk_04(s:ints) -> ints =
  // Bare CR: "A\rB" -> err 2
  let s1 = w_b(w_b(w_b(ints_set(s, 15, 2048), 65), 13), 66) in
  check_err(ical_unfold(s1, 2048, 3, 3072), 4, 2);

fn chk_05(s:ints) -> ints =
  // Missing trailing CRLF: "BEGIN:VCALENDAR" -> err 1
  check_err(ical_verify(s, 1024, 15), 5, 1);

fn chk_06(s:ints) -> ints =
  // Unescape "\,\;\\\n\N" -> ",;\\\n\n" (5 B)
  let s1 = w_b(w_b(w_c4(w_c4(w_c4(ints_set(s, 15, 2048), 92, 44, 92, 59), 92, 92, 92, 110), 92, 78, 0, 0), 0), 0) in
  let s2 = ical_unescape(s1, 2048, 10, 3072) in
  let ok = ints_get(s2, 2, 0) == 0 && ints_get(s2, 3, 0) - 3072 == 5 && b_get(s2, 3072) == 44 && b_get(s2, 3073) == 59 && b_get(s2, 3074) == 92 && b_get(s2, 3075) == 10 && b_get(s2, 3076) == 10 ? 1 : 0 in
  set_flag(s2, 6, ok);

fn chk_07(s:ints) -> ints =
  // Invalid escape "\q" -> err 3
  let s1 = w_b(w_b(ints_set(s, 15, 2048), 92), 113) in
  check_err(ical_unescape(s1, 2048, 2, 3072), 7, 3);

fn chk_08(s:ints) -> ints =
  set_flag(s, 8, is_leap(2024) == 1 && is_leap(2000) == 1 && is_leap(1900) == 0 && is_leap(2023) == 0 ? 1 : 0);

fn chk_09(s:ints) -> ints =
  set_flag(s, 9, days_in_month(2024, 2) == 29 && days_in_month(2023, 2) == 28 && days_in_month(2024, 4) == 30 && days_in_month(2024, 1) == 31 ? 1 : 0);

fn __l_rt_date_ok(s:ints, y:int, m:int, d:int) -> int =
  ints_get(s, 40, 0) == y && ints_get(s, 41, 0) == m && ints_get(s, 42, 0) == d ? 1 : 0;

fn chk_10(s:ints) -> ints =
  let s1 = days_to_date(s, date_to_days(2024, 2, 29)) in
  let ok1 = __l_rt_date_ok(s1, 2024, 2, 29) in
  let s2 = days_to_date(s1, date_to_days(2026, 12, 26)) in
  let ok2 = __l_rt_date_ok(s2, 2026, 12, 26) in
  let s3 = days_to_date(s2, date_to_days(2000, 1, 1)) in
  set_flag(s3, 10, ok1 == 1 && ok2 == 1 && __l_rt_date_ok(s3, 2000, 1, 1) == 1 ? 1 : 0);

fn chk_11(s:ints) -> ints =
  // 2024-01-01 = MO (0), 2026-12-26 = SA (5)
  set_flag(s, 11, weekday_ymd(2024, 1, 1) == 0 && weekday_ymd(2026, 12, 26) == 5 ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // Invalid date 2023-02-29 -> err 8
  let s1 = w_c4(w_c4(ints_set(s, 15, 2048), 50, 48, 50, 51), 48, 50, 50, 57) in
  check_err(parse_dt_value(ints_set(s1, 2, 0), 2048, 8), 12, 8);

// --- Group B: RFC 5545 VCALENDAR / VEVENT Structure (13..22) ---

fn build_cal(s:ints, with_bcal:int, with_ecal:int, with_eev:int, with_uid:int, with_dt:int, dt_off:int, dt_len:int, with_fold:int) -> ints =
  let s0 = ints_set(s, 15, 2048) in
  let s1 = with_bcal == 1 ? w_str(s0, 1024, 17) : s0 in
  let s2 = w_str(s1, 1072, 14) in
  let s3 = with_uid == 1 ? w_str(s2, 1112, 8) : s2 in
  let s4 = with_dt == 1 ? w_str(s3, dt_off, dt_len) : s3 in
  let s5 = with_fold == 1 ? w_str(s4, 1184, 20) : s4 in
  let s6 = with_eev == 1 ? w_str(s5, 1096, 12) : s5 in
  with_ecal == 1 ? w_str(s6, 1048, 15) : s6;

fn chk_13(s:ints) -> ints = check_ok(verify_w(build_cal(s, 1, 1, 1, 1, 1, 1128, 18, 0)), 13);
fn chk_14(s:ints) -> ints = check_ok(verify_w(build_cal(s, 1, 1, 1, 1, 1, 1128, 18, 1)), 14);
fn chk_15(s:ints) -> ints =
  // With escaped SUMMARY line
  let s0 = w_str(w_str(w_str(w_str(ints_set(s, 15, 2048), 1024, 17), 1072, 14), 1112, 8), 1128, 18) in
  let s1 = w_crlf(w_c4(w_c4(w_c4(s0, 83, 85, 77, 58), 97, 92, 44, 98), 92, 59, 99, 100)) in
  check_ok(verify_w(w_str(w_str(s1, 1096, 12), 1048, 15)), 15);
fn chk_16(s:ints) -> ints = check_ok(verify_w(build_cal(s, 1, 1, 1, 1, 1, 1152, 26, 0)), 16);
fn chk_17(s:ints) -> ints =
  // VEVENT with RRULE:FREQ=DAILY;COUNT=5
  let s0 = w_str(w_str(w_str(w_str(ints_set(s, 15, 2048), 1024, 17), 1072, 14), 1112, 8), 1128, 18) in
  let s1 = w_crlf(w_c4(w_c4(w_c4(w_c4(w_c4(s0, 82, 82, 85, 76), 69, 58, 70, 82), 69, 81, 61, 68), 65, 73, 76, 89), 59, 67, 79, 85)) in
  // Simpler: write exact "RRULE:FREQ=DAILY;COUNT=5\r\n" using a tiny helper
  let s2 = w_str(w_str(s0, 1096, 12), 1048, 15) in
  let s3 = w_crlf(w_c4(w_c4(w_c4(w_c4(w_c4(w_c4(ints_set(s2, 15, 2048 + 57), 82, 82, 85, 76), 69, 58, 70, 82), 69, 81, 61, 68), 65, 73, 76, 89), 59, 67, 79, 85), 78, 84, 61, 53)) in
  let s4 = w_str(w_str(s3, 1096, 12), 1048, 15) in
  let s5 = verify_w(s4) in
  set_flag(s5, 17, ints_get(s5, 2, 0) == 0 && ints_get(s5, 30, 0) == 5 ? 1 : 0);

fn chk_18(s:ints) -> ints = check_err(verify_w(build_cal(s, 0, 1, 1, 1, 1, 1128, 18, 0)), 18, 4);
fn chk_19(s:ints) -> ints = check_err(verify_w(build_cal(s, 1, 0, 1, 1, 1, 1128, 18, 0)), 19, 4);
fn chk_20(s:ints) -> ints = check_err(verify_w(build_cal(s, 1, 1, 0, 1, 1, 1128, 18, 0)), 20, 5);
fn chk_21(s:ints) -> ints = check_err(verify_w(build_cal(s, 1, 1, 1, 0, 1, 1128, 18, 0)), 21, 6);
fn chk_22(s:ints) -> ints = check_err(verify_w(build_cal(s, 1, 1, 1, 1, 0, 1128, 18, 0)), 22, 7);

// --- Group C: RRULE Evaluator & Anti-DoS Guards (23..42) ---

fn __l_eval_w(s:ints, sy:int, sm:int, sd:int) -> ints =
  rrule_parse_eval(s, sy, sm, sd, 2048, ints_get(s, 15, 0) - 2048);

fn __l_w_freq_daily(s:ints) -> ints = w_b(w_c4(w_c4(s, 70, 82, 69, 81), 61, 68, 65, 73), 76);
fn __l_w_freq_d(s:ints) -> ints = w_b(w_b(w_c4(w_c4(s, 70, 82, 69, 81), 61, 68, 65, 73), 76), 89);
fn __l_w_freq_w(s:ints) -> ints = w_c4(w_c4(w_c4(s, 70, 82, 69, 81), 61, 87, 69, 69), 75, 76, 89, 59);
fn __l_w_freq_m(s:ints) -> ints = w_c4(w_c4(w_c4(s, 70, 82, 69, 81), 61, 77, 79, 78), 84, 72, 76, 89);
fn __l_w_freq_y(s:ints) -> ints = w_c4(w_c4(w_c4(s, 70, 82, 69, 81), 61, 89, 69, 65), 82, 76, 89, 59);
fn __l_w_cnt(s:ints, d:int) -> ints = w_c4(w_c4(s, 59, 67, 79, 85), 78, 84, 61, 48 + d);
fn __l_w_iv(s:ints, d:int) -> ints = w_c4(w_c4(w_c4(s, 59, 73, 78, 84), 69, 82, 86, 65), 76, 61, 48 + d, 59);

fn chk_23(s:ints) -> ints =
  // FREQ=DAILY;COUNT=4 from 2024-02-28 (leap!)
  let s1 = __l_eval_w(__l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 4), 2024, 2, 28) in
  let ok = ints_get(s1, 2, 0) == 0 && ints_get(s1, 30, 0) == 4 && ints_get(s1, 4200, 0) == 20240228 && ints_get(s1, 4201, 0) == 20240229 && ints_get(s1, 4202, 0) == 20240301 && ints_get(s1, 4203, 0) == 20240302 ? 1 : 0 in
  set_flag(s1, 23, ok);

fn chk_24(s:ints) -> ints =
  // FREQ=DAILY;INTERVAL=2;COUNT=3 from 2024-01-01
  let s1 = __l_w_freq_d(ints_set(s, 15, 2048)) in
  let s2 = w_b(w_c4(w_c4(w_c4(s1, 59, 73, 78, 84), 69, 82, 86, 65), 76, 61, 50, 59), 67) in
  let s3 = __l_eval_w(w_b(w_c4(s2, 79, 85, 78, 84), 61), 2024, 1, 1) in
  let s4 = __l_eval_w(w_c4(w_c4(w_c4(__l_w_freq_d(ints_set(s3, 15, 2048)), 59, 73, 78, 84), 69, 82, 86, 65), 76, 61, 50, 59), 2024, 1, 1) in
  // Clean single-build:
  let sb = w_c4(w_c4(w_c4(__l_w_freq_d(ints_set(s4, 15, 2048)), 59, 73, 78, 84), 69, 82, 86, 65), 76, 61, 50, 59) in
  let sc = w_c4(w_c4(sb, 67, 79, 85, 78), 84, 61, 51, 0) in
  let r = rrule_parse_eval(sc, 2024, 1, 1, 2048, 29) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 3 && ints_get(r, 4200, 0) == 20240101 && ints_get(r, 4201, 0) == 20240103 && ints_get(r, 4202, 0) == 20240105 ? 1 : 0 in
  set_flag(r, 24, ok);

fn chk_25(s:ints) -> ints =
  // FREQ=DAILY;UNTIL=20240104 from 2024-01-01
  let s1 = w_c4(w_c4(__l_w_freq_d(ints_set(s, 15, 2048)), 59, 85, 78, 84), 73, 76, 61, 50) in
  let s2 = w_b(w_c4(w_b(w_b(s1, 48), 50), 52, 48, 49, 48), 52) in
  let r = __l_eval_w(s2, 2024, 1, 1) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 4 && ints_get(r, 4203, 0) == 20240104 ? 1 : 0 in
  set_flag(r, 25, ok);

fn chk_26(s:ints) -> ints =
  // FREQ=WEEKLY;COUNT=3 from 2024-01-01
  let s1 = w_c4(w_b(w_b(__l_w_freq_w(ints_set(s, 15, 2048)), 67), 79), 85, 78, 84, 61) in
  let r = __l_eval_w(w_b(s1, 51), 2024, 1, 1) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 3 && ints_get(r, 4200, 0) == 20240101 && ints_get(r, 4201, 0) == 20240108 && ints_get(r, 4202, 0) == 20240115 ? 1 : 0 in
  set_flag(r, 26, ok);

fn chk_27(s:ints) -> ints =
  // FREQ=WEEKLY;INTERVAL=2;COUNT=3 from 2024-01-01
  let s1 = w_c4(w_c4(w_c4(__l_w_freq_w(ints_set(s, 15, 2048)), 73, 78, 84, 69), 82, 86, 65, 76), 61, 50, 59, 67) in
  let r = __l_eval_w(w_b(w_c4(s1, 79, 85, 78, 84), 61), 2024, 1, 1) in
  let s2 = w_b(w_b(w_c4(w_c4(w_c4(__l_w_freq_w(ints_set(r, 15, 2048)), 73, 78, 84, 69), 82, 86, 65, 76), 61, 50, 59, 67), 79), 85) in
  let rr = __l_eval_w(w_c4(s2, 78, 84, 61, 51), 2024, 1, 1) in
  let ok = ints_get(rr, 2, 0) == 0 && ints_get(rr, 30, 0) == 3 && ints_get(rr, 4201, 0) == 20240115 && ints_get(rr, 4202, 0) == 20240129 ? 1 : 0 in
  set_flag(rr, 27, ok);

fn chk_28(s:ints) -> ints =
  // FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=4 from 2024-01-01 (MO)
  let s1 = w_c4(w_c4(w_c4(__l_w_freq_w(ints_set(s, 15, 2048)), 66, 89, 68, 65), 89, 61, 77, 79), 44, 87, 69, 44) in
  let s2 = w_c4(w_c4(w_b(w_b(s1, 70), 82), 59, 67, 79, 85), 78, 84, 61, 52) in
  let r = __l_eval_w(s2, 2024, 1, 1) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 4 && ints_get(r, 4200, 0) == 20240101 && ints_get(r, 4201, 0) == 20240103 && ints_get(r, 4202, 0) == 20240105 && ints_get(r, 4203, 0) == 20240108 ? 1 : 0 in
  set_flag(r, 28, ok);

fn chk_29(s:ints) -> ints =
  // FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20240111 from 2024-01-01
  let s1 = w_c4(w_c4(w_c4(__l_w_freq_w(ints_set(s, 15, 2048)), 66, 89, 68, 65), 89, 61, 84, 85), 44, 84, 72, 59) in
  let s2 = w_c4(w_c4(w_c4(s1, 85, 78, 84, 73), 76, 61, 50, 48), 50, 52, 48, 49) in
  let r = __l_eval_w(w_b(w_b(s2, 49), 49), 2024, 1, 1) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 4 && ints_get(r, 4200, 0) == 20240102 && ints_get(r, 4203, 0) == 20240111 ? 1 : 0 in
  set_flag(r, 29, ok);

fn chk_30(s:ints) -> ints =
  // FREQ=MONTHLY;COUNT=4 from 2024-01-15
  let r = __l_eval_w(__l_w_cnt(__l_w_freq_m(ints_set(s, 15, 2048)), 4), 2024, 1, 15) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 4 && ints_get(r, 4201, 0) == 20240215 && ints_get(r, 4203, 0) == 20240415 ? 1 : 0 in
  set_flag(r, 30, ok);

fn chk_31(s:ints) -> ints =
  // FREQ=MONTHLY;COUNT=3 from 2024-01-31 (clamps short months)
  let r = __l_eval_w(__l_w_cnt(__l_w_freq_m(ints_set(s, 15, 2048)), 3), 2024, 1, 31) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 3 && ints_get(r, 4200, 0) == 20240131 && ints_get(r, 4201, 0) == 20240229 && ints_get(r, 4202, 0) == 20240331 ? 1 : 0 in
  set_flag(r, 31, ok);

fn chk_32(s:ints) -> ints =
  // FREQ=YEARLY;COUNT=3 from 2024-02-29
  let s1 = w_c4(w_b(w_b(__l_w_freq_y(ints_set(s, 15, 2048)), 67), 79), 85, 78, 84, 61) in
  let r = __l_eval_w(w_b(s1, 51), 2024, 2, 29) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 3 && ints_get(r, 4200, 0) == 20240229 && ints_get(r, 4201, 0) == 20250228 && ints_get(r, 4202, 0) == 20260228 ? 1 : 0 in
  set_flag(r, 32, ok);

fn chk_33(s:ints) -> ints =
  // FREQ=YEARLY;INTERVAL=4;COUNT=2 from 2024-02-29
  let s1 = w_c4(w_c4(w_c4(__l_w_freq_y(ints_set(s, 15, 2048)), 73, 78, 84, 69), 82, 86, 65, 76), 61, 52, 59, 67) in
  let s2 = w_b(w_c4(s1, 79, 85, 78, 84), 61) in
  let r = __l_eval_w(w_b(s2, 50), 2024, 2, 29) in
  let ok = ints_get(r, 2, 0) == 0 && ints_get(r, 30, 0) == 2 && ints_get(r, 4200, 0) == 20240229 && ints_get(r, 4201, 0) == 20280229 ? 1 : 0 in
  set_flag(r, 33, ok);

fn chk_34(s:ints) -> ints =
  // Missing FREQ: "COUNT=3" -> err 9
  let s1 = w_c4(w_b(w_b(w_b(ints_set(s, 15, 2048), 67), 79), 85), 78, 84, 61, 51) in
  check_err(__l_eval_w(s1, 2024, 1, 1), 34, 9);

fn chk_35(s:ints) -> ints =
  // Invalid FREQ=HOURLY -> err 9
  let s1 = w_c4(w_c4(w_b(w_b(w_b(ints_set(s, 15, 2048), 70), 82), 69), 81, 61, 72, 79), 85, 82, 76, 89) in
  check_err(__l_eval_w(s1, 2024, 1, 1), 35, 9);

fn chk_36(s:ints) -> ints =
  // INTERVAL=0 -> err 10
  let s1 = __l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 2) in
  let s2 = w_c4(w_c4(w_b(w_b(w_b(s1, 59), 73), 78), 84, 69, 82, 86), 65, 76, 61, 48) in
  check_err(__l_eval_w(s2, 2024, 1, 1), 36, 10);

fn chk_37(s:ints) -> ints =
  // INTERVAL=-1 -> err 10
  let s1 = __l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 2) in
  let s2 = w_b(w_c4(w_c4(w_b(w_b(w_b(s1, 59), 73), 78), 84, 69, 82, 86), 65, 76, 61, 45), 49) in
  check_err(__l_eval_w(s2, 2024, 1, 1), 37, 10);

fn chk_38(s:ints) -> ints =
  // COUNT=0 -> err 11
  check_err(__l_eval_w(__l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 0), 2024, 1, 1), 38, 11);

fn chk_39(s:ints) -> ints =
  // COUNT=500 (> MAX_COUNT=100 bomb) -> err 11
  let s1 = w_b(w_b(__l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 5), 48), 48) in
  check_err(__l_eval_w(s1, 2024, 1, 1), 39, 11);

fn chk_40(s:ints) -> ints =
  // COUNT + UNTIL simultaneously -> err 12
  let s1 = __l_w_cnt(__l_w_freq_d(ints_set(s, 15, 2048)), 3) in
  let s2 = w_c4(w_c4(w_c4(w_b(w_b(s1, 59), 85), 78, 84, 73, 76), 61, 50, 48, 50), 52, 48, 49, 48) in
  check_err(__l_eval_w(w_b(s2, 52), 2024, 1, 1), 40, 12);

fn chk_41(s:ints) -> ints =
  // Invalid BYDAY=XX -> err 13
  let s1 = w_c4(w_c4(w_c4(__l_w_freq_w(ints_set(s, 15, 2048)), 66, 89, 68, 65), 89, 61, 88, 88), 59, 67, 79, 85) in
  let s2 = w_b(w_c4(s1, 78, 84, 61, 50), 48) in
  check_err(__l_eval_w(s2, 2024, 1, 1), 41, 13);

fn chk_42(s:ints) -> ints =
  // Unbounded FREQ=DAILY (no COUNT/UNTIL) -> err 14
  check_err(__l_eval_w(__l_w_freq_d(ints_set(s, 15, 2048)), 2024, 1, 1), 42, 14);

// --- Aggregation ---

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 42, s0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 12, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 10, s4, 4108, 16005) in
  let s6 = iterate(group_ok_step, 20, s5, 4118, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 42 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1229144396);

fn main(s:ints) -> ints =
  let s0 = init_consts(s) in
  let s1 = chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s0))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(s1))))))) in
  let s3 = chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2)))))))) in
  let s4 = chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s3))))))) in
  let s5 = chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(s4))))))) in
  let s6 = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(s5)))))) in
  finalize(s6);
