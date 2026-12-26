// Standalone Pure-GS Zero-Libc Vixie/POSIX Crontab Header & Schedule Validator
//
// Validates ASCII Vixie/POSIX crontab files:
//   - LF / CRLF line endings; printable ASCII 0x20..0x7E
//   - '#' comments and 'KEY=VALUE' environment assignments allowed
//   - Rejects invalid control bytes (0x00..0x1F except LF and CR before LF, >= 0x7F)
//   - Requires >= 1 valid job line
//   - 5-field numeric cron: min(0..59) hr(0..23) dom(1..31) mon(1..12) dow(0..7) cmd
//     supporting '*', 'n', 'a-b' (a <= b), '*/s' (s >= 1), 'n/s', 'a-b/s', and ',' lists
//   - Special macros: @reboot, @yearly, @annually, @monthly, @weekly, @daily,
//     @midnight, @hourly followed by whitespace and non-empty command
//   - Rejects out-of-range values, reversed ranges, zero/missing step, missing command,
//     unknown @macro, malformed env lines, and control bytes
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1023]: parser scalar state (s[1022]=ok 0/1, s[1023]=buf_len)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x43524F4E = 1129467726 ("CRON")

fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn is_dig(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_id_start(c:int) -> int =
  (is_alpha(c) == 1 || c == 95) ? 1 : 0;

fn is_id_cont(c:int) -> int =
  (is_alpha(c) == 1 || is_dig(c) == 1 || c == 95) ? 1 : 0;

fn is_print(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

fn h_step(h:int, c:int) -> int =
  let x = h * 31 + c in
  x - (x / 65521) * 65521;

fn valid_macro(h:int, ln:int) -> int =
  ((ln == 6 && (h == 16757 || h == 30600 || h == 19047 || h == 27901)) ||
   (ln == 8 && (h == 28079 || h == 40131)) ||
   (ln == 7 && h == 2663) ||
   (ln == 5 && h == 41787)) ? 1 : 0;

fn f_lo(fidx:int) -> int =
  (fidx == 2 || fidx == 3) ? 1 : 0;

fn f_hi(fidx:int) -> int =
  (fidx == 0) ? 59 : ((fidx == 1) ? 23 : ((fidx == 2) ? 31 : ((fidx == 3) ? 12 : 7)));

fn val_ok(fidx:int, v:int) -> int =
  (v >= f_lo(fidx) && v <= f_hi(fidx)) ? 1 : 0;

fn cap_add(v:int, d:int) -> int =
  let n = v * 10 + d in
  (n > 999) ? 999 : n;

fn cron_field_err(m5:int, fidx:int, ist:int, b:int, v1:int, v2:int, stv:int) -> int =
  (m5 == 0) ? 0 :
  ((ist == 0) ? ((is_dig(b) == 1 || b == 42) ? 0 : 1) :
  ((ist == 1) ? ((b == 47 || b == 44 || b == 32) ? 0 : 1) :
  ((ist == 2) ? ((is_dig(b) == 1) ? 0 : (((b == 45 || b == 47 || b == 44 || b == 32) && val_ok(fidx, v1) == 1) ? 0 : 1)) :
  ((ist == 3) ? ((is_dig(b) == 1) ? 0 : 1) :
  ((ist == 4) ? ((is_dig(b) == 1) ? 0 : (((b == 47 || b == 44 || b == 32) && val_ok(fidx, v2) == 1 && v2 >= v1) ? 0 : 1)) :
  ((ist == 5) ? ((is_dig(b) == 1) ? 0 : 1) :
  ((ist == 6) ? ((is_dig(b) == 1) ? 0 : (((b == 44 || b == 32) && stv >= 1) ? 0 : 1)) : 1)))))));

fn step_cron(s:ints, i:int) -> ints =
  let ok      = ints_get(s, 1022, 0) in
  let blen    = ints_get(s, 1023, 0) in
  let active  = (ok == 1 && i < blen) ? 1 : 0 in
  let b       = (active == 1) ? ints_get(s, i, 0) : 0 in
  let lmode   = ints_get(s, 1001, 0) in
  let saw_cr  = ints_get(s, 1002, 0) in
  let job_cnt = ints_get(s, 1003, 0) in
  let fidx    = ints_get(s, 1004, 0) in
  let ist     = ints_get(s, 1005, 0) in
  let v1      = ints_get(s, 1006, 0) in
  let v2      = ints_get(s, 1007, 0) in
  let stv     = ints_get(s, 1008, 0) in
  let m_hash  = ints_get(s, 1009, 0) in
  let m_len   = ints_get(s, 1010, 0) in
  let in_fws  = ints_get(s, 1011, 0) in

  let is_cr   = (active == 1 && b == 13) ? 1 : 0 in
  let is_lf   = (active == 1 && b == 10) ? 1 : 0 in
  let proc    = (active == 1 && is_cr == 0 && (saw_cr == 0 || b == 10) && (is_lf == 1 || is_print(b) == 1)) ? 1 : 0 in
  let body    = (proc == 1 && is_lf == 0) ? 1 : 0 in
  let is_d    = (body == 1 && is_dig(b) == 1) ? 1 : 0 in
  let dv      = (is_d == 1) ? (b - 48) : 0 in

  let m0_cmt  = (body == 1 && lmode == 0 && b == 35) ? 1 : 0 in
  let m0_env  = (body == 1 && lmode == 0 && is_id_start(b) == 1) ? 1 : 0 in
  let m0_mac  = (body == 1 && lmode == 0 && b == 64) ? 1 : 0 in
  let m0_dig  = (body == 1 && lmode == 0 && is_d == 1) ? 1 : 0 in
  let m0_star = (body == 1 && lmode == 0 && b == 42) ? 1 : 0 in
  let m0_err  = (body == 1 && lmode == 0 && b != 32 && m0_cmt + m0_env + m0_mac + m0_dig + m0_star == 0) ? 1 : 0 in

  let m3_eq   = (body == 1 && lmode == 3 && b == 61) ? 1 : 0 in
  let m3_err  = (body == 1 && lmode == 3 && is_id_cont(b) == 0 && b != 61) ? 1 : 0 in

  let m4_ch   = (body == 1 && lmode == 4 && is_alpha(b) == 1) ? 1 : 0 in
  let m4_sp   = (body == 1 && lmode == 4 && b == 32) ? 1 : 0 in
  let m4_err  = ((body == 1 && lmode == 4 && m4_ch == 0 && m4_sp == 0) ? 1 : 0) +
                ((m4_sp == 1 && valid_macro(m_hash, m_len) == 0) ? 1 : 0) in

  let m5_skip = (body == 1 && lmode == 5 && in_fws == 1 && b == 32) ? 1 : 0 in
  let m5_act  = (body == 1 && lmode == 5 && m5_skip == 0) ? 1 : 0 in
  let e_ist   = (in_fws == 1 && m5_act == 1) ? 0 : ist in
  let m5_err  = cron_field_err(m5_act, fidx, e_ist, b, v1, v2, stv) in

  let item_sp = (m5_act == 1 && b == 32 && (e_ist == 1 || e_ist == 2 || e_ist == 4 || e_ist == 6)) ? 1 : 0 in
  let item_cm = (m5_act == 1 && b == 44 && (e_ist == 1 || e_ist == 2 || e_ist == 4 || e_ist == 6)) ? 1 : 0 in
  let m6_cmd  = (body == 1 && lmode == 6 && b != 32) ? 1 : 0 in

  let raw_err = ((active == 1 && saw_cr == 1 && b != 10) ? 1 : 0) +
                ((active == 1 && is_cr == 0 && is_lf == 0 && is_print(b) == 0) ? 1 : 0) +
                ((is_lf == 1 && lmode >= 3 && lmode <= 6) ? 1 : 0) +
                m0_err + m3_err + m4_err + m5_err in

  let n_lmode = (is_lf == 1) ? 0 :
                ((m0_cmt == 1) ? 1 :
                ((m0_env == 1) ? 3 :
                ((m3_eq == 1) ? 2 :
                ((m0_mac == 1) ? 4 :
                ((m0_dig == 1 || m0_star == 1) ? 5 :
                ((m4_sp == 1 || (item_sp == 1 && fidx == 4)) ? 6 :
                ((m6_cmd == 1) ? 7 : lmode))))))) in
  let n_jobs  = (m6_cmd == 1) ? (job_cnt + 1) : job_cnt in
  let n_fidx  = (is_lf == 1 || m0_dig == 1 || m0_star == 1) ? 0 :
                ((item_sp == 1 && fidx < 4) ? (fidx + 1) : fidx) in
  let n_fws   = (is_lf == 1 || m0_dig == 1 || m0_star == 1 || m5_act == 1) ? 0 :
                ((item_sp == 1 && fidx < 4) ? 1 : in_fws) in
  let n_ist   = (is_lf == 1 || item_cm == 1 || (item_sp == 1 && fidx < 4)) ? 0 :
                ((m0_star == 1 || (m5_act == 1 && e_ist == 0 && b == 42)) ? 1 :
                ((m0_dig == 1 || (m5_act == 1 && e_ist == 0 && is_d == 1)) ? 2 :
                ((m5_act == 1 && e_ist == 2 && b == 45) ? 3 :
                ((m5_act == 1 && e_ist == 3 && is_d == 1) ? 4 :
                ((m5_act == 1 && (e_ist == 1 || e_ist == 2 || e_ist == 4) && b == 47) ? 5 :
                ((m5_act == 1 && e_ist == 5 && is_d == 1) ? 6 : e_ist)))))) in
  let n_v1    = (is_lf == 1 || item_cm == 1 || item_sp == 1) ? 0 :
                ((m0_dig == 1 || (m5_act == 1 && e_ist == 0 && is_d == 1)) ? dv :
                ((m5_act == 1 && e_ist == 2 && is_d == 1) ? cap_add(v1, dv) : v1)) in
  let n_v2    = (is_lf == 1 || item_cm == 1 || item_sp == 1) ? 0 :
                ((m5_act == 1 && e_ist == 3 && is_d == 1) ? dv :
                ((m5_act == 1 && e_ist == 4 && is_d == 1) ? cap_add(v2, dv) : v2)) in
  let n_stv   = (is_lf == 1 || item_cm == 1 || item_sp == 1) ? 0 :
                ((m5_act == 1 && e_ist == 5 && is_d == 1) ? dv :
                ((m5_act == 1 && e_ist == 6 && is_d == 1) ? cap_add(stv, dv) : stv)) in
  let n_mh    = (is_lf == 1) ? 0 : ((m0_mac == 1) ? 2166 : ((m4_ch == 1) ? h_step(m_hash, b) : m_hash)) in
  let n_ml    = (is_lf == 1 || m0_mac == 1) ? 0 : ((m4_ch == 1) ? (m_len + 1) : m_len) in

  let s1  = ints_set(s,  1001, (active == 1) ? n_lmode : lmode) in
  let s2  = ints_set(s1, 1002, (active == 1) ? is_cr : saw_cr) in
  let s3  = ints_set(s2, 1003, (active == 1) ? n_jobs : job_cnt) in
  let s4  = ints_set(s3, 1004, (active == 1) ? n_fidx : fidx) in
  let s5  = ints_set(s4, 1005, (active == 1) ? n_ist : ist) in
  let s6  = ints_set(s5, 1006, (active == 1) ? n_v1 : v1) in
  let s7  = ints_set(s6, 1007, (active == 1) ? n_v2 : v2) in
  let s8  = ints_set(s7, 1008, (active == 1) ? n_stv : stv) in
  let s9  = ints_set(s8, 1009, (active == 1) ? n_mh : m_hash) in
  let s10 = ints_set(s9, 1010, (active == 1) ? n_ml : m_len) in
  let s11 = ints_set(s10, 1011, (active == 1) ? n_fws : in_fws) in
  ints_set(s11, 1022, (active == 1) ? ((ok == 1 && raw_err == 0) ? 1 : 0) : ok);

fn init_cron(s:ints, blen:int) -> ints =
  let s1  = ints_set(s,  1001, 0) in
  let s2  = ints_set(s1, 1002, 0) in
  let s3  = ints_set(s2, 1003, 0) in
  let s4  = ints_set(s3, 1004, 0) in
  let s5  = ints_set(s4, 1005, 0) in
  let s6  = ints_set(s5, 1006, 0) in
  let s7  = ints_set(s6, 1007, 0) in
  let s8  = ints_set(s7, 1008, 0) in
  let s9  = ints_set(s8, 1009, 0) in
  let s10 = ints_set(s9, 1010, 0) in
  let s11 = ints_set(s10, 1011, 0) in
  let s12 = ints_set(s11, 1022, (blen > 0 && blen <= 512) ? 1 : 0) in
  ints_set(s12, 1023, blen);

fn parse_cron(s:ints, blen:int) -> ints =
  let s0 = init_cron(s, blen) in
  let sf = iterate(step_cron, 512, s0) in
  let ok      = ints_get(sf, 1022, 0) in
  let lmode   = ints_get(sf, 1001, 0) in
  let saw_cr  = ints_get(sf, 1002, 0) in
  let job_cnt = ints_get(sf, 1003, 0) in
  let bad_end = (saw_cr != 0 || job_cnt < 1 || lmode == 3 || lmode == 4 || lmode == 5 || lmode == 6) ? 1 : 0 in
  ints_set(sf, 1022, (ok == 1 && bad_end == 0) ? 1 : 0);

fn p1(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  p1(p1(p1(p1(s, i, a), i + 1, b), i + 2, c), i + 3, d);

fn clear_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_step, 64, s);

fn rec(s:ints, tid:int, exp:int) -> ints =
  let got    = ints_get(s, 1022, 0) in
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let failed = ints_get(s, 7939, 0) in
  let ffail  = ints_get(s, 7940, 0) in
  let ok_m   = (got == exp) ? 1 : 0 in
  let s1 = ints_set(s, 7937, (ok_m == 1) ? (passed + 1) : passed) in
  let s2 = ints_set(s1, 7938, total + 1) in
  let s3 = ints_set(s2, 7939, (ok_m == 0) ? (failed + 1) : failed) in
  ints_set(s3, 7940, (ok_m == 0 && ffail == 0) ? tid : ffail);

fn b_all(s:ints) -> ints =
  p4(p4(p4(clear_buf(s), 0, 42, 32, 42, 32), 4, 42, 32, 42, 32), 8, 42, 32, 120, 10);
fn b_num(s:ints) -> ints =
  p4(p4(p4(clear_buf(s), 0, 48, 32, 48, 32), 4, 49, 32, 49, 32), 8, 48, 32, 120, 10);
fn b_max(s:ints) -> ints =
  p4(p4(p4(p4(clear_buf(s), 0, 53, 57, 32, 50), 4, 51, 32, 51, 49), 8, 32, 49, 50, 32), 12, 55, 32, 120, 10);
fn b_step(s:ints) -> ints =
  p4(p4(p4(p1(p1(clear_buf(s), 12, 120), 13, 10), 0, 42, 47, 53, 32), 4, 42, 32, 42, 32), 8, 42, 32, 42, 32);
fn b_rng(s:ints) -> ints =
  p4(p4(p4(p1(p1(clear_buf(s), 12, 120), 13, 10), 0, 49, 45, 53, 32), 4, 42, 32, 42, 32), 8, 42, 32, 42, 32);
fn b_lst(s:ints) -> ints =
  p4(p4(p4(p1(p1(clear_buf(s), 12, 120), 13, 10), 0, 49, 44, 53, 32), 4, 42, 32, 42, 32), 8, 42, 32, 42, 32);
fn b_rst(s:ints) -> ints =
  p4(p4(p4(p4(clear_buf(s), 0, 49, 45, 57, 47), 4, 50, 32, 42, 32), 8, 42, 32, 42, 32), 12, 42, 32, 120, 10);
fn b_nst(s:ints) -> ints =
  p4(p4(p4(p1(p1(p1(clear_buf(s), 12, 32), 13, 120), 14, 10), 0, 53, 47, 49, 48), 4, 32, 42, 32, 42), 8, 32, 42, 32, 42);
fn b_daily(s:ints) -> ints =
  p1(p4(p4(clear_buf(s), 0, 64, 100, 97, 105), 4, 108, 121, 32, 120), 8, 10);
fn b_reboot(s:ints) -> ints =
  p1(p1(p4(p4(clear_buf(s), 0, 64, 114, 101, 98), 4, 111, 111, 116, 32), 8, 120), 9, 10);
fn b_yearly(s:ints) -> ints =
  p1(p1(p4(p4(clear_buf(s), 0, 64, 121, 101, 97), 4, 114, 108, 121, 32), 8, 120), 9, 10);
fn b_ann(s:ints) -> ints =
  p4(p4(p4(clear_buf(s), 0, 64, 97, 110, 110), 4, 117, 97, 108, 108), 8, 121, 32, 120, 10);
fn b_mon(s:ints) -> ints =
  p1(p1(p1(p4(p4(clear_buf(s), 0, 64, 109, 111, 110), 4, 116, 104, 108, 121), 8, 32), 9, 120), 10, 10);
fn b_week(s:ints) -> ints =
  p1(p1(p4(p4(clear_buf(s), 0, 64, 119, 101, 101), 4, 107, 108, 121, 32), 8, 120), 9, 10);
fn b_mid(s:ints) -> ints =
  p4(p4(p4(clear_buf(s), 0, 64, 109, 105, 100), 4, 110, 105, 103, 104), 8, 116, 32, 120, 10);
fn b_hour(s:ints) -> ints =
  p1(p1(p4(p4(clear_buf(s), 0, 64, 104, 111, 117), 4, 114, 108, 121, 32), 8, 120), 9, 10);
fn b_cmt(s:ints) -> ints =
  p1(p4(p4(p4(clear_buf(s), 0, 35, 32, 99, 10), 4, 64, 100, 97, 105), 8, 108, 121, 32, 120), 12, 10);
fn b_env(s:ints) -> ints =
  p1(p4(p4(p4(clear_buf(s), 0, 65, 61, 49, 10), 4, 64, 100, 97, 105), 8, 108, 121, 32, 120), 12, 10);
fn b_crlf(s:ints) -> ints = p1(p1(b_daily(s), 8, 13), 9, 10);

fn t01(s:ints) -> ints = rec(parse_cron(b_all(s), 12), 1, 1);
fn t02(s:ints) -> ints = rec(parse_cron(b_num(s), 12), 2, 1);
fn t03(s:ints) -> ints = rec(parse_cron(b_max(s), 16), 3, 1);
fn t04(s:ints) -> ints = rec(parse_cron(b_step(s), 14), 4, 1);
fn t05(s:ints) -> ints = rec(parse_cron(b_rng(s), 14), 5, 1);
fn t06(s:ints) -> ints = rec(parse_cron(b_lst(s), 14), 6, 1);
fn t07(s:ints) -> ints = rec(parse_cron(b_rst(s), 16), 7, 1);
fn t08(s:ints) -> ints = rec(parse_cron(b_nst(s), 15), 8, 1);
fn t09(s:ints) -> ints = rec(parse_cron(b_daily(s), 9), 9, 1);
fn t10(s:ints) -> ints = rec(parse_cron(b_reboot(s), 10), 10, 1);
fn t11(s:ints) -> ints = rec(parse_cron(b_yearly(s), 10), 11, 1);
fn t12(s:ints) -> ints = rec(parse_cron(b_ann(s), 12), 12, 1);
fn t13(s:ints) -> ints = rec(parse_cron(b_mon(s), 11), 13, 1);
fn t14(s:ints) -> ints = rec(parse_cron(b_week(s), 10), 14, 1);
fn t15(s:ints) -> ints = rec(parse_cron(b_mid(s), 12), 15, 1);
fn t16(s:ints) -> ints = rec(parse_cron(b_hour(s), 10), 16, 1);
fn t17(s:ints) -> ints = rec(parse_cron(b_cmt(s), 13), 17, 1);
fn t18(s:ints) -> ints = rec(parse_cron(b_env(s), 13), 18, 1);
fn t19(s:ints) -> ints = rec(parse_cron(b_crlf(s), 10), 19, 1);
fn t20(s:ints) -> ints = rec(parse_cron(b_daily(s), 8), 20, 1);
fn t21(s:ints) -> ints = rec(parse_cron(p1(b_num(s), 8, 55), 12), 21, 1);
fn t22(s:ints) -> ints = rec(parse_cron(p1(b_all(s), 0, 48), 12), 22, 1);

fn t23(s:ints) -> ints = rec(parse_cron(clear_buf(s), 0), 23, 0);
fn t24(s:ints) -> ints = rec(parse_cron(b_cmt(s), 4), 24, 0);
fn t25(s:ints) -> ints = rec(parse_cron(b_env(s), 4), 25, 0);
fn t26(s:ints) -> ints = rec(parse_cron(p1(b_max(s), 0, 54), 16), 26, 0);
fn t27(s:ints) -> ints = rec(parse_cron(p1(b_max(s), 4, 52), 16), 27, 0);
fn t28(s:ints) -> ints = rec(parse_cron(p1(b_num(s), 4, 48), 12), 28, 0);
fn t29(s:ints) -> ints = rec(parse_cron(p1(b_max(s), 7, 50), 16), 29, 0);
fn t30(s:ints) -> ints = rec(parse_cron(p1(b_num(s), 6, 48), 12), 30, 0);
fn t31(s:ints) -> ints = rec(parse_cron(p1(b_max(s), 10, 51), 16), 31, 0);
fn t32(s:ints) -> ints = rec(parse_cron(p1(b_num(s), 8, 56), 12), 32, 0);
fn t33(s:ints) -> ints = rec(parse_cron(p1(p1(b_rng(s), 0, 53), 2, 49), 14), 33, 0);
fn t34(s:ints) -> ints = rec(parse_cron(p1(b_step(s), 2, 48), 14), 34, 0);
fn t35(s:ints) -> ints = rec(parse_cron(p1(b_step(s), 2, 32), 14), 35, 0);
fn t36(s:ints) -> ints = rec(parse_cron(b_all(s), 10), 36, 0);
fn t37(s:ints) -> ints = rec(parse_cron(b_daily(s), 7), 37, 0);
fn t38(s:ints) -> ints = rec(parse_cron(p1(b_daily(s), 1, 120), 9), 38, 0);
fn t39(s:ints) -> ints = rec(parse_cron(p1(b_daily(s), 7, 1), 9), 39, 0);
fn t40(s:ints) -> ints = rec(parse_cron(p1(b_daily(s), 7, 127), 9), 40, 0);
fn t41(s:ints) -> ints = rec(parse_cron(p1(b_daily(s), 8, 13), 9), 41, 0);
fn t42(s:ints) -> ints = rec(parse_cron(p1(b_lst(s), 2, 32), 14), 42, 0);
fn t43(s:ints) -> ints = rec(parse_cron(p1(b_env(s), 1, 32), 13), 43, 0);
fn t44(s:ints) -> ints = rec(parse_cron(p1(b_all(s), 8, 32), 12), 44, 0);

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1129467726);
