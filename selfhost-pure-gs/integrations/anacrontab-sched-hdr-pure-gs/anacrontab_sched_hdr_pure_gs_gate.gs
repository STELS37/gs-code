// Pure-GS zero-libc ELF64 Linux /etc/anacrontab scheduler validator.
// Validates ASCII LF/CRLF lines, blank lines, '#' comments, environment assignments
// (SHELL, PATH, MAILTO, RANDOM_DELAY 0..1440, START_HOURS_RANGE H1-H2 with 0<=H1<H2<=24),
// job rows (<period> <delay> <job-id> <command> with period in 1..3650 or @daily/@weekly/@monthly,
// delay in 0..1440, unique job-id matching [A-Za-z0-9._-]+), control bytes, and oversized input.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]      : input ASCII bytes (max 512 bytes)
//   s[1024..1079]  : parser state:
//     1024=err, 1025=len, 1026=job_count, 1027=mode, 1028=saw_cr, 1029=env_count
//     1030=num1, 1031=num1_len, 1032=num2, 1033=num2_len, 1034=sub_len, 1035=env_kind
//       (0=other, 1=RANDOM_DELAY, 2=START_HOURS_RANGE)
//     1036=h1, 1037=h2, 1038=h3, 1039=id_len, 1040=cmd_len, 1041=comment_cnt
//     1060..1079=sub-token byte buffer (max 20 chars)
//   s[2048..2079]  : job-id hash1 table (max 32 jobs, mod 1000000007)
//   s[2080..2111]  : job-id hash2 table (max 32 jobs, mod 998244353)
//   s[2112..2143]  : job-id hash3 table (max 32 jobs, mod 1000000009)
//   s[2144..2175]  : job-id length table (max 32 jobs)
//   s[7936..7943]  : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver, magic)
//   s[7944..7987]  : 44 per-check PASS(1)/FAIL(0) flags
//   MAGIC_HEX      : 0x414E4352 ("ANCR") = 1095648082

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  cond != 0 ? w(s, i, v) : s;

fn inc(s:ints, i:int) -> ints = w(s, i, r(s, i) + 1);
fn inc_if(s:ints, cond:int, i:int) -> ints =
  cond != 0 ? inc(s, i) : s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) != 0 || is_lower(c) != 0) ? 1 : 0;
fn is_env_start(c:int) -> int = (is_upper(c) != 0 || c == 95) ? 1 : 0;
fn is_env_ch(c:int) -> int = (is_upper(c) != 0 || is_digit(c) != 0 || c == 95) ? 1 : 0;
fn is_id_ch(c:int) -> int = (is_alpha(c) != 0 || is_digit(c) != 0 || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn is_print(c:int) -> int = ((c >= 32 && c <= 126) || c == 9) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_step, count, s, base);

fn clear_input(s:ints) -> ints = zero_range(s, 0, 512);
fn clear_state(s:ints) -> ints = zero_range(s, 1024, 56);
fn clear_tables(s:ints) -> ints = zero_range(s, 2048, 128);

fn reset_line(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1027, 0), 1028, 0), 1030, 0), 1031, 0),
    1032, 0), 1033, 0), 1034, 0), 1035, 0),
    1036, 0), 1037, 0), 1038, 0), 1039, 0),
    1040, 0), 1027, 0);

fn store_sub(s:ints, c:int) -> ints =
  let n = r(s, 1034) in
  n >= 20 ? set_err(s, 3) :
  w(w(s, 1060 + n, c), 1034, n + 1);

fn store_sub_env(s:ints, c:int) -> ints =
  let n = r(s, 1034) in
  n >= 20 ? set_err(s, 8) :
  w(w(s, 1060 + n, c), 1034, n + 1);

fn add_id_hash(s:ints, c:int) -> ints =
  w(w(w(w(s,
    1036, (r(s, 1036) * 131 + c) % 1000000007),
    1037, (r(s, 1037) * 137 + c) % 998244353),
    1038, (r(s, 1038) * 149 + c) % 1000000009),
    1039, r(s, 1039) + 1);

fn store_job_id(s:ints) -> ints =
  let cnt = r(s, 1026) in
  cnt >= 32 ? set_err(s, 9) :
  w(w(w(w(w(s,
    2048 + cnt, r(s, 1036)),
    2080 + cnt, r(s, 1037)),
    2112 + cnt, r(s, 1038)),
    2144 + cnt, r(s, 1039)),
    1026, cnt + 1);

// Check "@daily" / "@weekly" / "@monthly" in s[1060..]
fn is_shorthand_ok(s:ints) -> int =
  let n = r(s, 1034) in
  let daily = (n == 6 && r(s, 1060) == 64 && r(s, 1061) == 100 && r(s, 1062) == 97 &&
               r(s, 1063) == 105 && r(s, 1064) == 108 && r(s, 1065) == 121) ? 1 : 0 in
  let weekly = (n == 7 && r(s, 1060) == 64 && r(s, 1061) == 119 && r(s, 1062) == 101 &&
                r(s, 1063) == 101 && r(s, 1064) == 107 && r(s, 1065) == 108 && r(s, 1066) == 121) ? 1 : 0 in
  let monthly = (n == 8 && r(s, 1060) == 64 && r(s, 1061) == 109 && r(s, 1062) == 111 &&
                 r(s, 1063) == 110 && r(s, 1064) == 116 && r(s, 1065) == 104 && r(s, 1066) == 108 && r(s, 1067) == 121) ? 1 : 0 in
  (daily != 0 || weekly != 0 || monthly != 0) ? 1 : 0;

// Classify env name in s[1060..]: 1=RANDOM_DELAY, 2=START_HOURS_RANGE, 0=other
fn classify_env_name(s:ints) -> int =
  let n = r(s, 1034) in
  let is_rd = (n == 12 &&
    r(s, 1060) == 82 && r(s, 1061) == 65 && r(s, 1062) == 78 && r(s, 1063) == 68 &&
    r(s, 1064) == 79 && r(s, 1065) == 77 && r(s, 1066) == 95 && r(s, 1067) == 68 &&
    r(s, 1068) == 69 && r(s, 1069) == 76 && r(s, 1070) == 65 && r(s, 1071) == 89) ? 1 : 0 in
  let is_sh = (n == 17 &&
    r(s, 1060) == 83 && r(s, 1061) == 84 && r(s, 1062) == 65 && r(s, 1063) == 82 &&
    r(s, 1064) == 84 && r(s, 1065) == 95 && r(s, 1066) == 72 && r(s, 1067) == 79 &&
    r(s, 1068) == 85 && r(s, 1069) == 82 && r(s, 1070) == 83 && r(s, 1071) == 95 &&
    r(s, 1072) == 82 && r(s, 1073) == 65 && r(s, 1074) == 78 && r(s, 1075) == 71 && r(s, 1076) == 69) ? 1 : 0 in
  is_rd != 0 ? 1 : (is_sh != 0 ? 2 : 0);

// Modes:
//   0  = start of line
//   1  = reading numeric period
//   2  = reading @shorthand period
//   3  = ws after period (expect delay)
//   4  = reading numeric delay
//   5  = ws after delay (expect job-id)
//   6  = reading job-id
//   7  = ws after job-id (expect command)
//   8  = reading command (until EOL)
//   10 = reading env NAME
//   11 = reading env VALUE (general)
//   12 = reading RANDOM_DELAY value (digits 0..1440)
//   13 = reading START_HOURS_RANGE H1 (digits 0..23)
//   14 = reading START_HOURS_RANGE H2 (digits 1..24, H1 < H2)
//   15 = done env (only trailing ws allowed)
//   99 = comment line

fn handle_mode0(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? s :
  c == 35 ? inc(w(s, 1027, 99), 1041) :
  c == 64 ? store_sub(w(w(s, 1027, 2), 1034, 0), c) :
  is_digit(c) != 0 ? w(w(w(s, 1027, 1), 1030, c - 48), 1031, 1) :
  is_env_start(c) != 0 ? store_sub_env(w(w(s, 1027, 10), 1034, 0), c) :
  set_err(s, 3);

fn handle_period_num(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? ((r(s, 1030) < 1 || r(s, 1030) > 3650) ? set_err(s, 3) : w(s, 1027, 3)) :
  is_digit(c) == 0 ? set_err(s, 3) :
  let nv = r(s, 1030) * 10 + (c - 48) in
  (nv > 3650 || r(s, 1031) >= 4) ? set_err(s, 3) :
  w(w(s, 1030, nv), 1031, r(s, 1031) + 1);

fn handle_period_at(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? (is_shorthand_ok(s) == 0 ? set_err(s, 3) : w(s, 1027, 3)) :
  is_lower(c) != 0 ? store_sub(s, c) :
  set_err(s, 3);

fn handle_delay_num(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? (r(s, 1032) > 1440 ? set_err(s, 4) : w(s, 1027, 5)) :
  is_digit(c) == 0 ? set_err(s, 4) :
  let nv = r(s, 1032) * 10 + (c - 48) in
  (nv > 1440 || r(s, 1033) >= 4) ? set_err(s, 4) :
  w(w(s, 1032, nv), 1033, r(s, 1033) + 1);

fn handle_job_id(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? (r(s, 1039) < 1 ? set_err(s, 5) : w(s, 1027, 7)) :
  is_id_ch(c) == 0 ? set_err(s, 5) :
  r(s, 1039) >= 64 ? set_err(s, 5) :
  add_id_hash(s, c);

fn handle_env_eq(s:ints) -> ints =
  let k = classify_env_name(s) in
  w(w(w(w(w(w(s, 1035, k), 1030, 0), 1031, 0), 1032, 0), 1033, 0),
    1027, k == 1 ? 12 : (k == 2 ? 13 : 11));

fn handle_env_name(s:ints, c:int) -> ints =
  c == 61 ? (r(s, 1034) < 1 ? set_err(s, 8) : handle_env_eq(s)) :
  is_env_ch(c) != 0 ? store_sub_env(s, c) :
  set_err(s, 8);

fn handle_rand_delay(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? ((r(s, 1031) < 1 || r(s, 1030) > 1440) ? set_err(s, 8) : w(s, 1027, 15)) :
  is_digit(c) == 0 ? set_err(s, 8) :
  let nv = r(s, 1030) * 10 + (c - 48) in
  (nv > 1440 || r(s, 1031) >= 4) ? set_err(s, 8) :
  w(w(s, 1030, nv), 1031, r(s, 1031) + 1);

fn handle_start_h1(s:ints, c:int) -> ints =
  c == 45 ? ((r(s, 1031) < 1 || r(s, 1030) > 23) ? set_err(s, 8) : w(w(w(s, 1027, 14), 1032, 0), 1033, 0)) :
  is_digit(c) == 0 ? set_err(s, 8) :
  let nv = r(s, 1030) * 10 + (c - 48) in
  (nv > 23 || r(s, 1031) >= 2) ? set_err(s, 8) :
  w(w(s, 1030, nv), 1031, r(s, 1031) + 1);

fn check_hours_ok(s:ints) -> int =
  (r(s, 1031) >= 1 && r(s, 1033) >= 1 && r(s, 1030) <= 23 && r(s, 1032) <= 24 && r(s, 1030) < r(s, 1032)) ? 1 : 0;

fn handle_start_h2(s:ints, c:int) -> ints =
  is_ws(c) != 0 ? (check_hours_ok(s) == 0 ? set_err(s, 8) : w(s, 1027, 15)) :
  is_digit(c) == 0 ? set_err(s, 8) :
  let nv = r(s, 1032) * 10 + (c - 48) in
  (nv > 24 || r(s, 1033) >= 2) ? set_err(s, 8) :
  w(w(s, 1032, nv), 1033, r(s, 1033) + 1);

fn step_dispatch(s:ints, m:int, c:int) -> ints =
  m == 99 ? s :
  m == 0  ? handle_mode0(s, c) :
  m == 1  ? handle_period_num(s, c) :
  m == 2  ? handle_period_at(s, c) :
  m == 3  ? (is_ws(c) != 0 ? s : (is_digit(c) != 0 ? w(w(w(s, 1027, 4), 1032, c - 48), 1033, 1) : set_err(s, 4))) :
  m == 4  ? handle_delay_num(s, c) :
  m == 5  ? (is_ws(c) != 0 ? s : (is_id_ch(c) != 0 ? add_id_hash(w(w(w(w(w(s, 1027, 6), 1036, 0), 1037, 0), 1038, 0), 1039, 0), c) : set_err(s, 5))) :
  m == 6  ? handle_job_id(s, c) :
  m == 7  ? (is_ws(c) != 0 ? s : w(w(s, 1027, 8), 1040, 1)) :
  m == 8  ? (is_ws(c) != 0 ? s : inc(s, 1040)) :
  m == 10 ? handle_env_name(s, c) :
  m == 11 ? inc(s, 1040) :
  m == 12 ? handle_rand_delay(s, c) :
  m == 13 ? handle_start_h1(s, c) :
  m == 14 ? handle_start_h2(s, c) :
  m == 15 ? (is_ws(c) != 0 ? s : set_err(s, 8)) :
  s;

fn finish_line_mode(s:ints, m:int) -> ints =
  (m == 0 || m == 99) ? reset_line(s) :
  (m == 1 || m == 2) ? set_err(s, 3) :
  m == 3 ? set_err(s, 4) :
  m == 4 ? (r(s, 1032) <= 1440 ? set_err(s, 5) : set_err(s, 4)) :
  m == 5 ? set_err(s, 5) :
  m == 6 ? (r(s, 1039) >= 1 ? set_err(s, 6) : set_err(s, 5)) :
  m == 7 ? set_err(s, 6) :
  m == 8 ? (r(s, 1040) < 1 ? set_err(s, 6) : reset_line(store_job_id(s))) :
  m == 10 ? set_err(s, 8) :
  m == 11 ? reset_line(inc(s, 1029)) :
  m == 12 ? ((r(s, 1031) < 1 || r(s, 1030) > 1440) ? set_err(s, 8) : reset_line(inc(s, 1029))) :
  m == 13 ? set_err(s, 8) :
  m == 14 ? (check_hours_ok(s) == 0 ? set_err(s, 8) : reset_line(inc(s, 1029))) :
  m == 15 ? reset_line(inc(s, 1029)) :
  set_err(s, 3);

fn finish_line(s:ints) -> ints =
  r(s, 1024) != 0 ? s : finish_line_mode(s, r(s, 1027));

fn scan_step(s:ints, pos:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = r(s, pos) in
  (r(s, 1028) != 0 && c != 10) ? set_err(s, 2) :
  c == 13 ? w(s, 1028, 1) :
  c == 10 ? finish_line(s) :
  is_print(c) == 0 ? set_err(s, 2) :
  step_dispatch(s, r(s, 1027), c);

fn dup_check_pair(s:ints, i:int, j:int) -> ints =
  let same = (r(s, 2144 + i) == r(s, 2144 + j) &&
              r(s, 2048 + i) == r(s, 2048 + j) &&
              r(s, 2080 + i) == r(s, 2080 + j) &&
              r(s, 2112 + i) == r(s, 2112 + j)) ? 1 : 0 in
  same != 0 ? set_err(s, 7) : s;

fn dup_check_step(s:ints, p:int, cnt:int) -> ints =
  r(s, 1024) != 0 ? s :
  let i = p / 32 in
  let j = p % 32 in
  (i < j && j < cnt) ? dup_check_pair(s, i, j) : s;

fn after_cr(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1028) != 0) ? set_err(s, 2) : s;

fn after_eof(s:ints) -> ints =
  r(s, 1024) == 0 ? finish_line(s) : s;

fn after_empty(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1026) == 0) ? set_err(s, 1) : s;

fn after_dup(s:ints) -> ints =
  iterate(dup_check_step, (r(s, 1024) == 0 && r(s, 1026) > 1) ? 1024 : 0, s, r(s, 1026));

fn parse_go(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  len > 512 ? set_err(s, 10) :
  after_dup(after_empty(after_eof(after_cr(iterate(scan_step, len, s, len)))));

fn parse_anacron(s:ints, len:int) -> ints =
  parse_go(w(clear_tables(clear_state(s)), 1025, len), len);

// --- Test harness helpers ---
fn wr_res(s:ints, idx:int, ok:int) -> ints =
  let f = ok != 0 ? 1 : 0 in
  w_if(inc_if(w(s, 7944 + idx, f), f, 7937), f == 0 ? 1 : 0, 7939, idx);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  wr_res(s, idx, r(s, 1024) == want ? 1 : 0);

fn chk_ok(s:ints, idx:int, want_jobs:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == 0 && r(s, 1026) == want_jobs) ? 1 : 0);

fn chk_ok_env(s:ints, idx:int, want_jobs:int, want_env:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == 0 && r(s, 1026) == want_jobs && r(s, 1029) == want_env) ? 1 : 0);

fn p2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn p3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(p2(s, p, a, b), p + 2, c);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(p3(s, p, a, b, c), p + 3, d);
fn p5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(p4(s, p, a, b, c, d), p + 4, e);
fn p6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(p5(s, p, a, b, c, d, e), p + 5, f);
fn p7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = w(p6(s, p, a, b, c, d, e, f), p + 6, g);
fn p8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w(p7(s, p, a, b, c, d, e, f, g), p + 7, h);

// Common writers
// "1 5 j1 c" (8)
fn wr_j1(s:ints, p:int) -> ints = p8(s, p, 49, 32, 53, 32, 106, 49, 32, 99);
// "7 10 j2 d" (9)
fn wr_j2(s:ints, p:int) -> ints = p8(w(s, p + 8, 100), p, 55, 32, 49, 48, 32, 106, 50, 32);
// "RANDOM_DELAY=" (13)
fn wr_rd(s:ints, p:int) -> ints =
  p5(p8(s, p, 82, 65, 78, 68, 79, 77, 95, 68), p + 8, 69, 76, 65, 89, 61);
// "START_HOURS_RANGE=" (18)
fn wr_shr(s:ints, p:int) -> ints =
  p2(p8(p8(s, p, 83, 84, 65, 82, 84, 95, 72, 79), p + 8, 85, 82, 83, 95, 82, 65, 78, 71), p + 16, 69, 61);
// "SHELL=/bin/sh" (13)
fn wr_shell(s:ints, p:int) -> ints =
  p5(p8(s, p, 83, 72, 69, 76, 76, 61, 47, 98), p + 8, 105, 110, 47, 115, 104);
// "@daily 5 j1 c" (13)
fn wr_daily(s:ints, p:int) -> ints =
  p5(p8(s, p, 64, 100, 97, 105, 108, 121, 32, 53), p + 8, 32, 106, 49, 32, 99);
// "@weekly 0 j1 c" (14)
fn wr_weekly(s:ints, p:int) -> ints =
  p6(p8(s, p, 64, 119, 101, 101, 107, 108, 121, 32), p + 8, 48, 32, 106, 49, 32, 99);
// "@monthly 45 j1 c" (16)
fn wr_monthly(s:ints, p:int) -> ints =
  p8(p8(s, p, 64, 109, 111, 110, 116, 104, 108, 121), p + 8, 32, 52, 53, 32, 106, 49, 32, 99);

// --- Valid tests 0..19 ---
// 0: "1 5 j1 c"
fn t00(s:ints) -> ints = chk_ok(parse_anacron(wr_j1(clear_input(s), 0), 8), 0, 1);
// 1: "1 5 j1 c\n"
fn t01(s:ints) -> ints = chk_ok(parse_anacron(w(wr_j1(clear_input(s), 0), 8, 10), 9), 1, 1);
// 2: "1 5 j1 c\r\n"
fn t02(s:ints) -> ints = chk_ok(parse_anacron(p2(wr_j1(clear_input(s), 0), 8, 13, 10), 10), 2, 1);
// 3: "# comment\n\n1 5 j1 c\n"
fn t03(s:ints) -> ints = chk_ok(parse_anacron(w(wr_j1(p4(clear_input(s), 0, 35, 99, 10, 10), 4), 12, 10), 13), 3, 1);
// 4: "SHELL=/bin/sh\n1 5 j1 c\n"
fn t04(s:ints) -> ints = chk_ok_env(parse_anacron(w(wr_j1(w(wr_shell(clear_input(s), 0), 13, 10), 14), 22, 10), 23), 4, 1, 1);
// 5: "PATH=/bin\n1 5 j1 c"
fn t05(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p2(p8(clear_input(s), 0, 80, 65, 84, 72, 61, 47, 98, 105), 8, 110, 10), 10), 18), 5, 1, 1);
// 6: "MAILTO=\n1 5 j1 c"
fn t06(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p8(clear_input(s), 0, 77, 65, 73, 76, 84, 79, 61, 10), 8), 16), 6, 1, 1);
// 7: "RANDOM_DELAY=45\n1 5 j1 c"
fn t07(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p3(wr_rd(clear_input(s), 0), 13, 52, 53, 10), 16), 24), 7, 1, 1);
// 8: "RANDOM_DELAY=0\n1 5 j1 c"
fn t08(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p2(wr_rd(clear_input(s), 0), 13, 48, 10), 15), 23), 8, 1, 1);
// 9: "RANDOM_DELAY=1440\n1 5 j1 c"
fn t09(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p5(wr_rd(clear_input(s), 0), 13, 49, 52, 52, 48, 10), 18), 26), 9, 1, 1);
// 10: "START_HOURS_RANGE=3-22\n1 5 j1 c"
fn t10(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p5(wr_shr(clear_input(s), 0), 18, 51, 45, 50, 50, 10), 23), 31), 10, 1, 1);
// 11: "START_HOURS_RANGE=0-24\n1 5 j1 c"
fn t11(s:ints) -> ints = chk_ok_env(parse_anacron(wr_j1(p5(wr_shr(clear_input(s), 0), 18, 48, 45, 50, 52, 10), 23), 31), 11, 1, 1);
// 12: "@daily 5 j1 c"
fn t12(s:ints) -> ints = chk_ok(parse_anacron(wr_daily(clear_input(s), 0), 13), 12, 1);
// 13: "@weekly 0 j1 c"
fn t13(s:ints) -> ints = chk_ok(parse_anacron(wr_weekly(clear_input(s), 0), 14), 13, 1);
// 14: "@monthly 45 j1 c"
fn t14(s:ints) -> ints = chk_ok(parse_anacron(wr_monthly(clear_input(s), 0), 16), 14, 1);
// 15: two distinct jobs LF "1 5 j1 c\n7 10 j2 d\n"
fn t15(s:ints) -> ints = chk_ok(parse_anacron(w(wr_j2(w(wr_j1(clear_input(s), 0), 8, 10), 9), 18, 10), 19), 15, 2);
// 16: two distinct jobs CRLF
fn t16(s:ints) -> ints = chk_ok(parse_anacron(p2(wr_j2(p2(wr_j1(clear_input(s), 0), 8, 13, 10), 10), 19, 13, 10), 21), 16, 2);
// 17: job-id with dot, dash, underscore "1 5 a.b_c-1 cmd"
fn t17(s:ints) -> ints = chk_ok(parse_anacron(p7(p8(clear_input(s), 0, 49, 32, 53, 32, 97, 46, 98, 95), 8, 99, 45, 49, 32, 99, 109, 100), 15), 17, 1);
// 18: max period 3650, delay 1440 "3650 1440 j1 c"
fn t18(s:ints) -> ints = chk_ok(parse_anacron(p6(p8(clear_input(s), 0, 51, 54, 53, 48, 32, 49, 52, 52), 8, 48, 32, 106, 49, 32, 99), 14), 18, 1);
// 19: tabs between fields "1\t5\tj1\tc"
fn t19(s:ints) -> ints = chk_ok(parse_anacron(p8(clear_input(s), 0, 49, 9, 53, 9, 106, 49, 9, 99), 8), 19, 1);

// --- Invalid tests 20..43 ---
// 20: empty input (err=1)
fn t20(s:ints) -> ints = chk_err(parse_anacron(clear_input(s), 0), 20, 1);
// 21: comments only "# c\n" (err=1)
fn t21(s:ints) -> ints = chk_err(parse_anacron(p4(clear_input(s), 0, 35, 32, 99, 10), 4), 21, 1);
// 22: env only, zero jobs "SHELL=/bin/sh\n" (err=1)
fn t22(s:ints) -> ints = chk_err(parse_anacron(w(wr_shell(clear_input(s), 0), 13, 10), 14), 22, 1);
// 23: NUL byte (err=2)
fn t23(s:ints) -> ints = chk_err(parse_anacron(w(wr_j1(clear_input(s), 0), 8, 0), 9), 23, 2);
// 24: bare CR (err=2)
fn t24(s:ints) -> ints = chk_err(parse_anacron(w(wr_j1(clear_input(s), 0), 8, 13), 9), 24, 2);
// 25: DEL byte (err=2)
fn t25(s:ints) -> ints = chk_err(parse_anacron(w(wr_j1(clear_input(s), 0), 8, 127), 9), 25, 2);
// 26: period 0 "0 5 j1 c" (err=3)
fn t26(s:ints) -> ints = chk_err(parse_anacron(p8(clear_input(s), 0, 48, 32, 53, 32, 106, 49, 32, 99), 8), 26, 3);
// 27: period 3651 (err=3)
fn t27(s:ints) -> ints = chk_err(parse_anacron(p3(p8(clear_input(s), 0, 51, 54, 53, 49, 32, 53, 32, 106), 8, 49, 32, 99), 11), 27, 3);
// 28: unknown shorthand "@hourly 5 j1 c" (err=3)
fn t28(s:ints) -> ints = chk_err(parse_anacron(p6(p8(clear_input(s), 0, 64, 104, 111, 117, 114, 108, 121, 32), 8, 53, 32, 106, 49, 32, 99), 14), 28, 3);
// 29: bad line start "foo" (err=3)
fn t29(s:ints) -> ints = chk_err(parse_anacron(p3(clear_input(s), 0, 102, 111, 111), 3), 29, 3);
// 30: delay 1441 (err=4)
fn t30(s:ints) -> ints = chk_err(parse_anacron(p3(p8(clear_input(s), 0, 49, 32, 49, 52, 52, 49, 32, 106), 8, 49, 32, 99), 11), 30, 4);
// 31: non-digit delay "1 abc j1 c" (err=4)
fn t31(s:ints) -> ints = chk_err(parse_anacron(p6(clear_input(s), 0, 49, 32, 97, 98, 99, 32), 6), 31, 4);
// 32: missing job-id "1 5" (err=5)
fn t32(s:ints) -> ints = chk_err(parse_anacron(p3(clear_input(s), 0, 49, 32, 53), 3), 32, 5);
// 33: invalid job-id char "1 5 j! c" (err=5)
fn t33(s:ints) -> ints = chk_err(parse_anacron(p8(clear_input(s), 0, 49, 32, 53, 32, 106, 33, 32, 99), 8), 33, 5);
// 34: missing command "1 5 j1" (err=6)
fn t34(s:ints) -> ints = chk_err(parse_anacron(p6(clear_input(s), 0, 49, 32, 53, 32, 106, 49), 6), 34, 6);
// 35: missing command with trailing spaces "1 5 j1   " (err=6)
fn t35(s:ints) -> ints = chk_err(parse_anacron(p3(p6(clear_input(s), 0, 49, 32, 53, 32, 106, 49), 6, 32, 32, 32), 9), 35, 6);
// 36: duplicate job-id "1 5 j1 c\n7 10 j1 d\n" (err=7)
fn t36(s:ints) -> ints = chk_err(parse_anacron(p2(p8(w(wr_j1(clear_input(s), 0), 8, 10), 9, 55, 32, 49, 48, 32, 106, 49, 32), 17, 100, 10), 19), 36, 7);
// 37: RANDOM_DELAY=1441 (err=8)
fn t37(s:ints) -> ints = chk_err(parse_anacron(p4(wr_rd(clear_input(s), 0), 13, 49, 52, 52, 49), 17), 37, 8);
// 38: RANDOM_DELAY=abc (err=8)
fn t38(s:ints) -> ints = chk_err(parse_anacron(p3(wr_rd(clear_input(s), 0), 13, 97, 98, 99), 16), 38, 8);
// 39: START_HOURS_RANGE=22-3 (H1 >= H2) (err=8)
fn t39(s:ints) -> ints = chk_err(parse_anacron(p4(wr_shr(clear_input(s), 0), 18, 50, 50, 45, 51), 22), 39, 8);
// 40: START_HOURS_RANGE=5-5 (H1 == H2) (err=8)
fn t40(s:ints) -> ints = chk_err(parse_anacron(p3(wr_shr(clear_input(s), 0), 18, 53, 45, 53), 21), 40, 8);
// 41: START_HOURS_RANGE=0-25 (H2 > 24) (err=8)
fn t41(s:ints) -> ints = chk_err(parse_anacron(p4(wr_shr(clear_input(s), 0), 18, 48, 45, 50, 53), 22), 41, 8);
// 42: START_HOURS_RANGE=5 (missing -) (err=8)
fn t42(s:ints) -> ints = chk_err(parse_anacron(w(wr_shr(clear_input(s), 0), 18, 53), 19), 42, 8);
// 43: oversized input len=513 (err=10)
fn t43(s:ints) -> ints = chk_err(parse_anacron(clear_input(s), 513), 43, 10);

fn run_a(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn run_b(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn run_c(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn run_d(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));

fn finalize(s:ints) -> ints =
  let overall = r(s, 7937) == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, overall), 7938, 44), 7940, 1), 7941, 1), 7942, 1), 7943, 1095648082);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(w(s, 7937, 0), 7939, 999), 7936, 0))))));
